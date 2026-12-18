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
};

module.exports = NewDashboardModel;
