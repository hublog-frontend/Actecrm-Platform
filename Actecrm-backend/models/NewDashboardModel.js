const pool = require("../config/dbconfig");
const ReportModel = require("./ReportsModel");
const PageAccessModel = require("./PageAccessModel");
const UserModel = require("./UserModel");

const buildDateList = (start_date, end_date) => {
  if (!start_date || !end_date) return [];
  const start = new Date(`${start_date}T00:00:00.000Z`);
  const end = new Date(`${end_date}T00:00:00.000Z`);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start > end
  ) {
    return [];
  }
  const dates = [];
  const cur = new Date(start);
  while (cur <= end) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
};

/**
 * Lightweight daily trend for Pre-Sales (only all leads + joinings per day),
 * matching getPreSalesDetailsReportsCounts without running the 7 unused matrix/followup queries.
 */
const getPreSalesTrendCounts = async (
  start_date,
  end_date,
  user_ids,
  branch,
  region,
) => {
  const dates = buildDateList(start_date, end_date);
  if (dates.length === 0) return [];

  const params = [start_date, end_date];
  let sql = `
    SELECT
      DATE(l.created_date) AS report_date,
      COUNT(*) AS all_leads,
      IFNULL(SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS joinings
    FROM lead_master AS l
    LEFT JOIN users AS au ON au.user_id = l.assigned_to
    LEFT JOIN branches AS aub ON aub.id = au.branch_id
    LEFT JOIN region AS aur ON aur.id = aub.region_id
    LEFT JOIN customers AS c ON c.lead_id = l.id
    WHERE l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
  `;

  if (Array.isArray(user_ids) && user_ids.length > 0) {
    sql += ` AND l.assigned_to IN (${user_ids.map(() => "?").join(", ")})`;
    params.push(...user_ids);
  }
  if (branch) {
    sql += ` AND aub.id = ?`;
    params.push(branch);
  }
  if (region) {
    sql += ` AND aur.id = ?`;
    params.push(region);
  }

  sql += ` GROUP BY report_date ORDER BY report_date`;

  const [rows] = await pool.query(sql, params);
  const byDate = new Map();
  for (const r of rows || []) {
    const key =
      r.report_date instanceof Date
        ? r.report_date.toISOString().slice(0, 10)
        : String(r.report_date).slice(0, 10);
    byDate.set(key, {
      all: Number(r.all_leads || 0),
      joinings: Number(r.joinings || 0),
    });
  }

  return dates.map((date) => {
    const counts = byDate.get(date) || { all: 0, joinings: 0 };
    return {
      date,
      bucket_counts: counts,
    };
  });
};

/**
 * Lightweight daily trend for Accounts (only total collection per day),
 * matching getAccountsDetailsReports (convenience_fees_type = "yes") without unused breakdowns.
 */
const getAccountsTrendCounts = async (
  user_ids,
  start_date,
  end_date,
  region_id,
  branch_id,
) => {
  const dates = buildDateList(start_date, end_date);
  if (dates.length === 0) return [];

  const params = [start_date, end_date];
  let sql = `
    SELECT
      CAST(pt.invoice_date AS DATE) AS report_date,
      IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0) AS total_collection
    FROM lead_master l
    INNER JOIN customers c ON c.lead_id = l.id
    INNER JOIN payment_master pm ON pm.lead_id = c.lead_id
    INNER JOIN payment_trans pt ON pt.payment_master_id = pm.id
    LEFT JOIN users au ON l.assigned_to = au.user_id
    LEFT JOIN branches b ON au.branch_id = b.id
    LEFT JOIN region re ON b.region_id = re.id
    WHERE pt.payment_status <> 'Rejected'
      AND pt.invoice_date >= ? AND pt.invoice_date < DATE_ADD(?, INTERVAL 1 DAY)
  `;

  if (Array.isArray(user_ids) && user_ids.length > 0) {
    sql += ` AND l.assigned_to IN (${user_ids.map(() => "?").join(",")})`;
    params.push(...user_ids);
  }
  if (region_id) {
    sql += ` AND re.id = ?`;
    params.push(region_id);
  }
  if (branch_id) {
    sql += ` AND b.id = ?`;
    params.push(branch_id);
  }

  sql += ` GROUP BY report_date ORDER BY report_date`;

  const [rows] = await pool.query(sql, params);
  const byDate = new Map();
  for (const r of rows || []) {
    const key =
      r.report_date instanceof Date
        ? r.report_date.toISOString().slice(0, 10)
        : String(r.report_date).slice(0, 10);
    byDate.set(key, Number(r.total_collection || 0));
  }

  return dates.map((date) => ({
    date,
    total_collection_new: {
      total: byDate.get(date) || 0,
    },
  }));
};

