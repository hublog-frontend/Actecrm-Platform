const pool = require("../config/dbconfig");

const FOLLOWUP_STATUS_PILLS = [
  "Sales Ready",
  "Highly Interested",
  "Interested",
  "Exploring",
  "Not Responding",
];

// Lightweight 5-minute cache for static region + branch metadata (~15 rows)
const BRANCH_CATALOG_TTL_MS = 5 * 60 * 1000;
let branchCatalogCache = { data: null, expiresAt: 0 };

const getBranchCatalog = async () => {
  const now = Date.now();
  if (branchCatalogCache.data && now < branchCatalogCache.expiresAt) {
    return branchCatalogCache.data;
  }
  const [rows] = await pool.query(
    `SELECT
       r.id AS region_id,
       r.name AS region_name,
       b.id AS branch_id,
       b.name AS branch_name,
       b.is_active
     FROM branches AS b
     INNER JOIN region AS r ON r.id = b.region_id
     ORDER BY r.id ASC, b.id ASC`,
  );
  branchCatalogCache = {
    data: rows || [],
    expiresAt: now + BRANCH_CATALOG_TTL_MS,
  };
  return branchCatalogCache.data;
};

const buildBranchCounts = (branchCatalog, branchCountMap, region_id) => {
  const filterRegionId = region_id ? Number(region_id) : null;
  const regionBranchMap = {};
  (branchCatalog || []).forEach((b) => {
    const bId = Number(b.branch_id);
    const rId = Number(b.region_id);
    const branchCount = branchCountMap.get(bId) || 0;

    if (Number(b.is_active) !== 1 && branchCount === 0) return;

    if (!regionBranchMap[rId]) {
      regionBranchMap[rId] = {
        region_id: b.region_id,
        region_name: b.region_name,
        total_count: 0,
        branches: [],
      };
    }
    regionBranchMap[rId].total_count += branchCount;
    if (filterRegionId === null || rId === filterRegionId) {
      regionBranchMap[rId].branches.push({
        branch_id: b.branch_id,
        branch_name: b.branch_name,
        count: branchCount,
      });
    }
  });
  return Object.values(regionBranchMap);
};

