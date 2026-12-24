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
    action_filter = "all",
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

        if (lead_status_id) {
          clauses.push(`l.lead_status_id = ?`);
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

      // 1. Handled KPI Count (pure is_updated = 1 scan, no OR / no correlated NOT EXISTS)
      const handledParams = [];
      const handledScopeWhere = buildScopeFilters([], handledParams, true);
      const handledDateWhere =
        from_date && to_date
          ? ` AND lf.next_follow_up_date >= ? AND lf.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)`
          : "";
      if (from_date && to_date) {
        handledParams.push(from_date, to_date);
      }

      const handledSql = `
        SELECT COUNT(*) AS handled_count
        FROM lead_follow_up_history AS lf
        INNER JOIN lead_master AS l ON l.id = lf.lead_id
        ${scopeJoinsSql}
        WHERE lf.is_updated = 1
          AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
          ${handledScopeWhere}
          ${handledDateWhere}
      `;

      // 2. Single-pass Unhandled KPI + Overdue + Status Pill Counts + Branch Counts
      const combinedParams = [];
      let pillDateExpr = "1 = 1";
      let kpiDateExpr = "1 = 1";
      let combinedDateOrOverdueWhere = "";

      if (from_date && to_date) {
        pillDateExpr = `((lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)) OR (lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY)))`;
        kpiDateExpr = `(lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY))`;
        combinedParams.push(from_date, to_date, from_date, to_date);
        combinedParams.push(from_date, to_date);
      }

      const combinedScopeWhere = buildScopeFilters([], combinedParams, false);

      if (from_date && to_date) {
        combinedDateOrOverdueWhere = ` AND (
          (lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY))
          OR (lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY))
          OR lh.next_follow_up_date < CURDATE()
        )`;
        combinedParams.push(from_date, to_date, from_date, to_date);
      }

      const combinedUnhandledSql = `
        SELECT
          IFNULL(ula.name, 'No Status') AS status_name,
          aub.id AS user_branch_id,
          aur.id AS user_region_id,
          SUM(CASE WHEN ${pillDateExpr} THEN 1 ELSE 0 END) AS pill_total,
          SUM(CASE WHEN ${kpiDateExpr} THEN 1 ELSE 0 END) AS unhandled_total,
          SUM(CASE WHEN lh.next_follow_up_date < CURDATE() THEN 1 ELSE 0 END) AS overdue_total
        FROM (${latestUnhandledSubquery}) AS ml
        INNER JOIN lead_follow_up_history AS lh ON lh.id = ml.max_id
        INNER JOIN lead_master AS l ON l.id = ml.lead_id
        ${fullBranchJoinsSql}
        LEFT JOIN lead_follow_up_history AS luh ON luh.id = ml.max_updated_id
        LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id
        WHERE lh.is_updated = 0
          AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
          ${combinedScopeWhere}
          ${combinedDateOrOverdueWhere}
        GROUP BY ula.name, aub.id, aur.id
      `;

      // 2B. Fast 2-step pagination: fetch only the page's lead_ids & lh.id first (zero correlated subqueries)
      const buildFollowupWhere = (
        paramsArr,
        includeActionFilter,
        includeRegionBranch = true,
      ) => {
        const clauses = [];
        buildScopeFilters(clauses, paramsArr, includeRegionBranch);

        if (from_date && to_date) {
          clauses.push(`(
            (lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY))
            OR (lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY))
          )`);
          paramsArr.push(from_date, to_date, from_date, to_date);
        }

        if (includeActionFilter && action_filter && action_filter !== "all") {
          clauses.push(`LOWER(ula.name) = ?`);
          paramsArr.push(String(action_filter).toLowerCase());
        }

        return clauses.length > 0 ? ` AND ${clauses.join(" AND ")}` : "";
      };

      const pageNumber = Math.max(1, parseInt(page, 10) || 1);
      const limitNumber = Math.max(1, Math.min(200, parseInt(limit, 10) || 10));
      const offset = (pageNumber - 1) * limitNumber;

      const needsActionJoin = Boolean(
        action_filter && action_filter !== "all",
      );
      const idsParams = [];
      const idsWhere = buildFollowupWhere(idsParams, true, true);
      const pageIdsSql = `
        SELECT
          l.id AS lead_id,
          lh.id AS lead_history_id
        FROM (${latestUnhandledSubquery}) AS ml
        INNER JOIN lead_follow_up_history AS lh ON lh.id = ml.max_id
        INNER JOIN lead_master AS l ON l.id = ml.lead_id
        ${scopeJoinsSql}
        LEFT JOIN lead_follow_up_history AS luh ON luh.id = ml.max_updated_id
        ${needsActionJoin ? "LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id" : ""}
        WHERE lh.is_updated = 0
          AND NOT EXISTS (SELECT 1 FROM customers AS c WHERE c.lead_id = l.id)
          ${idsWhere}
        ORDER BY luh.next_follow_up_date ASC, lh.next_follow_up_date ASC, l.id DESC
        LIMIT ? OFFSET ?
      `;

      const [[[handledRow]], [combinedRows], [pageIdRows], branchCatalog] =
        await Promise.all([
          pool.query(handledSql, handledParams),
          pool.query(combinedUnhandledSql, combinedParams),
          pool.query(pageIdsSql, [...idsParams, limitNumber, offset]),
          getBranchCatalog(),
        ]);

      // Roll up status pill counts, branch_counts, unhandled_count & overdue_count in one pass
      const statusCounts = { all: 0 };
      FOLLOWUP_STATUS_PILLS.forEach((s) => {
        statusCounts[s] = 0;
      });
      const branchCountMap = new Map();
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;
      const normalizedActionFilter =
        action_filter && action_filter !== "all"
          ? String(action_filter).toLowerCase()
          : null;

      let unhandledCount = 0;
      let overdueCount = 0;

      combinedRows.forEach((r) => {
        const pillCnt = Number(r.pill_total || 0);
        const unhandledCnt = Number(r.unhandled_total || 0);
        const overdueCnt = Number(r.overdue_total || 0);

        if (pillCnt > 0) {
          const matchesAction =
            normalizedActionFilter === null ||
            (r.status_name &&
              String(r.status_name).toLowerCase() === normalizedActionFilter);

          if (matchesAction && r.user_branch_id != null) {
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
          unhandledCount += unhandledCnt;
          overdueCount += overdueCnt;
          if (pillCnt > 0) {
            statusCounts.all += pillCnt;
            if (r.status_name) {
              statusCounts[r.status_name] =
                (statusCounts[r.status_name] || 0) + pillCnt;
            }
          }
        }
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      const totalRows =
        action_filter && action_filter !== "all"
          ? Number(statusCounts[action_filter] || 0)
          : statusCounts.all;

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
              l.lead_status_id,
              ls.name AS lead_status,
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
              COALESCE(NULLIF(luh.comments, ''), l.comments) AS comments,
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
            LEFT JOIN lead_follow_up_history AS luh ON luh.id = cnt_tbl.max_u_id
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

      return {
        summary: {
          total_followups: totalFollowups,
          overdue_count: overdueCount,
          handled_count: handledCount,
          unhandled_count: unhandledCount,
        },
        status_counts: statusCounts,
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
            lh.communication_status,
            cm.name AS communication_status_name,
            lh.contact_mode,
            cm1.name AS contact_mode_name,
            lh.interest_rate,
            lh.next_follow_up_date,
            lh.next_followup_time
          FROM lead_follow_up_history AS lh
          LEFT JOIN users AS u ON lh.updated_by = u.user_id
          LEFT JOIN lead_action AS la ON lh.lead_action_id = la.id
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