/**
 * Resolves dropdown users (Sale, RA, HR only) and scoped Post-Sales user IDs
 * matching Reports module visibility rules.
 */
const resolveScopedRoleUsers = async ({
  region_id = null,
  branch_id = null,
  downline_user_ids = [],
  has_all_regions_permission = false,
}) => {
  try {
    const roles = await PageAccessModel.getRoles();
    const saleRole = (roles || []).find(
      (r) => String(r.role_name || "").toLowerCase() === "sale",
    );
    const raRole = (roles || []).find(
      (r) => String(r.role_name || "").toLowerCase() === "ra",
    );
    const hrRole = (roles || []).find(
      (r) => String(r.role_name || "").toLowerCase() === "hr",
    );

    const allowedRoleIds = [
      saleRole?.role_id,
      raRole?.role_id,
      hrRole?.role_id,
    ].filter(Boolean);

    const postSalesRoleIds = [raRole?.role_id, hrRole?.role_id].filter(Boolean);

    if (allowedRoleIds.length === 0) {
      return { filterUsers: [], postSalesUserIds: downline_user_ids };
    }

    const roleUsers = await UserModel.getUsersByRoleId(
      region_id || null,
      branch_id || null,
      allowedRoleIds,
    );
    const safeRoleUsers = (Array.isArray(roleUsers) ? roleUsers : []).filter(
      (ru) => {
        const uid = String(ru?.user_id || "").toUpperCase();
        return (
          uid.includes("CHN") || uid.includes("BNG") || uid.includes("HUB")
        );
      },
    );
    const downlineSet = new Set((downline_user_ids || []).map(String));

    const matchingDownlines = safeRoleUsers.filter((ru) =>
      downlineSet.has(String(ru.user_id)),
    );

    // Filter dropdown strictly contains Sale, RA, and HR users
    const filterUsers = has_all_regions_permission
      ? safeRoleUsers
      : matchingDownlines;

    // Post-Sales default user scope (RA & HR users within scope)
    const psRoleIdSet = new Set(postSalesRoleIds.map(Number));
    const hasPostSalesRole = (user) =>
      Array.isArray(user.roles) &&
      user.roles.some((r) => psRoleIdSet.has(Number(r.role_id)));

    let postSalesUserIds = [];
    if (!has_all_regions_permission) {
      const psDownlines = matchingDownlines.filter(hasPostSalesRole);
      const psRegionUsers = safeRoleUsers.filter(hasPostSalesRole);
      postSalesUserIds = (
        psDownlines.length > 0
          ? psDownlines
          : psRegionUsers.length > 0
            ? psRegionUsers
            : matchingDownlines
      ).map((u) => u.user_id);

      if (postSalesUserIds.length === 0 && downline_user_ids.length > 0) {
        postSalesUserIds = downline_user_ids;
      }
    }

    const saleRoleId = saleRole?.role_id ? Number(saleRole.role_id) : null;

    return {
      filterUsers: filterUsers.map((u) => ({
        id: u.user_id,
        user_id: u.user_id,
        view_user_id: u.view_user_id,
        user_name: u.user_name,
        branch_name: u.branch_name || "-",
        region_name: u.region_name || "-",
        is_sale:
          saleRoleId !== null &&
          Array.isArray(u.roles) &&
          u.roles.some((r) => Number(r.role_id) === saleRoleId),
        roles: u.roles,
      })),
      postSalesUserIds,
    };
  } catch {
    return {
      filterUsers: [],
      postSalesUserIds: has_all_regions_permission ? [] : downline_user_ids,
    };
  }
};