const FollowupModel = {
  getFollowupsDashboardData: async ({
    user_ids = [],
    region_id = "",
    branch_id = "",
    user_id = "",
    from_date = "",
    to_date = "",
    lead_status_id = "",
    communication_status = "all",
    action_filter = "all",
    kpi_filter = "unhandled",
    search = "",
    page = 1,
    limit = 10,
  }) => {
    try {
      const normalizedUserIds = Array.isArray(user_ids)
        ? user_ids.filter(Boolean)
        : [];
      const hasSearch = Boolean(search && String(search).trim() !== "");

      const buildScopeFilters = (
        clauses,
        paramsArr,
        includeRegionBranch = true,
        { includeLeadStatus = true, useLatestFollowupTemp = false } = {},
      ) => {
        if (user_id) {
          clauses.push(
            `l.assigned_to = ? AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`,
          );
          paramsArr.push(user_id);
        } else if (normalizedUserIds.length > 0) {
          const placeholders = normalizedUserIds.map(() => "?").join(", ");
          clauses.push(
            `l.assigned_to IN (${placeholders}) AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`,
          );
          paramsArr.push(...normalizedUserIds);
        }

        if (includeRegionBranch && region_id) {
          clauses.push(`aur.id = ?`);
          paramsArr.push(region_id);
        }

        if (includeRegionBranch && branch_id) {
          clauses.push(`aub.id = ?`);
          paramsArr.push(branch_id);
        }

        if (includeLeadStatus && lead_status_id) {
          clauses.push(
            useLatestFollowupTemp
              ? `COALESCE(luh.lead_status_id, l.lead_status_id) = ?`
              : `l.lead_status_id = ?`,
          );
          paramsArr.push(lead_status_id);
        }

        if (hasSearch) {
          const term = `%${String(search).trim()}%`;
          const numericId = String(search)
            .trim()
            .replace(/^lead-/i, "");
          clauses.push(
            `(l.name LIKE ? OR l.phone LIKE ? OR l.email LIKE ? OR CAST(l.id AS CHAR) LIKE ?)`,
          );
          paramsArr.push(term, term, term, `%${numericId}%`);
        }

        return clauses.length > 0 ? ` AND ${clauses.join(" AND ")}` : "";
      };

      const fullBranchJoinsSql = `
          LEFT JOIN users AS au ON au.user_id = l.assigned_to
          LEFT JOIN branches AS aub ON aub.id = au.branch_id
          LEFT JOIN region AS aur ON aur.id = aub.region_id
        `;

      const scopeJoinsSql = region_id
        ? fullBranchJoinsSql
        : branch_id
          ? `
          LEFT JOIN users AS au ON au.user_id = l.assigned_to
          LEFT JOIN branches AS aub ON aub.id = au.branch_id
        `
          : "";

      // Single grouped scan of lead_follow_up_history to find each lead's latest row (unhandled) & latest updated row
      // Replaces per-row correlated NOT EXISTS and correlated MAX(id) subqueries
      const latestUnhandledSubquery = `
        SELECT
          lead_id,
          MAX(id) AS max_id,
          MAX(CASE WHEN is_updated = 1 THEN id END) AS max_updated_id
        FROM lead_follow_up_history
        GROUP BY lead_id
        HAVING max_updated_id IS NULL OR max_id > max_updated_id
      `;

      const buildLatestHandledSubquery = () => {
        const subParams = [];
        const dateCond =
          from_date && to_date
            ? ` AND next_follow_up_date >= ? AND next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)`
            : "";
        if (from_date && to_date) {
          subParams.push(from_date, to_date);
        }
        return {
          sql: `
            SELECT
              lead_id,
              MAX(id) AS max_id
            FROM lead_follow_up_history
            WHERE is_updated = 1${dateCond}
            GROUP BY lead_id
          `,
          params: subParams,
        };
      };

      const latestHandled = buildLatestHandledSubquery();

      // 1. Handled KPI Count (pure is_updated = 1 scan, no OR / no correlated NOT EXISTS)
      const handledParams = [...latestHandled.params];
      const handledScopeWhere = buildScopeFilters([], handledParams, true, {
        includeLeadStatus: false,
      });
      const handledTempWhere = lead_status_id
        ? ` AND COALESCE(lf.lead_status_id, l.lead_status_id) = ?`
        : "";
      if (lead_status_id) {
        handledParams.push(lead_status_id);
      }
      const handledDateWhere =
        from_date && to_date
          ? ` AND lf.next_follow_up_date >= ? AND lf.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)`
          : "";
      if (from_date && to_date) {
        handledParams.push(from_date, to_date);
      }

      const handledSql = `
        SELECT
          COUNT(*) AS handled_count,
          ROUND(
            AVG(
              CASE
                WHEN lf.updated_date IS NOT NULL
                  AND lf.next_follow_up_date IS NOT NULL
                THEN GREATEST(0, TIMESTAMPDIFF(SECOND, lf.next_follow_up_date, lf.updated_date))
                ELSE NULL
              END
            )
          ) AS avg_handling_seconds
        FROM (${latestHandled.sql}) AS mhf
        INNER JOIN lead_follow_up_history AS lf ON lf.id = mhf.max_id
        INNER JOIN lead_master AS l ON l.id = lf.lead_id
        ${scopeJoinsSql}
        WHERE lf.is_updated = 1
          AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
          ${handledScopeWhere}
          ${handledTempWhere}
          ${handledDateWhere}
      `;

      // 2. Single-pass Unhandled KPI + Overdue + Status Pill Counts + Branch Counts
      const combinedParams = [];
      let pillDateExpr = "1 = 1";
      let combinedDateOrOverdueWhere = "";

      if (from_date && to_date) {
        pillDateExpr = `((lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)) OR (lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY)))`;
        combinedParams.push(
          from_date,
          to_date,
          from_date,
          to_date,
          from_date,
          to_date,
          from_date,
          to_date,
          from_date,
          to_date,
          from_date,
          to_date,
        );
      }

      const combinedScopeWhere = buildScopeFilters([], combinedParams, false, {
        includeLeadStatus: false,
      });

      if (from_date && to_date) {
        combinedDateOrOverdueWhere = ` AND (
          (lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY))
          OR (lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY))
          OR (lh.next_follow_up_date >= DATE_SUB(CURDATE(), INTERVAL 90 DAY) AND lh.next_follow_up_date < CURDATE())
        )`;
        combinedParams.push(from_date, to_date, from_date, to_date);
      }

      const commFilter =
        communication_status === 1 ||
        communication_status === "1" ||
        String(communication_status).toLowerCase() === "communicated" ||
        String(communication_status).toLowerCase() === "communication"
          ? 1
          : communication_status === 2 ||
              communication_status === "2" ||
              String(communication_status).toLowerCase() === "not_communicated" ||
              String(communication_status).toLowerCase() === "not communicated" ||
              String(communication_status).toLowerCase() === "not communication"
            ? 2
            : null;

      const subFilter =
        action_filter && action_filter !== "all"
          ? String(action_filter).toLowerCase().trim()
          : null;

      const combinedUnhandledSql = `
        SELECT
          luh.communication_status,
          luh.contact_mode,
          LOWER(cm1.name) AS contact_mode_name,
          COALESCE(luh.lead_status_id, l.lead_status_id) AS lead_temp_id,
          aub.id AS user_branch_id,
          aur.id AS user_region_id,
          SUM(CASE WHEN ${pillDateExpr} THEN 1 ELSE 0 END) AS pill_total,
          SUM(CASE WHEN ${pillDateExpr} AND l.lead_score IS NOT NULL THEN l.lead_score ELSE 0 END) AS score_sum,
          SUM(CASE WHEN ${pillDateExpr} AND l.lead_score IS NOT NULL THEN 1 ELSE 0 END) AS score_count,
          SUM(CASE WHEN lh.next_follow_up_date >= DATE_SUB(CURDATE(), INTERVAL 90 DAY) AND lh.next_follow_up_date < CURDATE() THEN 1 ELSE 0 END) AS overdue_total
        FROM (${latestUnhandledSubquery}) AS ml
        INNER JOIN lead_follow_up_history AS lh ON lh.id = ml.max_id
        INNER JOIN lead_master AS l ON l.id = ml.lead_id
        ${fullBranchJoinsSql}
        LEFT JOIN lead_follow_up_history AS luh ON luh.id = ml.max_updated_id
        LEFT JOIN contact_mode AS cm1 ON cm1.id = luh.contact_mode
        WHERE lh.is_updated = 0
          AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
          ${combinedScopeWhere}
          ${combinedDateOrOverdueWhere}
        GROUP BY luh.communication_status, luh.contact_mode, LOWER(cm1.name), COALESCE(luh.lead_status_id, l.lead_status_id), aub.id, aur.id
      `;

      const normalizedKpi = ["total", "handled", "unhandled", "overdue"].includes(
        String(kpi_filter || "").toLowerCase(),
      )
        ? String(kpi_filter).toLowerCase()
        : "unhandled";

      const buildCommAndSubWhere = (
        alias,
        cmAlias,
        clauses,
        paramsArr,
        includeCommFilter = true,
      ) => {
        if (includeCommFilter && commFilter !== null) {
          clauses.push(`${alias}.communication_status = ?`);
          paramsArr.push(commFilter);
          if (subFilter) {
            if (commFilter === 1) {
              if (subFilter === "phone") {
                clauses.push(
                  `(${alias}.contact_mode = 1 OR LOWER(${cmAlias}.name) IN ('phone call', 'phone', 'call'))`,
                );
              } else if (subFilter === "whatsapp") {
                clauses.push(
                  `(${alias}.contact_mode = 2 OR LOWER(${cmAlias}.name) = 'whatsapp')`,
                );
              } else if (subFilter === "direct") {
                clauses.push(
                  `(${alias}.contact_mode = 7 OR LOWER(${cmAlias}.name) = 'direct')`,
                );
              }
            } else if (commFilter === 2) {
              if (subFilter === "ringing") {
                clauses.push(
                  `(${alias}.contact_mode = 5 OR LOWER(${cmAlias}.name) IN ('rnr', 'ringing', 'rnr/ringing'))`,
                );
              } else if (
                subFilter === "switched_off" ||
                subFilter === "switched off"
              ) {
                clauses.push(
                  `(${alias}.contact_mode = 8 OR LOWER(${cmAlias}.name) = 'switched off')`,
                );
              } else if (subFilter === "busy") {
                clauses.push(
                  `(${alias}.contact_mode = 9 OR LOWER(${cmAlias}.name) = 'busy')`,
                );
              } else if (
                subFilter === "call_back" ||
                subFilter === "call back"
              ) {
                clauses.push(
                  `(${alias}.contact_mode = 10 OR LOWER(${cmAlias}.name) = 'call back')`,
                );
              } else if (
                subFilter === "data_incorrect" ||
                subFilter === "data incorrect"
              ) {
                clauses.push(
                  `(${alias}.contact_mode = 6 OR LOWER(${cmAlias}.name) = 'data incorrect')`,
                );
              }
            }
          }
        } else if (
          includeCommFilter &&
          action_filter &&
          action_filter !== "all"
        ) {
          clauses.push(`LOWER(ula.name) = ?`);
          paramsArr.push(String(action_filter).toLowerCase());
        }
      };

      // 2B. Fast 2-step pagination: fetch only the page's lead_ids & lh.id first (zero correlated subqueries)
      const buildFollowupWhere = (
        paramsArr,
        includeCommFilter,
        includeRegionBranch = true,
        { useOverdueDate = false } = {},
      ) => {
        const clauses = [];
        buildScopeFilters(clauses, paramsArr, includeRegionBranch, {
          includeLeadStatus: true,
          useLatestFollowupTemp: true,
        });

        if (useOverdueDate) {
          clauses.push(
            `lh.next_follow_up_date >= DATE_SUB(CURDATE(), INTERVAL 90 DAY) AND lh.next_follow_up_date < CURDATE()`,
          );
        } else if (from_date && to_date) {
          clauses.push(`(
            (lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY))
            OR (lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY))
          )`);
          paramsArr.push(from_date, to_date, from_date, to_date);
        }

        buildCommAndSubWhere("luh", "cm1", clauses, paramsArr, includeCommFilter);

        return clauses.length > 0 ? ` AND ${clauses.join(" AND ")}` : "";
      };

      const pageNumber = Math.max(1, parseInt(page, 10) || 1);
      const limitNumber = Math.max(1, Math.min(200, parseInt(limit, 10) || 10));
      const offset = (pageNumber - 1) * limitNumber;

      const needsActionJoin = Boolean(
        commFilter === null && action_filter && action_filter !== "all",
      );
      const needsContactModeJoin = Boolean(commFilter !== null && subFilter);

      let pageIdsSql = "";
      let idsParams = [];
      let kpiAggSql = null;
      let kpiAggParams = [];

      if (normalizedKpi === "unhandled" || normalizedKpi === "overdue") {
        const isOverdueMode = normalizedKpi === "overdue";
        const idsWhere = buildFollowupWhere(idsParams, true, true, {
          useOverdueDate: isOverdueMode,
        });
        pageIdsSql = `
          SELECT
            l.id AS lead_id,
            lh.id AS lead_history_id
          FROM (${latestUnhandledSubquery}) AS ml
          INNER JOIN lead_follow_up_history AS lh ON lh.id = ml.max_id
          INNER JOIN lead_master AS l ON l.id = ml.lead_id
          ${scopeJoinsSql}
          LEFT JOIN lead_follow_up_history AS luh ON luh.id = ml.max_updated_id
          ${needsContactModeJoin ? "LEFT JOIN contact_mode AS cm1 ON cm1.id = luh.contact_mode" : ""}
          ${needsActionJoin ? "LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id" : ""}
          WHERE lh.is_updated = 0
            AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
            ${idsWhere}
          ORDER BY luh.next_follow_up_date ASC, lh.next_follow_up_date ASC, l.id DESC
          LIMIT ? OFFSET ?
        `;
        if (isOverdueMode) {
          const aggScopeWhere = buildScopeFilters([], kpiAggParams, false, {
            includeLeadStatus: false,
          });
          kpiAggSql = `
            SELECT
              luh.communication_status,
              luh.contact_mode,
              LOWER(cm1.name) AS contact_mode_name,
              COALESCE(luh.lead_status_id, l.lead_status_id) AS lead_temp_id,
              aub.id AS user_branch_id,
              aur.id AS user_region_id,
              COUNT(*) AS pill_total,
              SUM(CASE WHEN l.lead_score IS NOT NULL THEN l.lead_score ELSE 0 END) AS score_sum,
              SUM(CASE WHEN l.lead_score IS NOT NULL THEN 1 ELSE 0 END) AS score_count
            FROM (${latestUnhandledSubquery}) AS ml
            INNER JOIN lead_follow_up_history AS lh ON lh.id = ml.max_id
            INNER JOIN lead_master AS l ON l.id = ml.lead_id
            ${fullBranchJoinsSql}
            LEFT JOIN lead_follow_up_history AS luh ON luh.id = ml.max_updated_id
            LEFT JOIN contact_mode AS cm1 ON cm1.id = luh.contact_mode
            WHERE lh.is_updated = 0
              AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
              AND lh.next_follow_up_date >= DATE_SUB(CURDATE(), INTERVAL 90 DAY)
              AND lh.next_follow_up_date < CURDATE()
              ${aggScopeWhere}
            GROUP BY luh.communication_status, luh.contact_mode, LOWER(cm1.name), COALESCE(luh.lead_status_id, l.lead_status_id), aub.id, aur.id
          `;
        }
      } else if (normalizedKpi === "handled") {
        const hScopeWhere = buildScopeFilters([], kpiAggParams, false, {
          includeLeadStatus: false,
        });
        const handledMainWhereParts = [];
        const hMainParams = [...latestHandled.params];
        buildScopeFilters(handledMainWhereParts, hMainParams, true, {
          includeLeadStatus: false,
        });
        if (lead_status_id) {
          handledMainWhereParts.push(
            `COALESCE(lf.lead_status_id, l.lead_status_id) = ?`,
          );
          hMainParams.push(lead_status_id);
        }
        if (from_date && to_date) {
          handledMainWhereParts.push(
            `lf.next_follow_up_date >= ? AND lf.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)`,
          );
          hMainParams.push(from_date, to_date);
        }
        buildCommAndSubWhere("lf", "cm1", handledMainWhereParts, hMainParams, true);
        idsParams = hMainParams;
        const hWhereSql =
          handledMainWhereParts.length > 0
            ? ` AND ${handledMainWhereParts.join(" AND ")}`
            : "";

        pageIdsSql = `
          SELECT
            l.id AS lead_id,
            lf.id AS lead_history_id
          FROM (${latestHandled.sql}) AS mhf
          INNER JOIN lead_follow_up_history AS lf ON lf.id = mhf.max_id
          INNER JOIN lead_master AS l ON l.id = lf.lead_id
          ${scopeJoinsSql}
          ${needsContactModeJoin ? "LEFT JOIN contact_mode AS cm1 ON cm1.id = lf.contact_mode" : ""}
          ${needsActionJoin ? "LEFT JOIN lead_action AS ula ON ula.id = lf.lead_action_id" : ""}
          WHERE lf.is_updated = 1
            AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
            ${hWhereSql}
          ORDER BY lf.next_follow_up_date ASC, lf.id DESC
          LIMIT ? OFFSET ?
        `;

        const hAggDateWhere =
          from_date && to_date
            ? ` AND lf.next_follow_up_date >= ? AND lf.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)`
            : "";
        kpiAggParams.unshift(...latestHandled.params);
        if (from_date && to_date) {
          kpiAggParams.push(from_date, to_date);
        }
        kpiAggSql = `
          SELECT
            lf.communication_status,
            lf.contact_mode,
            LOWER(cm1.name) AS contact_mode_name,
            COALESCE(lf.lead_status_id, l.lead_status_id) AS lead_temp_id,
            aub.id AS user_branch_id,
            aur.id AS user_region_id,
            COUNT(*) AS pill_total,
            SUM(CASE WHEN l.lead_score IS NOT NULL THEN l.lead_score ELSE 0 END) AS score_sum,
            SUM(CASE WHEN l.lead_score IS NOT NULL THEN 1 ELSE 0 END) AS score_count
          FROM (${latestHandled.sql}) AS mhf
          INNER JOIN lead_follow_up_history AS lf ON lf.id = mhf.max_id
          INNER JOIN lead_master AS l ON l.id = lf.lead_id
          ${fullBranchJoinsSql}
          LEFT JOIN contact_mode AS cm1 ON cm1.id = lf.contact_mode
          WHERE lf.is_updated = 1
            AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
            ${hScopeWhere}
            ${hAggDateWhere}
          GROUP BY lf.communication_status, lf.contact_mode, LOWER(cm1.name), COALESCE(lf.lead_status_id, l.lead_status_id), aub.id, aur.id
        `;
      } else {
        // normalizedKpi === "total": Handled + Unhandled combined for the active date range
        const buildUnionSql = (includeRegionBranch, includeTempFilter, includeCommSub) => {
          const uParams = [...latestHandled.params];
          const hParts = [];
          buildScopeFilters(hParts, uParams, includeRegionBranch, {
            includeLeadStatus: false,
          });
          if (includeTempFilter && lead_status_id) {
            hParts.push(`COALESCE(lf.lead_status_id, l.lead_status_id) = ?`);
            uParams.push(lead_status_id);
          }
          if (from_date && to_date) {
            hParts.push(
              `lf.next_follow_up_date >= ? AND lf.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)`,
            );
            uParams.push(from_date, to_date);
          }
          if (includeCommSub) {
            buildCommAndSubWhere("lf", "cm1", hParts, uParams, true);
          }

          const uParts = [];
          buildScopeFilters(uParts, uParams, includeRegionBranch, {
            includeLeadStatus: false,
          });
          if (includeTempFilter && lead_status_id) {
            uParts.push(`COALESCE(luh.lead_status_id, l.lead_status_id) = ?`);
            uParams.push(lead_status_id);
          }
          if (from_date && to_date) {
            uParts.push(`(
              (lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY))
              OR (lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY))
            )`);
            uParams.push(from_date, to_date, from_date, to_date);
          }
          if (includeCommSub) {
            buildCommAndSubWhere("luh", "cm1", uParts, uParams, true);
          }

          const joinsSql = includeRegionBranch ? scopeJoinsSql : fullBranchJoinsSql;
          const hWhere = hParts.length > 0 ? ` AND ${hParts.join(" AND ")}` : "";
          const uWhere = uParts.length > 0 ? ` AND ${uParts.join(" AND ")}` : "";

          const sql = `
            SELECT
              l.id AS lead_id,
              lf.id AS lead_history_id,
              lf.communication_status,
              lf.contact_mode,
              LOWER(cm1.name) AS contact_mode_name,
              COALESCE(lf.lead_status_id, l.lead_status_id) AS lead_temp_id,
              ${includeRegionBranch ? "NULL AS user_branch_id, NULL AS user_region_id," : "aub.id AS user_branch_id, aur.id AS user_region_id,"}
              l.lead_score,
              lf.next_follow_up_date AS sort_date
            FROM (${latestHandled.sql}) AS mhf
            INNER JOIN lead_follow_up_history AS lf ON lf.id = mhf.max_id
            INNER JOIN lead_master AS l ON l.id = lf.lead_id
            ${joinsSql}
            LEFT JOIN contact_mode AS cm1 ON cm1.id = lf.contact_mode
            ${needsActionJoin && includeCommSub ? "LEFT JOIN lead_action AS ula ON ula.id = lf.lead_action_id" : ""}
            WHERE lf.is_updated = 1
              AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
              ${hWhere}
            UNION ALL
            SELECT
              l.id AS lead_id,
              lh.id AS lead_history_id,
              luh.communication_status,
              luh.contact_mode,
              LOWER(cm1.name) AS contact_mode_name,
              COALESCE(luh.lead_status_id, l.lead_status_id) AS lead_temp_id,
              ${includeRegionBranch ? "NULL AS user_branch_id, NULL AS user_region_id," : "aub.id AS user_branch_id, aur.id AS user_region_id,"}
              l.lead_score,
              COALESCE(luh.next_follow_up_date, lh.next_follow_up_date) AS sort_date
            FROM (${latestUnhandledSubquery}) AS ml
            INNER JOIN lead_follow_up_history AS lh ON lh.id = ml.max_id
            INNER JOIN lead_master AS l ON l.id = ml.lead_id
            ${joinsSql}
            LEFT JOIN lead_follow_up_history AS luh ON luh.id = ml.max_updated_id
            LEFT JOIN contact_mode AS cm1 ON cm1.id = luh.contact_mode
            ${needsActionJoin && includeCommSub ? "LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id" : ""}
            WHERE lh.is_updated = 0
              AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
              ${uWhere}
          `;
          return { sql, params: uParams };
        };

        const mainUnion = buildUnionSql(true, true, true);
        idsParams = mainUnion.params;
        pageIdsSql = `
          SELECT lead_id, lead_history_id
          FROM (${mainUnion.sql}) AS u_all
          ORDER BY sort_date ASC, lead_id DESC, lead_history_id DESC
          LIMIT ? OFFSET ?
        `;

        const aggUnion = buildUnionSql(false, false, false);
        kpiAggParams = aggUnion.params;
        kpiAggSql = `
          SELECT
            communication_status,
            contact_mode,
            contact_mode_name,
            lead_temp_id,
            user_branch_id,
            user_region_id,
            COUNT(*) AS pill_total,
            SUM(CASE WHEN lead_score IS NOT NULL THEN lead_score ELSE 0 END) AS score_sum,
            SUM(CASE WHEN lead_score IS NOT NULL THEN 1 ELSE 0 END) AS score_count
          FROM (${aggUnion.sql}) AS u_agg
          GROUP BY communication_status, contact_mode, contact_mode_name, lead_temp_id, user_branch_id, user_region_id
        `;
      }

      const [
        [[handledRow]],
        [combinedRows],
        [pageIdRows],
        branchCatalog,
        kpiAggResult,
      ] = await Promise.all([
        pool.query(handledSql, handledParams),
        pool.query(combinedUnhandledSql, combinedParams),
        pool.query(pageIdsSql, [...idsParams, limitNumber, offset]),
        getBranchCatalog(),
        kpiAggSql ? pool.query(kpiAggSql, kpiAggParams) : Promise.resolve([null]),
      ]);
      const kpiAggRows = kpiAggResult ? kpiAggResult[0] : null;

      // Roll up communication status pill counts, sub-bucket counts, lead_temp_counts, branch_counts, unhandled_count & overdue_count in one pass
      const statusCounts = {
        all: 0,
        communicated: 0,
        not_communicated: 0,
      };
      const communicationActions = {
        phone: 0,
        whatsapp: 0,
        direct: 0,
      };
      const notCommunicationActions = {
        ringing: 0,
        switched_off: 0,
        busy: 0,
        call_back: 0,
        data_incorrect: 0,
      };
      const leadTempCounts = {
        5: 0,
        1: 0,
        2: 0,
        3: 0,
        7: 0,
        6: 0,
        4: 0,
      };
      const branchCountMap = new Map();
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;
      const filterTempId = lead_status_id ? Number(lead_status_id) : null;

      let unhandledCount = 0;
      let overdueCount = 0;
      let filteredSubTotal = 0;
      let scoreSum = 0;
      let scoreCount = 0;

      const getModeKey = (commSt, modeId, modeName) => {
        const mId = modeId != null ? Number(modeId) : null;
        const mName = modeName ? String(modeName).toLowerCase() : "";
        if (commSt === 1) {
          if (mId === 1 || ["phone call", "phone", "call"].includes(mName))
            return "phone";
          if (mId === 2 || mName === "whatsapp") return "whatsapp";
          if (mId === 7 || mName === "direct") return "direct";
        } else if (commSt === 2) {
          if (mId === 5 || ["rnr", "ringing", "rnr/ringing"].includes(mName))
            return "ringing";
          if (mId === 8 || mName === "switched off") return "switched_off";
          if (mId === 9 || mName === "busy") return "busy";
          if (mId === 10 || mName === "call back") return "call_back";
          if (mId === 6 || mName === "data incorrect") return "data_incorrect";
        }
        return null;
      };

      const normalizedSubFilter = subFilter
        ? subFilter.replace(/ /g, "_")
        : null;

      // First compute summary unhandledCount & overdueCount from combinedRows (so KPI cards stay accurate regardless of active kpi_filter)
      combinedRows.forEach((r) => {
        const pillCnt = Number(r.pill_total || 0);
        const overdueCnt = Number(r.overdue_total || 0);
        const rowTempId = r.lead_temp_id != null ? Number(r.lead_temp_id) : null;
        const matchesTemp = filterTempId === null || rowTempId === filterTempId;
        const matchesRegion =
          filterRegionId === null ||
          (r.user_region_id != null &&
            Number(r.user_region_id) === filterRegionId);
        const matchesBranch =
          filterBranchId === null ||
          (r.user_branch_id != null &&
            Number(r.user_branch_id) === filterBranchId);

        if (matchesRegion && matchesBranch && matchesTemp) {
          overdueCount += overdueCnt;
          if (pillCnt > 0) {
            unhandledCount += pillCnt;
          }
        }
      });

      const activeAggRows = kpiAggRows || combinedRows;
      activeAggRows.forEach((r) => {
        const pillCnt = Number(r.pill_total || 0);
        const rowCommStatus =
          r.communication_status != null
            ? Number(r.communication_status)
            : null;
        const rowTempId = r.lead_temp_id != null ? Number(r.lead_temp_id) : null;
        const rowModeKey = getModeKey(
          rowCommStatus,
          r.contact_mode,
          r.contact_mode_name,
        );

        const matchesTemp = filterTempId === null || rowTempId === filterTempId;
        const matchesComm =
          commFilter === null || rowCommStatus === commFilter;
        const matchesSub =
          commFilter === null ||
          !normalizedSubFilter ||
          rowModeKey === normalizedSubFilter;

        if (pillCnt > 0 && matchesTemp && matchesComm && matchesSub) {
          if (r.user_branch_id != null) {
            const bId = Number(r.user_branch_id);
            branchCountMap.set(bId, (branchCountMap.get(bId) || 0) + pillCnt);
          }
        }

        const matchesRegion =
          filterRegionId === null ||
          (r.user_region_id != null &&
            Number(r.user_region_id) === filterRegionId);
        const matchesBranch =
          filterBranchId === null ||
          (r.user_branch_id != null &&
            Number(r.user_branch_id) === filterBranchId);

        if (matchesRegion && matchesBranch) {
          if (matchesTemp) {
            if (pillCnt > 0) {
              statusCounts.all += pillCnt;
              if (rowCommStatus === 1) {
                statusCounts.communicated += pillCnt;
                if (rowModeKey && communicationActions[rowModeKey] !== undefined) {
                  communicationActions[rowModeKey] += pillCnt;
                }
              } else if (rowCommStatus === 2) {
                statusCounts.not_communicated += pillCnt;
                if (
                  rowModeKey &&
                  notCommunicationActions[rowModeKey] !== undefined
                ) {
                  notCommunicationActions[rowModeKey] += pillCnt;
                }
              }
              if (matchesComm && matchesSub) {
                filteredSubTotal += pillCnt;
                scoreSum += Number(r.score_sum || 0);
                scoreCount += Number(r.score_count || 0);
              }
            }
          }
          if (
            pillCnt > 0 &&
            matchesComm &&
            matchesSub &&
            rowTempId &&
            leadTempCounts[rowTempId] !== undefined
          ) {
            leadTempCounts[rowTempId] += pillCnt;
          }
        }
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      const totalRows =
        commFilter !== null ? filteredSubTotal : statusCounts.all;

      // 3. Hydrate only the 10-row page
      let rows = [];
      if (pageIdRows.length > 0) {
        const lhIds = pageIdRows.map((r) => r.lead_history_id);
        const leadIds = pageIdRows.map((r) => r.lead_id);

        const [detailRows] = await pool.query(
          `
            SELECT
              l.id,
              lh.id AS lead_history_id,
              l.name AS candidate_name,
              l.phone_code,
              l.phone,
              l.whatsapp_phone_code,
              l.whatsapp,
              l.email,
              l.primary_course_id,
              pt.name AS primary_course,
              l.lead_type_id,
              lt.name AS lead_type,
              COALESCE(luh.lead_status_id, l.lead_status_id) AS lead_status_id,
              COALESCE(luh_ls.name, ls.name) AS lead_status,
              l.lead_score,
              aub.id AS branch_id,
              aub.name AS branch_name,
              aur.id AS region_id,
              aur.name AS region_name,
              l.assigned_to,
              au.view_user_id AS assigned_to_view_user_id,
              au.user_name AS counsellor_name,
              COALESCE(lh.next_follow_up_date, l.next_follow_up_date) AS next_follow_up_date,
              lh.next_followup_time,
              l.expected_join_date,
              l.counsel,
              l.counsel_type,
              COALESCE(NULLIF(luh.comments, ''), l.comments) AS comments,
              luh.id AS last_followup_id,
              luh.comments AS last_followup_comments,
              luh.communication_status,
              cm_status.name AS communication_status_name,
              luh.contact_mode,
              cm_mode.name AS contact_mode_name,
              luh.response_status,
              luh.updated_by,
              uu.user_name AS updated_by_name,
              luh.updated_date,
              lh.is_updated,
              ula.id AS action_id,
              ula.name AS action_name,
              0 AS is_customer_reg,
              IFNULL(cnt_tbl.followup_count, 0) AS followup_count
            FROM lead_follow_up_history AS lh
            INNER JOIN lead_master AS l ON l.id = lh.lead_id
            LEFT JOIN users AS au ON au.user_id = l.assigned_to
            LEFT JOIN branches AS aub ON aub.id = au.branch_id
            LEFT JOIN region AS aur ON aur.id = aub.region_id
            LEFT JOIN technologies AS pt ON pt.id = l.primary_course_id
            LEFT JOIN lead_type AS lt ON lt.id = l.lead_type_id
            LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
            LEFT JOIN (
              SELECT lead_id, MAX(id) AS max_u_id, COUNT(*) AS followup_count
              FROM lead_follow_up_history
              WHERE is_updated = 1 AND lead_id IN (?)
              GROUP BY lead_id
            ) AS cnt_tbl ON cnt_tbl.lead_id = l.id
            LEFT JOIN lead_follow_up_history AS luh ON luh.id = CASE WHEN lh.is_updated = 1 THEN lh.id ELSE cnt_tbl.max_u_id END
            LEFT JOIN lead_status AS luh_ls ON luh_ls.id = luh.lead_status_id
            LEFT JOIN communication_master AS cm_status ON cm_status.id = luh.communication_status
            LEFT JOIN contact_mode AS cm_mode ON cm_mode.id = luh.contact_mode
            LEFT JOIN users AS uu ON uu.user_id = luh.updated_by
            LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id
            WHERE lh.id IN (?)
            ORDER BY FIELD(lh.id, ?)
          `,
          [leadIds, lhIds, lhIds],
        );
        rows = detailRows;
      }

      const handledCount = Number(handledRow?.handled_count || 0);
      const totalFollowups = handledCount + unhandledCount;
      const avgHandlingSeconds =
        handledRow?.avg_handling_seconds !== null &&
        handledRow?.avg_handling_seconds !== undefined
          ? Number(handledRow.avg_handling_seconds)
          : null;

      const avgLeadScore =
        scoreCount > 0 ? Math.round(scoreSum / scoreCount) : null;

      return {
        summary: {
          total_followups: totalFollowups,
          overdue_count: overdueCount,
          handled_count: handledCount,
          unhandled_count: unhandledCount,
          avg_handling_time_seconds: avgHandlingSeconds,
        },
        avg_lead_score: avgLeadScore,
        status_counts: statusCounts,
        communication_actions: communicationActions,
        not_communication_actions: notCommunicationActions,
        lead_temp_counts: leadTempCounts,
        branch_counts,
        data: rows,
        pagination: {
          total: totalRows,
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(totalRows / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadFollowupDetails: async (lead_id) => {
    try {
      const [historyRows] = await pool.query(
        `
          SELECT
            lh.id,
            lh.lead_id,
            lh.comments,
            lh.updated_by,
            u.user_name AS updated_by_name,
            lh.updated_date,
            lh.lead_action_id,
            la.name AS lead_action_name,
            lh.lead_status_id,
            ls.name AS lead_status_name,
            lh.communication_status,
            cm.name AS communication_status_name,
            lh.contact_mode,
            cm1.name AS contact_mode_name,
            lh.interest_rate,
            lh.lead_score,
            lh.response_status,
            (
              SELECT lh2.next_follow_up_date
              FROM lead_follow_up_history AS lh2
              WHERE lh2.lead_id = lh.lead_id
                AND lh2.id > lh.id
              ORDER BY lh2.id ASC
              LIMIT 1
            ) AS next_follow_up_date,
            lh.next_followup_time
          FROM lead_follow_up_history AS lh
          LEFT JOIN users AS u ON lh.updated_by = u.user_id
          LEFT JOIN lead_action AS la ON lh.lead_action_id = la.id
          LEFT JOIN lead_status AS ls ON lh.lead_status_id = ls.id
          LEFT JOIN communication_master AS cm ON lh.communication_status = cm.id
          LEFT JOIN contact_mode AS cm1 ON lh.contact_mode = cm1.id
          WHERE lh.is_updated = 1 AND lh.lead_id = ?
          ORDER BY lh.updated_date DESC, lh.id DESC
        `,
        [lead_id],
      );

      const [trackRows] = await pool.query(
        `
          SELECT
            lt.id,
            lt.lead_id,
            lt.lead_status,
            lt.status_date,
            lt.updated_by,
            u.user_name AS updated_by_name
          FROM lead_track AS lt
          LEFT JOIN users AS u ON lt.updated_by = u.user_id
          WHERE lt.lead_id = ?
          ORDER BY lt.id DESC
          LIMIT 30
        `,
        [lead_id],
      );

      return {
        histories: historyRows,
        tracks: trackRows,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  quickUpdateFollowup: async ({
    lead_id,
    lead_history_id,
    next_follow_up_date,
    next_follow_up_time,
    comments,
    lead_action_id,
    updated_by,
    updated_date,
  }) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const nowDate =
        updated_date || new Date().toISOString().slice(0, 19).replace("T", " ");

      let targetHistoryId = lead_history_id;
      if (!targetHistoryId) {
        const [pendingRows] = await connection.query(
          `SELECT id FROM lead_follow_up_history WHERE lead_id = ? AND is_updated = 0 ORDER BY id DESC LIMIT 1`,
          [lead_id],
        );
        targetHistoryId = pendingRows[0]?.id || null;
      }

      if (targetHistoryId) {
        await connection.query(
          `
            UPDATE lead_follow_up_history
            SET
              comments = COALESCE(?, comments),
              updated_by = ?,
              updated_date = ?,
              is_updated = 1,
              lead_action_id = COALESCE(?, lead_action_id)
            WHERE id = ?
          `,
          [
            comments || null,
            updated_by,
            nowDate,
            lead_action_id || null,
            targetHistoryId,
          ],
        );
      } else {
        await connection.query(
          `
            INSERT INTO lead_follow_up_history
              (lead_id, lead_action_id, comments, updated_by, updated_date, is_updated)
            VALUES (?, ?, ?, ?, ?, 1)
          `,
          [
            lead_id,
            lead_action_id || null,
            comments || "Follow-up updated",
            updated_by,
            nowDate,
          ],
        );
      }

      if (next_follow_up_date) {
        await connection.query(
          `
            INSERT INTO lead_follow_up_history
              (lead_id, next_follow_up_date, today_followup_date, next_followup_time)
            VALUES (?, ?, ?, ?)
          `,
          [
            lead_id,
            next_follow_up_date,
            nowDate,
            next_follow_up_time || null,
          ],
        );

        await connection.query(
          `
            UPDATE lead_master
            SET
              next_follow_up_date = ?,
              comments = COALESCE(?, comments)
            WHERE id = ?
          `,
          [next_follow_up_date, comments || null, lead_id],
        );

        await connection.query(
          `INSERT INTO lead_track (lead_id, lead_status, status_date, updated_by) VALUES (?, ?, ?, ?)`,
          [
            lead_id,
            `Next follow scheduled on ${next_follow_up_date}`,
            nowDate,
            updated_by,
          ],
        );
      }

      await connection.commit();
      return { updated: true };
    } catch (error) {
      await connection.rollback();
      throw new Error(error.message);
    } finally {
      connection.release();
    }
  },
};

module.exports = FollowupModel;