const buildPeriodList = (start_date, end_date, granularity = "day") => {
  if (!start_date || !end_date) return [];
  const start = new Date(`${start_date}T00:00:00.000Z`);
  const end = new Date(`${end_date}T00:00:00.000Z`);
  if (
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime()) ||
    start > end
  ) {
    return [];
  }

  const periods = [];
  if (granularity === "year") {
    const startYear = start.getUTCFullYear();
    const endYear = end.getUTCFullYear();
    for (let y = startYear; y <= endYear; y++) {
      periods.push(String(y));
    }
    return periods;
  }

  if (granularity === "month") {
    const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
    const endMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 1));
    while (cur <= endMonth) {
      periods.push(cur.toISOString().slice(0, 7));
      cur.setUTCMonth(cur.getUTCMonth() + 1);
    }
    return periods;
  }

  const cur = new Date(start);
  while (cur <= end) {
    periods.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return periods;
};

const getComparisonMetricConfig = (metric) => {
  switch (metric) {
    case "leads":
      return {
        valueExpr: "COUNT(*)",
        dateExpr: "l.created_date",
        fromClause: `
          FROM lead_master AS l
          LEFT JOIN users AS au ON au.user_id = l.assigned_to
          LEFT JOIN branches AS b ON b.id = au.branch_id
          LEFT JOIN region AS re ON re.id = b.region_id
        `,
        baseWhere: "1 = 1",
      };
    case "joinings":
      return {
        valueExpr: "COUNT(c.id)",
        dateExpr: "COALESCE(c.date_of_joining, c.created_date)",
        fromClause: `
          FROM customers AS c
          INNER JOIN technologies AS t ON t.id = c.enrolled_course
          INNER JOIN lead_master AS l ON l.id = c.lead_id
          LEFT JOIN users AS au ON au.user_id = l.assigned_to
          LEFT JOIN branches AS b ON au.branch_id = b.id
          LEFT JOIN region AS re ON b.region_id = re.id
        `,
        baseWhere: "1 = 1",
      };
    case "collection":
      return {
        valueExpr:
          "IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)",
        dateExpr: "COALESCE(c.date_of_joining, c.created_date)",
        fromClause: `
          FROM customers AS c
          INNER JOIN payment_master AS pm ON c.lead_id = pm.lead_id
          INNER JOIN lead_master AS l ON l.id = c.lead_id
          INNER JOIN payment_trans AS pt ON pt.payment_master_id = pm.id
          LEFT JOIN users AS au ON l.assigned_to = au.user_id
          LEFT JOIN branches AS b ON au.branch_id = b.id
          LEFT JOIN region AS re ON b.region_id = re.id
        `,
        baseWhere: "pt.payment_status <> 'Rejected'",
      };
    case "total_collection":
      return {
        valueExpr:
          "IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)",
        dateExpr: "pt.invoice_date",
        fromClause: `
          FROM lead_master AS l
          INNER JOIN customers AS c ON c.lead_id = l.id
          INNER JOIN payment_master AS pm ON pm.lead_id = c.lead_id
          INNER JOIN payment_trans AS pt ON pt.payment_master_id = pm.id
          LEFT JOIN users AS au ON l.assigned_to = au.user_id
          LEFT JOIN branches AS b ON au.branch_id = b.id
          LEFT JOIN region AS re ON b.region_id = re.id
        `,
        baseWhere: "pt.payment_status <> 'Rejected'",
      };
    case "sale_volume":
    default:
      return {
        valueExpr: "IFNULL(SUM(pm.total_amount), 0)",
        dateExpr: "COALESCE(c.date_of_joining, c.created_date)",
        fromClause: `
          FROM customers AS c
          INNER JOIN payment_master AS pm ON c.lead_id = pm.lead_id
          INNER JOIN lead_master AS l ON l.id = c.lead_id
          LEFT JOIN users AS au ON l.assigned_to = au.user_id
          LEFT JOIN branches AS b ON au.branch_id = b.id
          LEFT JOIN region AS re ON b.region_id = re.id
        `,
        baseWhere: "1 = 1",
      };
  }
};

const NewDashboardModel = {
  /**
   * Aggregated single-endpoint payload for Analytics Dashboard.
   * Delegates to existing ReportModel methods in parallel so business logic
   * and returned figures remain 100% identical without redundant HTTP round-trips.
   */
  getNewDashboardData: async ({
    start_date,
    end_date,
    region_id = null,
    branch_id = null,
    user_ids = [],
    downline_user_ids = [],
    has_all_regions_permission = false,
    permissions = {},
  }) => {
    const explicitSelectedUsers = Array.isArray(user_ids)
      ? user_ids.filter(Boolean)
      : [];

    const fallbackDownlines = Array.isArray(downline_user_ids)
      ? downline_user_ids.filter(Boolean)
      : [];

    const scopedUserIds =
      explicitSelectedUsers.length > 0
        ? explicitSelectedUsers
        : has_all_regions_permission
          ? []
          : fallbackDownlines;

    const canPreSales = permissions.preSales !== false;
    const canAdmissions = permissions.admissions !== false;
    const canAccounts = permissions.accounts !== false;
    const canPostSales = permissions.postSales !== false;
    const canTrainerPay = permissions.trainerPay !== false;
    const canServer = permissions.server !== false;
    const canTickets = permissions.tickets !== false;

    const needsSummaryFallback =
      !canPreSales ||
      !canAdmissions ||
      !canAccounts ||
      !canPostSales ||
      !canTickets;

    const canResolveUsersInParallel =
      has_all_regions_permission || explicitSelectedUsers.length > 0;

    let preResolvedRoleUsers = null;
    if (!canResolveUsersInParallel && canPostSales) {
      preResolvedRoleUsers = await resolveScopedRoleUsers({
        region_id,
        branch_id,
        downline_user_ids: fallbackDownlines,
        has_all_regions_permission,
      });
    }

    const resolvedPostSalesUserIds =
      explicitSelectedUsers.length > 0
        ? explicitSelectedUsers
        : has_all_regions_permission
          ? []
          : preResolvedRoleUsers?.postSalesUserIds || [];

    const safeCall = (fn) => fn.catch(() => null);

    const [
      parallelRoleUsers,
      summaryRes,
      preSalesRes,
      preSalesTrendRes,
      admissionsRes,
      accountsRes,
      accountsTrendRes,
      postSalesRes,
      trainerPayRes,
      serverRes,
      ticketsRes,
    ] = await Promise.all([
      preResolvedRoleUsers
        ? Promise.resolve(preResolvedRoleUsers)
        : resolveScopedRoleUsers({
            region_id,
            branch_id,
            downline_user_ids: fallbackDownlines,
            has_all_regions_permission,
          }),
      needsSummaryFallback
        ? safeCall(
            ReportModel.getPreSalesReportsSummaryCounts(
              start_date,
              end_date,
              scopedUserIds,
            ),
          )
        : Promise.resolve(null),
      canPreSales
        ? safeCall(
            ReportModel.getPreSalesReportsCounts(
              start_date,
              end_date,
              scopedUserIds,
              branch_id || undefined,
              region_id || undefined,
            ),
          )
        : Promise.resolve(null),
      canPreSales
        ? safeCall(
            getPreSalesTrendCounts(
              start_date,
              end_date,
              scopedUserIds,
              branch_id || undefined,
              region_id || undefined,
            ),
          )
        : Promise.resolve([]),
      canAdmissions
        ? safeCall(
            ReportModel.getAdmissionsReportsCounts(
              start_date,
              end_date,
              scopedUserIds,
              branch_id || undefined,
              region_id || undefined,
              undefined,
            ),
          )
        : Promise.resolve(null),
      canAccounts
        ? safeCall(
            ReportModel.getAccountsReportsCounts(
              scopedUserIds,
              start_date,
              end_date,
              region_id || undefined,
              branch_id || undefined,
              "yes",
            ),
          )
        : Promise.resolve(null),
      canAccounts
        ? safeCall(
            getAccountsTrendCounts(
              scopedUserIds,
              start_date,
              end_date,
              region_id || undefined,
              branch_id || undefined,
            ),
          )
        : Promise.resolve([]),
      canPostSales
        ? safeCall(
            ReportModel.getCustomersReportsCounts(
              start_date,
              end_date,
              resolvedPostSalesUserIds,
              "Updated",
              region_id || undefined,
              branch_id || undefined,
            ),
          )
        : Promise.resolve(null),
      canTrainerPay
        ? safeCall(
            ReportModel.getTrainerPaymentsReportsCounts(
              start_date,
              end_date,
              region_id || undefined,
              branch_id || undefined,
            ),
          )
        : Promise.resolve(null),
      canServer
        ? safeCall(
            ReportModel.getServerReportsCounts(
              start_date,
              end_date,
              region_id || undefined,
              branch_id || undefined,
            ),
          )
        : Promise.resolve(null),
      canTickets
        ? safeCall(
            ReportModel.getTicketsReportsCounts(
              start_date,
              end_date,
              undefined,
            ),
          )
        : Promise.resolve(null),
    ]);

    return {
      filterUsers: parallelRoleUsers?.filterUsers || [],
      summary: summaryRes?.bucket_counts || null,
      preSales: preSalesRes || null,
      preSalesTrend: preSalesTrendRes || [],
      admissions: admissionsRes || null,
      accounts: accountsRes || null,
      accountsTrend: accountsTrendRes || [],
      postSales: postSalesRes || null,
      trainerPay: trainerPayRes || null,
      server: serverRes?.server_reports_counts || null,
      tickets: ticketsRes || null,
    };
  },

  /**
   * Dedicated Dashboard Comparison API:
   * Aggregates Sale Volume, Leads, Joinings, Collection, or Total Collection
   * by Day / Month / Year and compares Overall, Region-wise, Branch-wise, or User-wise.
   */
  getDashboardComparisonData: async ({
    start_date,
    end_date,
    region_id = null,
    branch_id = null,
    user_ids = [],
    downline_user_ids = [],
    has_all_regions_permission = false,
    metric = "sale_volume",
    granularity = "day",
    compare_by = "overall",
    compare_ids = [],
  }) => {
    const validGranularity = ["day", "month", "year"].includes(granularity)
      ? granularity
      : "day";
    const validCompareBy = ["overall", "region", "branch", "user"].includes(
      compare_by,
    )
      ? compare_by
      : "overall";

    const periods = buildPeriodList(start_date, end_date, validGranularity);
    if (periods.length === 0) {
      return {
        metric,
        granularity: validGranularity,
        compare_by: validCompareBy,
        periods: [],
        series: [],
        available_groups: [],
      };
    }

    const explicitSelectedUsers = Array.isArray(user_ids)
      ? user_ids.filter(Boolean)
      : [];
    const fallbackDownlines = Array.isArray(downline_user_ids)
      ? downline_user_ids.filter(Boolean)
      : [];
    const scopedUserIds =
      explicitSelectedUsers.length > 0
        ? explicitSelectedUsers
        : has_all_regions_permission
          ? []
          : fallbackDownlines;

    const { valueExpr, dateExpr, fromClause, baseWhere } =
      getComparisonMetricConfig(metric);

    const periodFormat =
      validGranularity === "year"
        ? "%Y"
        : validGranularity === "month"
          ? "%Y-%m"
          : "%Y-%m-%d";
    const periodExpr = `DATE_FORMAT(${dateExpr}, '${periodFormat}')`;

    let groupSelect = `'overall' AS group_id, 'Overall' AS group_name`;
    let groupByClause = `GROUP BY period`;
    let groupNotNullClause = "";

    if (validCompareBy === "region") {
      groupSelect = `re.id AS group_id, re.name AS group_name`;
      groupByClause = `GROUP BY period, re.id, re.name`;
      groupNotNullClause = ` AND re.id IS NOT NULL`;
    } else if (validCompareBy === "branch") {
      groupSelect = `b.id AS group_id, b.name AS group_name`;
      groupByClause = `GROUP BY period, b.id, b.name`;
      groupNotNullClause = ` AND b.id IS NOT NULL`;
    } else if (validCompareBy === "user") {
      groupSelect = `au.user_id AS group_id, COALESCE(NULLIF(TRIM(au.user_name), ''), au.view_user_id, au.user_id) AS group_name`;
      groupByClause = `GROUP BY period, au.user_id, group_name`;
      groupNotNullClause = ` AND au.user_id IS NOT NULL`;
    }

    const params = [start_date, end_date];
    let filterSql = "";

    if (scopedUserIds.length > 0) {
      filterSql += ` AND l.assigned_to IN (${scopedUserIds.map(() => "?").join(", ")})`;
      params.push(...scopedUserIds);
    }
    if (region_id) {
      filterSql += ` AND re.id = ?`;
      params.push(region_id);
    }
    if (branch_id) {
      filterSql += ` AND b.id = ?`;
      params.push(branch_id);
    }

    const sql = `
      SELECT
        ${periodExpr} AS period,
        ${groupSelect},
        ${valueExpr} AS metric_value
      ${fromClause}
      WHERE ${baseWhere}
        AND ${dateExpr} >= ?
        AND ${dateExpr} < DATE_ADD(?, INTERVAL 1 DAY)
        ${groupNotNullClause}
        ${filterSql}
      ${groupByClause}
      ORDER BY period ASC
    `;

    const [rows] = await pool.query(sql, params);

    const groupMap = new Map();
    for (const r of rows || []) {
      const gId = String(r.group_id);
      const gName = String(r.group_name || gId);
      const p = String(r.period);
      const val = Number(r.metric_value || 0);

      if (!groupMap.has(gId)) {
        groupMap.set(gId, {
          id: gId,
          name: gName,
          total: 0,
          byPeriod: new Map(),
        });
      }
      const entry = groupMap.get(gId);
      entry.total += val;
      entry.byPeriod.set(p, (entry.byPeriod.get(p) || 0) + val);
    }

    const allGroups = [...groupMap.values()].sort((a, b) => b.total - a.total);
    const available_groups = allGroups.map((g) => ({
      id: g.id,
      name: g.name,
      total: Number(g.total.toFixed(2)),
    }));

    const selectedCompareSet = new Set(
      (Array.isArray(compare_ids) ? compare_ids : []).map(String),
    );
    const activeGroups =
      selectedCompareSet.size > 0
        ? allGroups.filter((g) => selectedCompareSet.has(g.id))
        : validCompareBy === "branch" || validCompareBy === "user"
          ? allGroups.slice(0, 6)
          : allGroups;

    const series = activeGroups.map((g) => ({
      id: g.id,
      name: g.name,
      total: Number(g.total.toFixed(2)),
      data: periods.map((p) => Number((g.byPeriod.get(p) || 0).toFixed(2))),
    }));

    return {
      metric,
      granularity: validGranularity,
      compare_by: validCompareBy,
      periods,
      series,
      available_groups,
    };
  },
};

module.exports = NewDashboardModel;
