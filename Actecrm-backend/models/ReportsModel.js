const pool = require("../config/dbconfig");
const { CONSTANT_STATUS } = require("../constants/constant");

const leadBucketCountsCache = new Map();
const openLeadsCountsCache = new Map();
const followUpCountsCache = new Map();

const ReportModel = {
  clearLeadCache: () => {
    leadBucketCountsCache.clear();
    openLeadsCountsCache.clear();
    followUpCountsCache.clear();
  },
  reportScoreBoard: async (
    user_ids,
    start_date,
    end_date,
    boundaryDay = 26,
    type = "month",
  ) => {
    try {
      // --- Helpers ---------------------------------------------------------
      const toNum = (v) => {
        if (v === null || v === undefined) return 0;
        const n = Number(v);
        return Number.isNaN(n) ? 0 : n;
      };

      // ensure boundaryDay is a safe integer between 1 and 28-31 (we only use it as a number)
      boundaryDay = Number(boundaryDay) || 26;
      if (boundaryDay < 1) boundaryDay = 1;
      if (boundaryDay > 31) boundaryDay = 31;

      // Parse incoming date (accepts Date or 'YYYY-MM-DD' string)
      const parseToDateOnly = (d) => {
        if (!d) return null;
        if (d instanceof Date && !isNaN(d)) {
          const dt = new Date(d.getTime());
          dt.setHours(0, 0, 0, 0);
          return dt;
        }
        // assume 'YYYY-MM-DD' (no timezone shift)
        const iso =
          typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            ? `${d}T00:00:00`
            : d;
        const dt = new Date(iso);
        if (isNaN(dt)) return null;
        dt.setHours(0, 0, 0, 0);
        return dt;
      };

      const formatDateTimeSQL = (dt) => {
        // returns 'YYYY-MM-DD HH:MM:SS' (local time)
        const z = (n) => n.toString().padStart(2, "0");
        return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(
          dt.getDate(),
        )} ${z(dt.getHours())}:${z(dt.getMinutes())}:${z(dt.getSeconds())}`;
      };

      // Build half-open range: start_inclusive = start_date 00:00:00, end_exclusive = (end_date + 1 day) 00:00:00
      const startDateOnly = parseToDateOnly(start_date);
      const endDateOnly = parseToDateOnly(end_date);
      if (!startDateOnly || !endDateOnly) {
        throw new Error(
          "Invalid start_date or end_date. Expect 'YYYY-MM-DD' or Date.",
        );
      }
      const startDateTimeSQL = formatDateTimeSQL(startDateOnly);
      const endExclusiveDate = new Date(endDateOnly.getTime());
      endExclusiveDate.setDate(endExclusiveDate.getDate() + 1); // +1 day for half-open end
      const endExclusiveDateTimeSQL = formatDateTimeSQL(endExclusiveDate);

      // --- SQL (we inject boundaryDay as a safe number after validation) ----
      // Note: boundaryDay is inserted into SQL string (safe because validated as integer).
      const b = boundaryDay;
      const isDateMode = type === "date";

      const getLabelSQL = (col) =>
        isDateMode
          ? `DATE_FORMAT(CAST(${col} AS DATE), '%Y-%m-%d')`
          : `DATE_FORMAT(
          CASE WHEN DAY(CAST(${col} AS DATE)) >= ${b}
            THEN DATE_ADD(CAST(${col} AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(${col} AS DATE)
          END, '%M %Y'
        )`;

      const getSortSQL = (col) =>
        isDateMode
          ? `DATE_FORMAT(CAST(${col} AS DATE), '%Y-%m-%d')`
          : `DATE_FORMAT(
          CASE WHEN DAY(CAST(${col} AS DATE)) >= ${b}
            THEN DATE_ADD(CAST(${col} AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(${col} AS DATE)
          END, '%Y-%m'
        )`;

      const saleVolumeQuery = `
      SELECT IFNULL(SUM(pm.total_amount), 0) AS sale_volume,
        ${getLabelSQL("pm.created_date")} AS sale_month,
        ${getSortSQL("pm.created_date")} AS ym
      FROM customers AS c
      INNER JOIN payment_master AS pm ON c.lead_id = pm.lead_id
      INNER JOIN lead_master AS l ON l.id = c.lead_id
      WHERE 1 = 1
        AND CAST(pm.created_date AS DATE) BETWEEN ? AND ?
    `;

      const collectionQuery = `
      SELECT (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection,
        ${getLabelSQL("c.created_date")} AS sale_month,
        ${getSortSQL("c.created_date")} AS ym
      FROM customers AS c
      INNER JOIN payment_master AS pm ON c.lead_id = pm.lead_id
      INNER JOIN lead_master AS l ON l.id = c.lead_id
      INNER JOIN payment_trans AS pt ON pt.payment_master_id = pm.id
      WHERE pt.payment_status <> 'Rejected'
        AND CAST(c.created_date AS DATE) BETWEEN ? AND ?
    `;

      const totalCollectionQuery = `
      SELECT (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS total_collection,
        ${getLabelSQL("pt.invoice_date")} AS sale_month,
        ${getSortSQL("pt.invoice_date")} AS ym
      FROM lead_master AS l
      INNER JOIN customers AS c ON c.lead_id = l.id
      INNER JOIN payment_master AS pm ON pm.lead_id = c.lead_id
      INNER JOIN payment_trans AS pt ON pt.payment_master_id = pm.id
      WHERE pt.payment_status <> 'Rejected'
        AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?
    `;

      const leadQuery = `
      SELECT COUNT(id) AS total_leads,
        ${getLabelSQL("created_date")} AS sale_month,
        ${getSortSQL("created_date")} AS ym
      FROM lead_master
      WHERE 1 = 1
        AND CAST(created_date AS DATE) BETWEEN ? AND ?
    `;

      const joinQuery = `
      SELECT COUNT(c.id) AS join_count,
        ${getLabelSQL("c.created_date")} AS sale_month,
        ${getSortSQL("c.created_date")} AS ym
      FROM customers AS c
      INNER JOIN lead_master AS l ON c.lead_id = l.id
      WHERE 1 = 1
        AND CAST(c.created_date AS DATE) BETWEEN ? AND ?
    `;

      const followupQuery = `
      SELECT 
        COUNT(lf.id) AS total_followups,
        SUM(CASE WHEN lf.is_updated = 1 THEN 1 ELSE 0 END) AS follow_up_handled,
        SUM(CASE WHEN lf.is_updated = 0 THEN 1 ELSE 0 END) AS follow_up_unhandled,
        ROUND(
          CASE WHEN COUNT(lf.id) = 0 THEN 0
            ELSE (SUM(CASE WHEN lf.is_updated = 1 THEN 1 ELSE 0 END) / COUNT(lf.id)) * 100
          END, 2
        ) AS percentage,
        ${getLabelSQL("lf.next_follow_up_date")} AS sale_month,
        ${getSortSQL("lf.next_follow_up_date")} AS ym
      FROM lead_follow_up_history AS lf
      INNER JOIN lead_master AS l ON l.id = lf.lead_id
      LEFT JOIN customers AS c ON c.lead_id = l.id
      WHERE c.id IS NULL
        AND CAST(lf.next_follow_up_date AS DATE) BETWEEN ? AND ?
    `;

      // --- Params and optional user filter --------------------------------
      const saleParams = [startDateTimeSQL, endExclusiveDateTimeSQL];
      const collectionParams = [startDateTimeSQL, endExclusiveDateTimeSQL];
      const totalParams = [startDateTimeSQL, endExclusiveDateTimeSQL];
      const leadParams = [startDateTimeSQL, endExclusiveDateTimeSQL];
      const joinParams = [startDateTimeSQL, endExclusiveDateTimeSQL];
      const followupParams = [startDateTimeSQL, endExclusiveDateTimeSQL];

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const ph = user_ids.map(() => "?").join(", ");
          // Append by replacing 'WHERE 1 = 1' occurrences — simpler approach: we'll append filter strings to base queries:
          // (Note: in this function we declared queries as constants above — to avoid re-building each string, we will run queries with appended filters.)
          // So push user_ids into each param array, and later we'll run `pool.query(query + userFilterText + " GROUP BY ...", params)`.
          saleParams.push(...user_ids);
          collectionParams.push(...user_ids);
          totalParams.push(...user_ids);
          leadParams.push(...user_ids);
          joinParams.push(...user_ids);
          followupParams.push(...user_ids);

          // We'll set suffixes to include user filter before GROUP BY when executing.
          var userFilterSuffixSale = ` AND l.assigned_to IN (${ph})`;
          var userFilterSuffixCollection = ` AND l.assigned_to IN (${ph})`;
          var userFilterSuffixTotal = ` AND l.assigned_to IN (${ph})`;
          var userFilterSuffixLead = ` AND assigned_to IN (${ph})`;
          var userFilterSuffixJoin = ` AND l.assigned_to IN (${ph})`;
          var userFilterSuffixFollowup = ` AND l.assigned_to IN (${ph})`;
        } else {
          // single id
          saleParams.push(user_ids);
          collectionParams.push(user_ids);
          totalParams.push(user_ids);
          leadParams.push(user_ids);
          joinParams.push(user_ids);
          followupParams.push(user_ids);

          var userFilterSuffixSale = ` AND l.assigned_to = ?`;
          var userFilterSuffixCollection = ` AND l.assigned_to = ?`;
          var userFilterSuffixTotal = ` AND l.assigned_to = ?`;
          var userFilterSuffixLead = ` AND assigned_to = ?`;
          var userFilterSuffixJoin = ` AND l.assigned_to = ?`;
          var userFilterSuffixFollowup = ` AND l.assigned_to = ?`;
        }
      } else {
        // no user filter
        var userFilterSuffixSale = "";
        var userFilterSuffixCollection = "";
        var userFilterSuffixTotal = "";
        var userFilterSuffixLead = "";
        var userFilterSuffixJoin = "";
        var userFilterSuffixFollowup = "";
      }

      // Add group/order to final SQLs
      const finalSaleQuery =
        saleVolumeQuery +
        userFilterSuffixSale +
        " GROUP BY ym, sale_month ORDER BY ym ASC";
      const finalCollectionQuery =
        collectionQuery +
        userFilterSuffixCollection +
        " GROUP BY ym, sale_month ORDER BY ym ASC";
      const finalTotalQuery =
        totalCollectionQuery +
        userFilterSuffixTotal +
        " GROUP BY ym, sale_month ORDER BY ym ASC";
      const finalLeadQuery =
        leadQuery +
        userFilterSuffixLead +
        " GROUP BY ym, sale_month ORDER BY ym ASC";
      const finalJoinQuery =
        joinQuery +
        userFilterSuffixJoin +
        " GROUP BY ym, sale_month ORDER BY ym ASC";
      const finalFollowupQuery =
        followupQuery +
        userFilterSuffixFollowup +
        " GROUP BY ym, sale_month ORDER BY ym ASC";

      // --- Execute queries -------------------------------------------------
      const [saleRows] = await pool.query(finalSaleQuery, saleParams);
      const [collectionRows] = await pool.query(
        finalCollectionQuery,
        collectionParams,
      );
      const [totalRows] = await pool.query(finalTotalQuery, totalParams);
      const [leadRows] = await pool.query(finalLeadQuery, leadParams);
      const [joinRows] = await pool.query(finalJoinQuery, joinParams);
      const [followupRows] = await pool.query(
        finalFollowupQuery,
        followupParams,
      );

      // --- Build maps -----------------------------------------------------
      const saleMap = (saleRows || []).reduce((acc, r) => {
        acc[r.sale_month] = toNum(r.sale_volume);
        return acc;
      }, {});
      const collectionMap = (collectionRows || []).reduce((acc, r) => {
        acc[r.sale_month] = toNum(r.collection);
        return acc;
      }, {});
      const totalMap = (totalRows || []).reduce((acc, r) => {
        acc[r.sale_month] = toNum(r.total_collection);
        return acc;
      }, {});
      const leadMap = (leadRows || []).reduce((acc, r) => {
        acc[r.sale_month] = toNum(r.total_leads);
        return acc;
      }, {});
      const joinMap = (joinRows || []).reduce((acc, r) => {
        acc[r.sale_month] = toNum(r.join_count);
        return acc;
      }, {});
      const followupMap = (followupRows || []).reduce((acc, r) => {
        acc[r.sale_month] = {
          total_followups: toNum(r.total_followups),
          follow_up_handled: toNum(r.follow_up_handled),
          follow_up_unhandled: toNum(r.follow_up_unhandled),
          followup_percentage: toNum(r.percentage),
        };
        return acc;
      }, {});

      // --- getMonths using same boundaryDay logic --------------------------------
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const getMappedMonthStart = (dateInput) => {
        // dateInput is Date object (00:00:00)
        const d = new Date(dateInput.getTime());
        const day = d.getDate();
        if (day >= boundaryDay) {
          d.setMonth(d.getMonth() + 1);
        }
        // normalize to 1st of mapped month
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      };
      const formatLabel = (d) =>
        `${monthNames[d.getMonth()]} ${d.getFullYear()}`;

      const getLabels = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];

        if (isDateMode) {
          const dates = [];
          const cur = new Date(sDate.getTime());
          const end = new Date(eDate.getTime());
          const formatDate = (d) => {
            const z = (n) => n.toString().padStart(2, "0");
            return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
          };
          while (cur <= end) {
            dates.push(formatDate(cur));
            cur.setDate(cur.getDate() + 1);
          }
          return dates;
        } else {
          const startMapped = getMappedMonthStart(sDate);
          const endMapped = getMappedMonthStart(eDate);

          const months = [];
          const cur = new Date(startMapped.getTime());
          while (cur <= endMapped) {
            months.push(formatLabel(cur));
            cur.setMonth(cur.getMonth() + 1);
          }
          return months;
        }
      };

      const labels = getLabels(start_date, end_date); // e.g. ["January 2025"] or ["2025-01-01", ...]

      // --- Prepare row-wise array & totals ------------------------------
      const row_wise = [];
      let total_sale = 0;
      let total_collection_all = 0;
      let total_leads = 0;
      let total_joins = 0;
      let total_followups = 0;
      let total_followup_handled = 0;
      let total_followup_unhandled = 0;

      // To ensure total_pending is consistent between date and month views,
      // we must aggregate sale_volume and collection by month before calculating pending total.
      const monthPendingAgg = {};

      for (const label of labels) {
        const sale_volume = saleMap[label] ?? 0;
        const collection = collectionMap[label] ?? 0;
        const pending = Math.max(0, sale_volume - collection);
        const total_collection_month = totalMap[label] ?? 0;
        const total_lead = leadMap[label] ?? 0;
        const joins = joinMap[label] ?? 0;
        const follow = followupMap[label] || {
          total_followups: 0,
          follow_up_handled: 0,
          follow_up_unhandled: 0,
          followup_percentage: 0,
        };

        total_sale += sale_volume;
        total_collection_all += total_collection_month;
        total_leads += total_lead;
        total_joins += joins;
        total_followups += follow.total_followups;
        total_followup_handled += follow.follow_up_handled;
        total_followup_unhandled += follow.follow_up_unhandled;

        // Track monthly aggregation for consistent pending total
        let mLabel = label;
        if (isDateMode) {
          const d = new Date(label + "T00:00:00");
          mLabel = formatLabel(getMappedMonthStart(d));
        }
        if (!monthPendingAgg[mLabel]) {
          monthPendingAgg[mLabel] = { sale: 0, coll: 0 };
        }
        monthPendingAgg[mLabel].sale += sale_volume;
        monthPendingAgg[mLabel].coll += collection;

        row_wise.push({
          sale_month: label, // keep field name for schema consistency
          sale_volume: Number(sale_volume.toFixed(2)),
          collection: Number(collection.toFixed(2)),
          total_collection: Number(total_collection_month.toFixed(2)),
          pending: Number(pending.toFixed(2)),
          leads: Number(total_lead),
          joins: Number(joins),
          total_followups: Number(follow.total_followups),
          follow_up_handled: Number(follow.follow_up_handled),
          follow_up_unhandled: Number(follow.follow_up_unhandled),
          followup_percentage: Number(follow.followup_percentage),
        });
      }

      // Calculate total_pending based on monthly sums to ensure consistency
      const total_pending = Object.values(monthPendingAgg).reduce((sum, m) => {
        return sum + Math.max(0, m.sale - m.coll);
      }, 0);

      const overall_followup_percentage =
        total_followups > 0
          ? Number(
              ((total_followup_handled / total_followups) * 100).toFixed(2),
            )
          : 0;

      const totals = {
        sale_volume: Number(total_sale.toFixed(2)),
        total_collection: Number(total_collection_all.toFixed(2)),
        pending_payment: Number(total_pending.toFixed(2)),
        total_leads: Number(total_leads),
        total_joins: Number(total_joins),
        total_followups: Number(total_followups),
        total_followup_handled: Number(total_followup_handled),
        total_followup_unhandled: Number(total_followup_unhandled),
        overall_followup_percentage: overall_followup_percentage,
      };

      return {
        month_wise: row_wise,
        totals,
      };
    } catch (error) {
      // bubble error message up (preserve original message)
      throw new Error(error && error.message ? error.message : String(error));
    }
  },

  reportUserWiseLead: async (
    user_ids,
    start_date,
    end_date,
    boundaryDay = 26,
  ) => {
    try {
      // --- validate/normalize boundaryDay -------------------------------
      boundaryDay = Number(boundaryDay) || 26;
      if (boundaryDay < 1) boundaryDay = 1;
      if (boundaryDay > 31) boundaryDay = 31;

      // --- helpers -------------------------------------------------------
      const toNum = (v) => {
        if (v === null || v === undefined) return 0;
        const n = Number(v);
        return Number.isNaN(n) ? 0 : n;
      };

      const parseToDateOnly = (d) => {
        if (!d) return null;
        if (d instanceof Date && !isNaN(d)) {
          const dt = new Date(d.getTime());
          dt.setHours(0, 0, 0, 0);
          return dt;
        }
        const iso =
          typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            ? `${d}T00:00:00`
            : d;
        const dt = new Date(iso);
        if (isNaN(dt)) return null;
        dt.setHours(0, 0, 0, 0);
        return dt;
      };

      const formatDateTimeSQL = (dt) => {
        const z = (n) => n.toString().padStart(2, "0");
        return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(
          dt.getDate(),
        )} ${z(dt.getHours())}:${z(dt.getMinutes())}:${z(dt.getSeconds())}`;
      };

      // --- build half-open datetimes ------------------------------------
      const startDateOnly = parseToDateOnly(start_date);
      const endDateOnly = parseToDateOnly(end_date);
      if (!startDateOnly || !endDateOnly) {
        throw new Error(
          "Invalid start_date or end_date. Expect 'YYYY-MM-DD' or Date.",
        );
      }
      const startDateTimeSQL = formatDateTimeSQL(startDateOnly);
      const endExclusive = new Date(endDateOnly.getTime());
      endExclusive.setDate(endExclusive.getDate() + 1);
      const endExclusiveDateTimeSQL = formatDateTimeSQL(endExclusive);

      // --- month mapping helpers ----------------------------------------
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const monthAbbrev = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];

      const getMappedMonthStart = (dateInput) => {
        const d = new Date(dateInput.getTime());
        const day = d.getDate();
        if (day >= boundaryDay) d.setMonth(d.getMonth() + 1);
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      };

      const formatLabel = (d) =>
        `${monthNames[d.getMonth()]} ${d.getFullYear()}`; // "January 2025"
      const formatAbbrev = (d) =>
        `${monthAbbrev[d.getMonth()]} ${d.getFullYear()}`; // "Jan 2025"
      const monthKeyFromDate = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        return `${y}-${m}`; // "2025-01"
      };

      const getMonths = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];
        const startMapped = getMappedMonthStart(sDate);
        const endMapped = getMappedMonthStart(eDate);
        const months = [];
        const cur = new Date(startMapped.getTime());
        while (cur <= endMapped) {
          months.push({
            label: formatLabel(cur),
            abbrev: formatAbbrev(cur),
            key: monthKeyFromDate(cur),
            d: new Date(cur.getTime()),
          });
          cur.setMonth(cur.getMonth() + 1);
        }
        return months;
      };

      const months = getMonths(start_date, end_date); // array of mapped months

      // --- build user list: either provided or all Sale users -----------
      let userList = [];

      if (user_ids) {
        const ids = Array.isArray(user_ids) ? user_ids : [user_ids];

        const placeholders = ids.map(() => "?").join(", ");
        const [urows] = await pool.query(
          `SELECT user_id
          FROM users
          WHERE roles LIKE '%Sale%'
            AND user_id IN (${placeholders})`,
          ids,
        );

        userList = urows.map((r) => r.user_id);
      } else {
        const [urows] = await pool.query(
          `SELECT user_id FROM users WHERE roles LIKE '%Sale%'`,
        );
        userList = urows.map((r) => r.user_id);
      }

      // --- prepare user placeholder and params for queries --------------
      const userPlaceholders = userList.map(() => "?").join(", ");
      const userParams = [...userList];

      // --- Aggregates: leads, followups, joins (use half-open datetime filters) ---
      // Leads aggregate (mapped by l.created_date)
      const leadsAgg = `
      SELECT
        u.user_id,
        DATE_FORMAT(
          CASE WHEN DAY(CAST(l.created_date AS DATE)) >= ${boundaryDay}
            THEN DATE_ADD(CAST(l.created_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(l.created_date AS DATE) END, '%Y-%m'
        ) AS month,
        COUNT(l.id) AS total_leads,
        SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END) AS customer_count
      FROM users u
      LEFT JOIN lead_master l ON l.assigned_to = u.user_id AND l.created_date >= ? AND l.created_date < ?
      LEFT JOIN customers c ON c.lead_id = l.id
      WHERE u.roles LIKE '%Sale%' AND u.user_id IN (${userPlaceholders})
      GROUP BY u.user_id, month
    `;

      // Followups aggregate (mapped by lfh.next_follow_up_date) for leads where customer IS NULL
      const followupsAgg = `
      SELECT
        u.user_id,
        DATE_FORMAT(
          CASE WHEN DAY(CAST(lfh.next_follow_up_date AS DATE)) >= ${boundaryDay}
            THEN DATE_ADD(CAST(lfh.next_follow_up_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(lfh.next_follow_up_date AS DATE) END, '%Y-%m'
        ) AS month,
        COUNT(lfh.id) AS lead_followup_count,
        SUM(CASE WHEN lfh.is_updated = 1 THEN 1 ELSE 0 END) AS followup_handled,
        SUM(CASE WHEN lfh.is_updated = 0 THEN 1 ELSE 0 END) AS followup_unhandled
      FROM users u
      LEFT JOIN lead_master l ON l.assigned_to = u.user_id
      LEFT JOIN customers c ON c.lead_id = l.id
      LEFT JOIN lead_follow_up_history lfh ON lfh.lead_id = l.id AND lfh.next_follow_up_date >= ? AND lfh.next_follow_up_date < ?
      WHERE u.roles LIKE '%Sale%' AND c.id IS NULL AND u.user_id IN (${userPlaceholders})
      GROUP BY u.user_id, month
    `;

      // Joining aggregate (mapped by c.created_date)
      const joiningAgg = `
      SELECT
        u.user_id,
        DATE_FORMAT(
          CASE WHEN DAY(CAST(c.created_date AS DATE)) >= ${boundaryDay}
            THEN DATE_ADD(CAST(c.created_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(c.created_date AS DATE) END, '%Y-%m'
        ) AS month,
        COUNT(DISTINCT c.id) AS joined_customers
      FROM users u
      LEFT JOIN lead_master l ON l.assigned_to = u.user_id
      LEFT JOIN customers c ON c.lead_id = l.id AND c.created_date >= ? AND c.created_date < ?
      WHERE u.roles LIKE '%Sale%' AND u.user_id IN (${userPlaceholders})
      GROUP BY u.user_id, month
    `;

      // --- execute aggregates (params: date range then user list for each) ---
      const leadsParams = [
        startDateTimeSQL,
        endExclusiveDateTimeSQL,
        ...userParams,
      ];
      const followupParams = [
        startDateTimeSQL,
        endExclusiveDateTimeSQL,
        ...userParams,
      ];
      const joiningParams = [
        startDateTimeSQL,
        endExclusiveDateTimeSQL,
        ...userParams,
      ];

      const [leadRows] = await pool.query(leadsAgg, leadsParams);
      const [followRows] = await pool.query(followupsAgg, followupParams);
      const [joinRows] = await pool.query(joiningAgg, joiningParams);

      // --- build maps keyed by 'userId||YYYY-MM' ---------------------------
      const leadMap = (leadRows || []).reduce((acc, r) => {
        const key = `${r.user_id}||${r.month}`;
        acc[key] = {
          total_leads: toNum(r.total_leads),
          customer_count: toNum(r.customer_count),
        };
        return acc;
      }, {});

      const followMap = (followRows || []).reduce((acc, r) => {
        const key = `${r.user_id}||${r.month}`;
        acc[key] = {
          lead_followup_count: toNum(r.lead_followup_count),
          followup_handled: toNum(r.followup_handled),
          followup_unhandled: toNum(r.followup_unhandled),
        };
        return acc;
      }, {});

      const joinMap = (joinRows || []).reduce((acc, r) => {
        const key = `${r.user_id}||${r.month}`;
        acc[key] = {
          joined_customers: toNum(r.joined_customers),
        };
        return acc;
      }, {});

      // --- fetch user names (batch) -------------------------------------
      const [userRows] = await pool.query(
        `SELECT user_id, user_name FROM users WHERE user_id IN (${userPlaceholders})`,
        userParams,
      );
      const userNameMap = (userRows || []).reduce((acc, r) => {
        acc[r.user_id] = r.user_name;
        return acc;
      }, {});

      // --- construct final per-user result: every user × every mapped month ---
      const final = [];
      for (const uid of userList) {
        const uname = userNameMap[uid] || "";
        const monthsArr = months.map((m) => {
          const monthKey = m.key; // "YYYY-MM"
          const leadData = leadMap[`${uid}||${monthKey}`] || {
            total_leads: 0,
            customer_count: 0,
          };
          const followData = followMap[`${uid}||${monthKey}`] || {
            lead_followup_count: 0,
            followup_handled: 0,
            followup_unhandled: 0,
          };
          const joinData = joinMap[`${uid}||${monthKey}`] || {
            joined_customers: 0,
          };

          const total_leads = leadData.total_leads;
          const customer_count = leadData.customer_count;
          const lead_to_customer_percentage =
            total_leads > 0
              ? Number(((customer_count / total_leads) * 100).toFixed(2))
              : 0;

          const lead_followup_count = followData.lead_followup_count;
          const followup_handled = followData.followup_handled;
          const followup_unhandled = followData.followup_unhandled;
          const followup_handled_percentage =
            lead_followup_count > 0
              ? Number(
                  ((followup_handled / lead_followup_count) * 100).toFixed(2),
                )
              : 0;

          const joined_customers = joinData.joined_customers;

          final.push({
            user_id: uid,
            user_name: uname,
            month: m.abbrev, // "Jan 2025"
            label: m.label, // "January 2025"
            total_leads,
            customer_count,
            lead_to_customer_percentage,
            lead_followup_count,
            followup_handled,
            followup_unhandled,
            followup_handled_percentage,
            joined_customers,
          });
        });
      }

      return final;
    } catch (error) {
      throw new Error(error && error.message ? error.message : String(error));
    }
  },

  reportBranchWiseScoreBoard: async (
    region_id,
    branch_id,
    start_date,
    end_date,
    boundaryDay = 26,
    type = "month",
  ) => {
    try {
      // --- helpers & validate boundaryDay --------------------------------
      const toNum = (v) => {
        if (v === null || v === undefined) return 0;
        const n = Number(v);
        return Number.isNaN(n) ? 0 : n;
      };

      boundaryDay = Number(boundaryDay) || 26;
      if (boundaryDay < 1) boundaryDay = 1;
      if (boundaryDay > 31) boundaryDay = 31;

      const parseToDateOnly = (d) => {
        if (!d) return null;
        if (d instanceof Date && !isNaN(d)) {
          const dt = new Date(d.getTime());
          dt.setHours(0, 0, 0, 0);
          return dt;
        }
        const iso =
          typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            ? `${d}T00:00:00`
            : d;
        const dt = new Date(iso);
        if (isNaN(dt)) return null;
        dt.setHours(0, 0, 0, 0);
        return dt;
      };

      const formatDateTimeSQL = (dt) => {
        const z = (n) => n.toString().padStart(2, "0");
        return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(
          dt.getDate(),
        )} ${z(dt.getHours())}:${z(dt.getMinutes())}:${z(dt.getSeconds())}`;
      };

      // --- build half-open date range ------------------------------------
      const startDateOnly = parseToDateOnly(start_date);
      const endDateOnly = parseToDateOnly(end_date);
      if (!startDateOnly || !endDateOnly)
        throw new Error(
          "Invalid start_date or end_date. Expect 'YYYY-MM-DD' or Date.",
        );
      const startDateTimeSQL = formatDateTimeSQL(startDateOnly);
      const endExclusive = new Date(endDateOnly.getTime());
      endExclusive.setDate(endExclusive.getDate() + 1);
      const endExclusiveDateTimeSQL = formatDateTimeSQL(endExclusive);

      // --- region filter logic: build region suffix and params -------------
      let regionSuffix = "";
      let branchFetchRegionWhere = "";
      const regionParams = [];

      if (region_id) {
        const [getRegion] = await pool.query(
          `SELECT id, name FROM region WHERE is_active = 1 AND id = ?`,
          [region_id],
        );

        if (getRegion.length) {
          const rname = getRegion[0].name;

          // ---------- REGION + BRANCH ----------
          if (branch_id) {
            regionSuffix = ` AND b.region_id = ? AND b.id = ?`;
            branchFetchRegionWhere = ` WHERE region_id = ? AND id = ? AND is_active = 1`;

            // Exclude Online branch only for Chennai & Bangalore
            if (["Chennai", "Bangalore"].includes(rname)) {
              regionSuffix += ` AND b.name <> 'Online'`;
              branchFetchRegionWhere += ` AND name <> 'Online'`;
            }

            regionParams.push(region_id, branch_id);
          }

          // ---------- ONLY REGION ----------
          else {
            if (["Chennai", "Bangalore"].includes(rname)) {
              regionSuffix = ` AND b.region_id = ? AND b.name <> 'Online'`;
              branchFetchRegionWhere = ` WHERE region_id = ? AND is_active = 1 AND name <> 'Online'`;
            } else {
              regionSuffix = ` AND b.region_id = ?`;
              branchFetchRegionWhere = ` WHERE region_id = ? AND is_active = 1`;
            }

            regionParams.push(region_id);
          }
        }
      } else {
        branchFetchRegionWhere = ` WHERE is_active = 1`;
      }

      const b = boundaryDay;
      const isDateMode = type === "date";

      const getLabelSQL = (col) =>
        isDateMode
          ? `DATE_FORMAT(CAST(${col} AS DATE), '%Y-%m-%d')`
          : `DATE_FORMAT(
          CASE WHEN DAY(CAST(${col} AS DATE)) >= ${b}
            THEN DATE_ADD(CAST(${col} AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(${col} AS DATE)
          END, '%M %Y'
        )`;

      const getSortSQL = (col) =>
        isDateMode
          ? `DATE_FORMAT(CAST(${col} AS DATE), '%Y-%m-%d')`
          : `DATE_FORMAT(
          CASE WHEN DAY(CAST(${col} AS DATE)) >= ${b}
            THEN DATE_ADD(CAST(${col} AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(${col} AS DATE)
          END, '%Y-%m'
        )`;

      // --- Queries: move date filters into JOINs (so LEFT JOIN remains LEFT JOIN) ---
      // sale uses c.created_date mapping/filter inside the customer join
      const saleQueryBase = `
      SELECT
        b.id AS branch_id,
        b.name AS branch_name,
        ${getLabelSQL("c.created_date")} AS sale_month,
        ${getSortSQL("c.created_date")} AS ym,
        IFNULL(SUM(pm.total_amount), 0) AS sale_volume
      FROM branches b
      LEFT JOIN customers c ON b.id = c.branch_id
        ${
          start_date && end_date
            ? ` AND c.created_date >= ? AND c.created_date < ?`
            : ""
        }
      LEFT JOIN lead_master l ON c.lead_id = l.id
      LEFT JOIN payment_master pm ON pm.lead_id = c.lead_id
      WHERE 1 = 1
        ${regionSuffix}
      GROUP BY b.id, b.name, ym, sale_month
    `;

      // collection uses c.created_date mapping/filter inside the customer join but aggregates pt.amount
      const collectionQueryBase = `
      SELECT
        b.id AS branch_id,
        b.name AS branch_name,
        ${getLabelSQL("c.created_date")} AS sale_month,
        ${getSortSQL("c.created_date")} AS ym,
        (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection
      FROM branches b
      LEFT JOIN customers c ON b.id = c.branch_id
        ${
          start_date && end_date
            ? ` AND c.created_date >= ? AND c.created_date < ?`
            : ""
        }
      LEFT JOIN lead_master l ON c.lead_id = l.id
      LEFT JOIN payment_master pm ON pm.lead_id = c.lead_id
      LEFT JOIN payment_trans pt ON pt.payment_master_id = pm.id AND pt.payment_status <> 'Rejected'
      WHERE 1 = 1
        ${regionSuffix}
      GROUP BY b.id, b.name, ym, sale_month
    `;

      // total_collection uses pt.invoice_date mapping/filter inside the payment_trans join
      const totalQueryBase = `
      SELECT
        b.id AS branch_id,
        b.name AS branch_name,
        ${getLabelSQL("pt.invoice_date")} AS sale_month,
        ${getSortSQL("pt.invoice_date")} AS ym,
        (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS total_collection
      FROM branches b
      LEFT JOIN customers c ON b.id = c.branch_id
      LEFT JOIN lead_master l ON c.lead_id = l.id
      LEFT JOIN payment_master pm ON pm.lead_id = c.lead_id
      LEFT JOIN payment_trans pt ON pt.payment_master_id = pm.id AND pt.payment_status <> 'Rejected'
        ${
          start_date && end_date
            ? ` AND pt.invoice_date >= ? AND pt.invoice_date < ?`
            : ""
        }
      WHERE 1 = 1
        ${regionSuffix}
      GROUP BY b.id, b.name, ym, sale_month
    `;

      // --- Execute queries (pass date params in same order as they appear in each query, then region params) -----------
      const saleParams = [];
      const collectionParams = [];
      const totalParams = [];

      if (start_date && end_date) {
        // customer-created filters for sale & collection
        saleParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
        collectionParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
        // payment_trans invoice_date for total
        totalParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
      }
      // append region params at the end of each param array
      saleParams.push(...regionParams);
      collectionParams.push(...regionParams);
      totalParams.push(...regionParams);

      const [saleRows] = await pool.query(saleQueryBase, saleParams);
      const [collectionRows] = await pool.query(
        collectionQueryBase,
        collectionParams,
      );
      const [totalRows] = await pool.query(totalQueryBase, totalParams);

      // --- build lookup maps keyed by 'sale_month||branch_id' ----------------
      const saleMap = (saleRows || []).reduce((acc, r) => {
        acc[`${r.sale_month}||${r.branch_id}`] = toNum(r.sale_volume);
        return acc;
      }, {});
      const collectionMap = (collectionRows || []).reduce((acc, r) => {
        acc[`${r.sale_month}||${r.branch_id}`] = toNum(r.collection);
        return acc;
      }, {});
      const totalMap = (totalRows || []).reduce((acc, r) => {
        acc[`${r.sale_month}||${r.branch_id}`] = toNum(r.total_collection);
        return acc;
      }, {});

      // --- build months list using boundaryDay mapping ----------------------
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const monthAbbrev = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const getMappedMonthStart = (dateInput) => {
        const d = new Date(dateInput.getTime());
        const day = d.getDate();
        if (day >= boundaryDay) d.setMonth(d.getMonth() + 1);
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      };
      const formatLabel = (d) =>
        `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      const formatAbbrev = (d) =>
        `${monthAbbrev[d.getMonth()]} ${d.getFullYear()}`;

      const getLabels = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];

        if (isDateMode) {
          const dates = [];
          const cur = new Date(sDate.getTime());
          const end = new Date(eDate.getTime());
          const formatDate = (d) => {
            const z = (n) => n.toString().padStart(2, "0");
            return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
          };
          while (cur <= end) {
            const label = formatDate(cur);
            dates.push({
              label: label,
              abbrev: label,
            });
            cur.setDate(cur.getDate() + 1);
          }
          return dates;
        } else {
          const startMapped = getMappedMonthStart(sDate);
          const endMapped = getMappedMonthStart(eDate);
          const months = [];
          const cur = new Date(startMapped.getTime());
          while (cur <= endMapped) {
            months.push({
              label: formatLabel(cur),
              abbrev: formatAbbrev(cur),
            });
            cur.setMonth(cur.getMonth() + 1);
          }
          return months;
        }
      };

      const labels = getLabels(start_date, end_date);

      // --- assemble branch list: fetch all branches matching region (so every branch is included) ------
      const branchFetchQuery = `SELECT id AS branch_id, name AS branch_name FROM branches ${branchFetchRegionWhere}`;
      const branchFetchParams = [];

      if (region_id && branch_id) {
        branchFetchParams.push(region_id, branch_id);
      } else if (region_id) {
        branchFetchParams.push(region_id);
      }

      const [branchRows] = await pool.query(
        branchFetchQuery,
        branchFetchParams,
      );
      const branchIds = (branchRows || []).map((r) => r.branch_id);
      if (branchIds.length === 0) return []; // no branches to report

      const branchNameMap = (branchRows || []).reduce((acc, r) => {
        acc[r.branch_id] = r.branch_name;
        return acc;
      }, {});

      // --- build final flattened result: every branch × every month ----------
      const result = [];
      for (const bid of branchIds) {
        const bname = branchNameMap[bid] || "";

        // Track monthly aggregation for consistent pending calculation per branch
        const branchMonthAgg = {};

        for (const mObj of labels) {
          const mLabel = mObj.label;
          const mAbbrev = mObj.abbrev;

          const sale_volume = saleMap[`${mLabel}||${bid}`] ?? 0;
          const collection = collectionMap[`${mLabel}||${bid}`] ?? 0;
          const total_collection = totalMap[`${mLabel}||${bid}`] ?? 0;

          let pendingValue = 0;
          if (isDateMode) {
            // Determine which "sale month" this date belongs to
            const d = new Date(mLabel + "T00:00:00");
            const targetMonthLabel = formatLabel(getMappedMonthStart(d));

            if (!branchMonthAgg[targetMonthLabel]) {
              branchMonthAgg[targetMonthLabel] = { sale: 0, coll: 0 };
            }

            const prevPending = Math.max(
              0,
              branchMonthAgg[targetMonthLabel].sale -
                branchMonthAgg[targetMonthLabel].coll,
            );

            branchMonthAgg[targetMonthLabel].sale += sale_volume;
            branchMonthAgg[targetMonthLabel].coll += collection;

            const nextPending = Math.max(
              0,
              branchMonthAgg[targetMonthLabel].sale -
                branchMonthAgg[targetMonthLabel].coll,
            );

            // Daily pending is the delta in the monthly pending amount
            pendingValue = nextPending - prevPending;
          } else {
            // Monthly view: standard max(0, sale-coll)
            pendingValue = Math.max(0, sale_volume - collection);
          }

          result.push({
            branch_id: bid,
            branch_name: bname,
            month: mAbbrev,
            label: mLabel,
            sale_volume: Number(sale_volume.toFixed(2)),
            collection: Number(collection.toFixed(2)),
            total_collection: Number(total_collection.toFixed(2)),
            pending: Number(pendingValue.toFixed(2)),
          });
        }
      }

      return result;
    } catch (error) {
      throw new Error(error && error.message ? error.message : String(error));
    }
  },

  reportBranchWiseLeads: async (
    region_id,
    branch_id,
    start_date,
    end_date,
    boundaryDay = 26,
    type = "month",
  ) => {
    try {
      // --- helpers & validate boundaryDay --------------------------------
      const toNum = (v) => {
        if (v === null || v === undefined) return 0;
        const n = Number(v);
        return Number.isNaN(n) ? 0 : n;
      };

      boundaryDay = Number(boundaryDay) || 26;
      if (boundaryDay < 1) boundaryDay = 1;
      if (boundaryDay > 31) boundaryDay = 31;

      const isDate = type === "date";

      const parseToDateOnly = (d) => {
        if (!d) return null;
        if (d instanceof Date && !isNaN(d)) {
          const dt = new Date(d.getTime());
          dt.setHours(0, 0, 0, 0);
          return dt;
        }
        const iso =
          typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            ? `${d}T00:00:00`
            : d;
        const dt = new Date(iso);
        if (isNaN(dt)) return null;
        dt.setHours(0, 0, 0, 0);
        return dt;
      };

      const formatDateTimeSQL = (dt) => {
        const z = (n) => n.toString().padStart(2, "0");
        return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(
          dt.getDate(),
        )} ${z(dt.getHours())}:${z(dt.getMinutes())}:${z(dt.getSeconds())}`;
      };

      // --- half-open date range ------------------------------------------
      const startDateOnly = parseToDateOnly(start_date);
      const endDateOnly = parseToDateOnly(end_date);
      if (!startDateOnly || !endDateOnly)
        throw new Error(
          "Invalid start_date or end_date. Expect 'YYYY-MM-DD' or Date.",
        );
      const startDateTimeSQL = formatDateTimeSQL(startDateOnly);
      const endExclusive = new Date(endDateOnly.getTime());
      endExclusive.setDate(endExclusive.getDate() + 1);
      const endExclusiveDateTimeSQL = formatDateTimeSQL(endExclusive);

      // --- region logic -----------------------------
      let regionSuffix = "";
      let branchFetchRegionWhere = "";
      const regionParams = [];

      if (region_id) {
        const [getRegion] = await pool.query(
          `SELECT id, name FROM region WHERE is_active = 1 AND id = ?`,
          [region_id],
        );

        if (getRegion.length) {
          const rname = getRegion[0].name;

          if (branch_id) {
            regionSuffix = ` AND b.region_id = ? AND b.id = ?`;
            branchFetchRegionWhere = ` WHERE region_id = ? AND id = ? AND is_active = 1`;

            if (["Chennai", "Bangalore"].includes(rname)) {
              regionSuffix += ` AND b.name <> 'Online'`;
              branchFetchRegionWhere += ` AND name <> 'Online'`;
            }

            regionParams.push(region_id, branch_id);
          } else {
            if (["Chennai", "Bangalore"].includes(rname)) {
              regionSuffix = ` AND b.region_id = ? AND b.name <> 'Online'`;
              branchFetchRegionWhere = ` WHERE region_id = ? AND is_active = 1 AND name <> 'Online'`;
            } else {
              regionSuffix = ` AND b.region_id = ?`;
              branchFetchRegionWhere = ` WHERE region_id = ? AND is_active = 1`;
            }

            regionParams.push(region_id);
          }
        }
      } else {
        branchFetchRegionWhere = ` WHERE is_active = 1`;
      }

      const b = boundaryDay;

      // Grouping expression based on type
      const groupExpr = (field) => {
        if (isDate) {
          return `DATE_FORMAT(${field}, '%Y-%m-%d')`;
        } else {
          return `DATE_FORMAT(
            CASE WHEN DAY(CAST(${field} AS DATE)) >= ${b}
              THEN DATE_ADD(CAST(${field} AS DATE), INTERVAL 1 MONTH)
              ELSE CAST(${field} AS DATE) END, '%Y-%m'
          )`;
        }
      };

      // Aggregates
      const leadsAgg = `
      SELECT
        b.id AS branch_id,
        ${groupExpr("l.created_date")} AS month,
        COUNT(l.id) AS total_leads,
        SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END) AS customer_count
      FROM branches b
      LEFT JOIN lead_master l ON l.branch_id = b.id ${
        start_date && end_date
          ? ` AND l.created_date >= ? AND l.created_date < ?`
          : ""
      }
      LEFT JOIN customers c ON c.lead_id = l.id
      WHERE 1 = 1 ${regionSuffix}
      GROUP BY b.id, month
      `;

      const followupsAgg = `
      SELECT
        b.id AS branch_id,
        ${groupExpr("lfh.next_follow_up_date")} AS month,
        COUNT(lfh.id) AS lead_followup_count,
        SUM(CASE WHEN lfh.is_updated = 1 THEN 1 ELSE 0 END) AS followup_handled,
        SUM(CASE WHEN lfh.is_updated = 0 THEN 1 ELSE 0 END) AS followup_unhandled
      FROM branches b
      LEFT JOIN lead_master l ON l.branch_id = b.id
      LEFT JOIN customers c ON c.lead_id = l.id
      LEFT JOIN lead_follow_up_history lfh ON lfh.lead_id = l.id ${
        start_date && end_date
          ? ` AND lfh.next_follow_up_date >= ? AND lfh.next_follow_up_date < ?`
          : ""
      }
      WHERE c.id IS NULL ${regionSuffix}
      GROUP BY b.id, month
      `;

      const joiningAgg = `
      SELECT
        b.id AS branch_id,
        ${groupExpr("c.created_date")} AS month,
        COUNT(DISTINCT c.id) AS joined_customers
      FROM branches b
      LEFT JOIN lead_master l ON l.branch_id = b.id
      LEFT JOIN customers c ON c.lead_id = l.id ${
        start_date && end_date
          ? ` AND c.created_date >= ? AND c.created_date < ?`
          : ""
      }
      WHERE 1 = 1 ${regionSuffix}
      GROUP BY b.id, month
      `;

      const saleAgg = `
      SELECT
        b.id AS branch_id,
        ${groupExpr("c.created_date")} AS month,
        IFNULL(SUM(pm.total_amount), 0) AS sale_volume
      FROM branches b
      LEFT JOIN customers c ON b.id = c.branch_id
        ${
          start_date && end_date
            ? ` AND c.created_date >= ? AND c.created_date < ?`
            : ""
        }
      LEFT JOIN lead_master l ON c.lead_id = l.id
      LEFT JOIN payment_master pm ON pm.lead_id = c.lead_id
      WHERE 1 = 1 ${regionSuffix}
      GROUP BY b.id, month
      `;

      const collectionAgg = `
      SELECT
        b.id AS branch_id,
        ${groupExpr("c.created_date")} AS month,
        (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection
      FROM branches b
      LEFT JOIN customers c ON b.id = c.branch_id
        ${
          start_date && end_date
            ? ` AND c.created_date >= ? AND c.created_date < ?`
            : ""
        }
      LEFT JOIN lead_master l ON c.lead_id = l.id
      LEFT JOIN payment_master pm ON pm.lead_id = c.lead_id
      LEFT JOIN payment_trans pt ON pt.payment_master_id = pm.id AND pt.payment_status <> 'Rejected'
      WHERE 1 = 1 ${regionSuffix}
      GROUP BY b.id, month
      `;

      const totalAgg = `
      SELECT
        b.id AS branch_id,
        ${groupExpr("pt.invoice_date")} AS month,
        (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS total_collection
      FROM branches b
      LEFT JOIN customers c ON b.id = c.branch_id
      LEFT JOIN lead_master l ON c.lead_id = l.id
      LEFT JOIN payment_master pm ON pm.lead_id = c.lead_id
      LEFT JOIN payment_trans pt ON pt.payment_master_id = pm.id AND pt.payment_status <> 'Rejected'
        ${
          start_date && end_date
            ? ` AND pt.invoice_date >= ? AND pt.invoice_date < ?`
            : ""
        }
      WHERE 1 = 1 ${regionSuffix}
      GROUP BY b.id, month
      `;

      const labelExpr = isDate
        ? `DATE_FORMAT(STR_TO_DATE(bm.month, '%Y-%m-%d'), '%d %b %Y')`
        : `DATE_FORMAT(STR_TO_DATE(CONCAT(bm.month, '-01'), '%Y-%m-%d'), '%b %Y')`;

      const finalQuery = `
      WITH leads AS (${leadsAgg}),
           followups AS (${followupsAgg}),
           joins AS (${joiningAgg}),
           sale AS (${saleAgg}),
           collections AS (${collectionAgg}),
           total AS (${totalAgg}),
      branch_months AS (
        SELECT branch_id, month FROM leads
        UNION
        SELECT branch_id, month FROM followups
        UNION
        SELECT branch_id, month FROM joins
        UNION
        SELECT branch_id, month FROM sale
        UNION
        SELECT branch_id, month FROM collections
        UNION
        SELECT branch_id, month FROM total
      )
      SELECT
        bm.branch_id,
        br.name AS branch_name,
        bm.month,
        ${labelExpr} AS label,
        IFNULL(l.total_leads, 0) AS total_leads,
        IFNULL(l.customer_count, 0) AS customer_count,
        ROUND((IFNULL(l.customer_count,0) / NULLIF(IFNULL(l.total_leads,0),0)) * 100, 2) AS lead_to_customer_percentage,
        IFNULL(f.lead_followup_count, 0) AS lead_followup_count,
        IFNULL(f.followup_handled, 0) AS followup_handled,
        IFNULL(f.followup_unhandled, 0) AS followup_unhandled,
        ROUND((IFNULL(f.followup_handled,0) / NULLIF(IFNULL(f.lead_followup_count,0),0)) * 100, 2) AS followup_handled_percentage,
        IFNULL(j.joined_customers, 0) AS joined_customers,
        IFNULL(s.sale_volume, 0) AS sale_volume,
        IFNULL(c.collection, 0) AS collection,
        IFNULL(t.total_collection, 0) AS total_collection
      FROM branch_months bm
      LEFT JOIN leads l ON l.branch_id = bm.branch_id AND l.month = bm.month
      LEFT JOIN followups f ON f.branch_id = bm.branch_id AND f.month = bm.month
      LEFT JOIN joins j ON j.branch_id = bm.branch_id AND j.month = bm.month
      LEFT JOIN sale s ON s.branch_id = bm.branch_id AND s.month = bm.month
      LEFT JOIN collections c ON c.branch_id = bm.branch_id AND c.month = bm.month
      LEFT JOIN total t ON t.branch_id = bm.branch_id AND t.month = bm.month
      LEFT JOIN branches br ON br.id = bm.branch_id
      ORDER BY br.name ASC, bm.month DESC;
      `;

      const leadsParams = [];
      const followupParams = [];
      const joiningParams = [];
      const saleParams = [];
      const collectionParams = [];
      const totalParams = [];

      if (start_date && end_date) {
        leadsParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
        followupParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
        joiningParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
        saleParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
        collectionParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
        totalParams.push(startDateTimeSQL, endExclusiveDateTimeSQL);
      }
      leadsParams.push(...regionParams);
      followupParams.push(...regionParams);
      joiningParams.push(...regionParams);
      saleParams.push(...regionParams);
      collectionParams.push(...regionParams);
      totalParams.push(...regionParams);

      const finalParams = [
        ...leadsParams,
        ...followupParams,
        ...joiningParams,
        ...saleParams,
        ...collectionParams,
        ...totalParams,
      ];

      const [rows] = await pool.query(finalQuery, finalParams);

      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const monthAbbrev = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];

      const getMappedMonthStart = (dateInput) => {
        const d = new Date(dateInput.getTime());
        const day = d.getDate();
        if (day >= boundaryDay) d.setMonth(d.getMonth() + 1);
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      };

      const getMonths = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];
        const startMapped = getMappedMonthStart(sDate);
        const endMapped = getMappedMonthStart(eDate);
        const months = [];
        const cur = new Date(startMapped.getTime());
        while (cur <= endMapped) {
          months.push({
            label: `${monthNames[cur.getMonth()]} ${cur.getFullYear()}`,
            abbrev: `${monthAbbrev[cur.getMonth()]} ${cur.getFullYear()}`,
            key: `${cur.getFullYear()}-${(cur.getMonth() + 1)
              .toString()
              .padStart(2, "0")}`,
          });
          cur.setMonth(cur.getMonth() + 1);
        }
        return months;
      };

      const getDates = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];
        const dates = [];
        const cur = new Date(sDate.getTime());
        while (cur <= eDate) {
          const dd = cur.getDate().toString().padStart(2, "0");
          const mmAbbrev = monthAbbrev[cur.getMonth()];
          const mmFull = monthNames[cur.getMonth()];
          const yy = cur.getFullYear();
          dates.push({
            label: `${dd} ${mmFull} ${yy}`,
            abbrev: `${dd} ${mmAbbrev} ${yy}`,
            key: `${yy}-${(cur.getMonth() + 1).toString().padStart(2, "0")}-${dd}`,
          });
          cur.setDate(cur.getDate() + 1);
        }
        return dates;
      };

      const timeItems = isDate
        ? getDates(start_date, end_date)
        : getMonths(start_date, end_date);

      const branchFetchQuery = `SELECT id AS branch_id, name AS branch_name FROM branches ${branchFetchRegionWhere}`;
      const branchFetchParams = [...regionParams];
      const [branchRows] = await pool.query(
        branchFetchQuery,
        branchFetchParams,
      );
      const branchIds = (branchRows || []).map((r) => r.branch_id);
      if (branchIds.length === 0) return [];

      const branchNameMap = (branchRows || []).reduce((acc, r) => {
        acc[r.branch_id] = r.branch_name;
        return acc;
      }, {});

      const rowMap = {};
      (rows || []).forEach((r) => {
        rowMap[`${r.branch_id}||${r.month}`] = {
          ...r,
          pending: toNum(r.sale_volume - r.collection),
        };
      });

      const result = [];
      for (const bid of branchIds) {
        for (const item of timeItems) {
          const data = rowMap[`${bid}||${item.key}`] || null;
          const entry = {
            branch_id: bid,
            branch_name: branchNameMap[bid] || "",
            label: item.label,
            total_leads: data ? toNum(data.total_leads) : 0,
            customer_count: data ? toNum(data.customer_count) : 0,
            lead_to_customer_percentage: data
              ? toNum(data.lead_to_customer_percentage)
              : 0,
            lead_followup_count: data ? toNum(data.lead_followup_count) : 0,
            followup_handled: data ? toNum(data.followup_handled) : 0,
            followup_unhandled: data ? toNum(data.followup_unhandled) : 0,
            followup_handled_percentage: data
              ? toNum(data.followup_handled_percentage)
              : 0,
            joined_customers: data ? toNum(data.joined_customers) : 0,
            sale_volume: data ? toNum(data.sale_volume) : 0,
            collection: data ? toNum(data.collection) : 0,
            total_collection: data ? toNum(data.total_collection) : 0,
            pending: data ? toNum(data.pending) : 0,
          };
          if (isDate) {
            entry.date = item.abbrev;
          } else {
            entry.month = item.abbrev;
          }
          result.push(entry);
        }
      }

      return result;
    } catch (error) {
      throw new Error(error && error.message ? error.message : String(error));
    }
  },

  reportHRDashBoard: async (
    user_ids,
    start_date,
    end_date,
    boundaryDay = 26,
  ) => {
    try {
      // --- helpers & normalize boundaryDay --------------------------------
      const toNum = (v) => {
        if (v === null || v === undefined) return 0;
        const n = Number(v);
        return Number.isNaN(n) ? 0 : n;
      };

      boundaryDay = Number(boundaryDay) || 26;
      if (boundaryDay < 1) boundaryDay = 1;
      if (boundaryDay > 31) boundaryDay = 31;

      const parseToDateOnly = (d) => {
        if (!d) return null;
        if (d instanceof Date && !isNaN(d)) {
          const dt = new Date(d.getTime());
          dt.setHours(0, 0, 0, 0);
          return dt;
        }
        const iso =
          typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            ? `${d}T00:00:00`
            : d;
        const dt = new Date(iso);
        if (isNaN(dt)) return null;
        dt.setHours(0, 0, 0, 0);
        return dt;
      };

      const formatDateTimeSQL = (dt) => {
        const z = (n) => n.toString().padStart(2, "0");
        return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(
          dt.getDate(),
        )} ${z(dt.getHours())}:${z(dt.getMinutes())}:${z(dt.getSeconds())}`;
      };

      // --- build half-open datetimes --------------------------------------
      const startDateOnly = parseToDateOnly(start_date);
      const endDateOnly = parseToDateOnly(end_date);
      if (!startDateOnly || !endDateOnly) {
        throw new Error(
          "Invalid start_date or end_date. Expect 'YYYY-MM-DD' or Date.",
        );
      }
      const startDateTimeSQL = formatDateTimeSQL(startDateOnly);
      const endExclusive = new Date(endDateOnly.getTime());
      endExclusive.setDate(endExclusive.getDate() + 1);
      const endExclusiveDateTimeSQL = formatDateTimeSQL(endExclusive);

      // --- SQL: counts grouped by mapped month (mapping uses c.created_date) ---
      const b = boundaryDay;
      let sql = `
      SELECT
        DATE_FORMAT(
          CASE WHEN DAY(CAST(c.created_date AS DATE)) >= ${b}
            THEN DATE_ADD(CAST(c.created_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(c.created_date AS DATE) END,
          '%M %Y'
        ) AS sale_month,
        DATE_FORMAT(
          CASE WHEN DAY(CAST(c.created_date AS DATE)) >= ${b}
            THEN DATE_ADD(CAST(c.created_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(c.created_date AS DATE) END,
          '%Y-%m'
        ) AS ym,
        SUM(CASE WHEN c.status = 'Awaiting Trainer' THEN 1 ELSE 0 END) AS awaiting_trainer,
        SUM(CASE WHEN c.status = 'Awaiting Trainer Verify' THEN 1 ELSE 0 END) AS awaiting_trainer_verify,
        SUM(CASE WHEN c.status = 'Trainer Rejected' THEN 1 ELSE 0 END) AS rejected_trainer,
        SUM(CASE WHEN c.status = 'Awaiting Class' THEN 1 ELSE 0 END) AS verified_trainer
      FROM customers c
      INNER JOIN lead_master l ON c.lead_id = l.id
      WHERE 1 = 1
        AND c.created_date >= ? AND c.created_date < ?
    `;

      const params = [startDateTimeSQL, endExclusiveDateTimeSQL];

      // optional user filter (preserve single or array)
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const ph = user_ids.map(() => "?").join(", ");
          sql += ` AND l.assigned_to IN (${ph})`;
          params.push(...user_ids);
        } else {
          sql += ` AND l.assigned_to = ?`;
          params.push(user_ids);
        }
      }

      sql += ` GROUP BY ym, sale_month ORDER BY ym ASC`;

      const [rows] = await pool.query(sql, params);

      // --- compute mapped months list for full range so months with zero appear --
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const monthAbbrev = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const getMappedMonthStart = (dateInput) => {
        const d = new Date(dateInput.getTime());
        const day = d.getDate();
        if (day >= boundaryDay) d.setMonth(d.getMonth() + 1);
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      };
      const formatLabel = (d) =>
        `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      const formatAbbrev = (d) =>
        `${monthAbbrev[d.getMonth()]} ${d.getFullYear()}`;
      const getMonths = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];
        const startMapped = getMappedMonthStart(sDate);
        const endMapped = getMappedMonthStart(eDate);
        const months = [];
        const cur = new Date(startMapped.getTime());
        while (cur <= endMapped) {
          months.push({
            label: formatLabel(cur),
            abbrev: formatAbbrev(cur),
            d: new Date(cur.getTime()),
          });
          cur.setMonth(cur.getMonth() + 1);
        }
        return months;
      };
      const months = getMonths(start_date, end_date);

      // build lookup map from query rows
      const rowMap = {};
      (rows || []).forEach((r) => {
        rowMap[r.ym] = {
          sale_month: r.sale_month,
          awaiting_trainer: toNum(r.awaiting_trainer),
          awaiting_trainer_verify: toNum(r.awaiting_trainer_verify),
          rejected_trainer: toNum(r.rejected_trainer),
          verified_trainer: toNum(r.verified_trainer),
        };
      });

      // build final month_wise array (ensure every mapped month present)
      const month_wise = months.map((mObj) => {
        // convert "Jan 2025" abbrev to 'YYYY-MM' key used by SQL rows (e.g. '2025-01')
        const [mName, yStr] = mObj.label.split(" ");
        const mi = monthNames.indexOf(mName) + 1;
        const mm = mi.toString().padStart(2, "0");
        const ymKey = `${yStr}-${mm}`;

        const data = rowMap[ymKey] || null;
        return {
          month: mObj.abbrev, // "Jan 2025"
          label: mObj.label, // "January 2025"
          awaiting_trainer: data ? data.awaiting_trainer : 0,
          awaiting_trainer_verify: data ? data.awaiting_trainer_verify : 0,
          rejected_trainer: data ? data.rejected_trainer : 0,
          verified_trainer: data ? data.verified_trainer : 0,
        };
      });

      return { month_wise };
    } catch (error) {
      throw new Error(error && error.message ? error.message : String(error));
    }
  },

  reportRADashBoard: async (
    user_ids,
    start_date,
    end_date,
    boundaryDay = 26,
  ) => {
    try {
      // --- helpers & normalize boundaryDay --------------------------------
      const toNum = (v) => {
        if (v === null || v === undefined) return 0;
        const n = Number(v);
        return Number.isNaN(n) ? 0 : n;
      };

      boundaryDay = Number(boundaryDay) || 26;
      if (boundaryDay < 1) boundaryDay = 1;
      if (boundaryDay > 31) boundaryDay = 31;

      const parseToDateOnly = (d) => {
        if (!d) return null;
        if (d instanceof Date && !isNaN(d)) {
          const dt = new Date(d.getTime());
          dt.setHours(0, 0, 0, 0);
          return dt;
        }
        const iso =
          typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            ? `${d}T00:00:00`
            : d;
        const dt = new Date(iso);
        if (isNaN(dt)) return null;
        dt.setHours(0, 0, 0, 0);
        return dt;
      };

      const formatDateTimeSQL = (dt) => {
        const z = (n) => n.toString().padStart(2, "0");
        return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(
          dt.getDate(),
        )} ${z(dt.getHours())}:${z(dt.getMinutes())}:${z(dt.getSeconds())}`;
      };

      // --- build half-open datetimes --------------------------------------
      const startDateOnly = parseToDateOnly(start_date);
      const endDateOnly = parseToDateOnly(end_date);
      if (!startDateOnly || !endDateOnly) {
        throw new Error(
          "Invalid start_date or end_date. Expect 'YYYY-MM-DD' or Date.",
        );
      }
      const startDateTimeSQL = formatDateTimeSQL(startDateOnly);
      const endExclusive = new Date(endDateOnly.getTime());
      endExclusive.setDate(endExclusive.getDate() + 1);
      const endExclusiveDateTimeSQL = formatDateTimeSQL(endExclusive);

      // --- SQL: aggregate by mapped month (use c.created_date for mapping/filter) ---
      const b = boundaryDay;
      let sql = `
      SELECT
        DATE_FORMAT(
          CASE WHEN DAY(CAST(c.created_date AS DATE)) >= ${b}
            THEN DATE_ADD(CAST(c.created_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(c.created_date AS DATE) END,
          '%M %Y'
        ) AS sale_month,
        DATE_FORMAT(
          CASE WHEN DAY(CAST(c.created_date AS DATE)) >= ${b}
            THEN DATE_ADD(CAST(c.created_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(c.created_date AS DATE) END,
          '%Y-%m'
        ) AS ym,
        SUM(CASE WHEN c.status = 'Awaiting Verify' THEN 1 ELSE 0 END) AS awaiting_verify,
        SUM(CASE WHEN c.status = 'Awaiting Class' THEN 1 ELSE 0 END) AS awaiting_class,
        SUM(CASE WHEN c.status = 'Class Scheduled' THEN 1 ELSE 0 END) AS class_scheduled,
        SUM(CASE WHEN c.status = 'Escalated' THEN 1 ELSE 0 END) AS escalated,
        SUM(CASE WHEN c.status = 'Class Going' THEN 1 ELSE 0 END) AS class_going,
        SUM(CASE WHEN c.google_review IS NOT NULL THEN 1 ELSE 0 END) AS google_review_count,
        SUM(CASE WHEN c.linkedin_review IS NOT NULL THEN 1 ELSE 0 END) AS linkedin_review_count,
        SUM(CASE WHEN c.status = 'Completed' THEN 1 ELSE 0 END) AS class_completed
      FROM customers c
      INNER JOIN lead_master l ON c.lead_id = l.id
      WHERE c.created_date >= ? AND c.created_date < ?
    `;

      const params = [startDateTimeSQL, endExclusiveDateTimeSQL];

      // optional user filter
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const ph = user_ids.map(() => "?").join(", ");
          sql += ` AND l.assigned_to IN (${ph})`;
          params.push(...user_ids);
        } else {
          sql += ` AND l.assigned_to = ?`;
          params.push(user_ids);
        }
      }

      sql += ` GROUP BY ym, sale_month ORDER BY ym ASC`;

      const [rows] = await pool.query(sql, params);

      // --- compute mapped months list for full range so months with zero appear --
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const monthAbbrev = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];
      const getMappedMonthStart = (dateInput) => {
        const d = new Date(dateInput.getTime());
        const day = d.getDate();
        if (day >= boundaryDay) d.setMonth(d.getMonth() + 1);
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      };
      const formatLabel = (d) =>
        `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      const formatAbbrev = (d) =>
        `${monthAbbrev[d.getMonth()]} ${d.getFullYear()}`;
      const getMonths = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];
        const startMapped = getMappedMonthStart(sDate);
        const endMapped = getMappedMonthStart(eDate);
        const months = [];
        const cur = new Date(startMapped.getTime());
        while (cur <= endMapped) {
          months.push({
            label: formatLabel(cur),
            abbrev: formatAbbrev(cur),
            d: new Date(cur.getTime()),
          });
          cur.setMonth(cur.getMonth() + 1);
        }
        return months;
      };
      const months = getMonths(start_date, end_date);

      // build lookup map from query rows keyed by 'YYYY-MM' (ym)
      const rowMap = {};
      (rows || []).forEach((r) => {
        rowMap[r.ym] = {
          sale_month: r.sale_month,
          awaiting_verify: toNum(r.awaiting_verify),
          awaiting_class: toNum(r.awaiting_class),
          class_scheduled: toNum(r.class_scheduled),
          escalated: toNum(r.escalated),
          class_going: toNum(r.class_going),
          google_review_count: toNum(r.google_review_count),
          linkedin_review_count: toNum(r.linkedin_review_count),
          class_completed: toNum(r.class_completed),
        };
      });

      // build final month_wise array (ensure every mapped month present)
      const month_wise = months.map((mObj) => {
        // convert "January 2025" -> "2025-01"
        const [mn, yy] = mObj.label.split(" ");
        const mi = monthNames.indexOf(mn) + 1;
        const mm = mi.toString().padStart(2, "0");
        const ymKey = `${yy}-${mm}`;

        const data = rowMap[ymKey] || null;
        return {
          month: mObj.abbrev, // "Jan 2025"
          label: mObj.label, // "January 2025"
          awaiting_verify: data ? data.awaiting_verify : 0,
          awaiting_class: data ? data.awaiting_class : 0,
          class_scheduled: data ? data.class_scheduled : 0,
          escalated: data ? data.escalated : 0,
          class_going: data ? data.class_going : 0,
          google_review_count: data ? data.google_review_count : 0,
          linkedin_review_count: data ? data.linkedin_review_count : 0,
          class_completed: data ? data.class_completed : 0,
        };
      });

      return { month_wise };
    } catch (error) {
      throw new Error(error && error.message ? error.message : String(error));
    }
  },

  monthWiseCollection: async (user_ids, start_date, end_date, branch_id) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection, DATE_FORMAT(c.created_date, '%M %Y') month_name, DATE_FORMAT(c.created_date, '%m-%Y') ym FROM payment_trans AS pt INNER JOIN payment_master AS pm ON pt.payment_master_id = pm.id INNER JOIN customers AS c ON c.lead_id = pm.lead_id INNER JOIN lead_master AS l ON l.id = c.lead_id WHERE pt.payment_status <> 'Rejected'`;

      if (start_date && end_date) {
        getQuery += ` AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(start_date, end_date);
      }

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND l.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
        } else {
          getQuery += ` AND l.assigned_to = ?`;
          queryParams.push(user_ids);
        }
      }

      if (branch_id) {
        getQuery += ` AND c.branch_id = ?`;
        queryParams.push(branch_id);
      }

      getQuery += ` GROUP BY month_name, ym ORDER BY ym ASC`;

      console.log("query", getQuery);

      const [result] = await pool.query(getQuery, queryParams);
      const formattedResult = result.map((item) => {
        return {
          month_name: item.month_name,
          collection: item.collection,
        };
      });

      return formattedResult;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  reportUserWiseQuality: async (
    user_ids,
    start_date,
    end_date,
    boundaryDay = 26,
  ) => {
    try {
      // --- validate/normalize boundaryDay -------------------------------
      boundaryDay = Number(boundaryDay) || 26;
      if (boundaryDay < 1) boundaryDay = 1;
      if (boundaryDay > 31) boundaryDay = 31;

      // --- helpers -------------------------------------------------------
      const toNum = (v) => {
        if (v === null || v === undefined) return 0;
        const n = Number(v);
        return Number.isNaN(n) ? 0 : n;
      };

      const parseToDateOnly = (d) => {
        if (!d) return null;
        if (d instanceof Date && !isNaN(d)) {
          const dt = new Date(d.getTime());
          dt.setHours(0, 0, 0, 0);
          return dt;
        }
        // Accept 'YYYY-MM-DD' or other ISO-ish strings
        const iso =
          typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            ? `${d}T00:00:00`
            : d;
        const dt = new Date(iso);
        if (isNaN(dt)) return null;
        dt.setHours(0, 0, 0, 0);
        return dt;
      };

      const formatDateTimeSQL = (dt) => {
        const z = (n) => n.toString().padStart(2, "0");
        return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(
          dt.getDate(),
        )} ${z(dt.getHours())}:${z(dt.getMinutes())}:${z(dt.getSeconds())}`;
      };

      // --- build half-open datetimes ------------------------------------
      const startDateOnly = parseToDateOnly(start_date);
      const endDateOnly = parseToDateOnly(end_date);
      if (!startDateOnly || !endDateOnly) {
        throw new Error(
          "Invalid start_date or end_date. Expect 'YYYY-MM-DD' or Date.",
        );
      }
      const startDateTimeSQL = formatDateTimeSQL(startDateOnly);
      const endExclusive = new Date(endDateOnly.getTime());
      endExclusive.setDate(endExclusive.getDate() + 1);
      const endExclusiveDateTimeSQL = formatDateTimeSQL(endExclusive);

      // --- month mapping helpers ----------------------------------------
      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const monthAbbrev = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];

      const getMappedMonthStart = (dateInput) => {
        // This maps an actual date to the "month label" start date according to boundaryDay.
        // Example: boundaryDay=26 -> days 26..end belong to next month label.
        const d = new Date(dateInput.getTime());
        const day = d.getDate();
        // If day >= boundaryDay, the record belongs to the NEXT month label
        if (day >= boundaryDay) {
          d.setMonth(d.getMonth() + 1);
        }
        // Start of that month label (1st of month)
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      };

      const formatLabel = (d) =>
        `${monthNames[d.getMonth()]} ${d.getFullYear()}`; // "January 2025"
      const formatAbbrev = (d) =>
        `${monthAbbrev[d.getMonth()]} ${d.getFullYear()}`; // "Jan 2025"
      const monthKeyFromDate = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        return `${y}-${m}`; // "2025-01"
      };

      const getMonths = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];
        const startMapped = getMappedMonthStart(sDate);
        const endMapped = getMappedMonthStart(eDate);
        const months = [];
        const cur = new Date(startMapped.getTime());
        while (cur <= endMapped) {
          months.push({
            label: formatLabel(cur),
            abbrev: formatAbbrev(cur),
            key: monthKeyFromDate(cur),
            d: new Date(cur.getTime()),
          });
          cur.setMonth(cur.getMonth() + 1);
        }
        return months;
      };

      const months = getMonths(start_date, end_date); // array of mapped months
      if (months.length === 0) return [];

      // --- build user list: either provided or all Quality users -----------
      let userList = [];
      if (user_ids) {
        if (Array.isArray(user_ids)) userList = Array.from(new Set(user_ids));
        else userList = [user_ids];
      } else {
        // fetch all quality users
        const [urows] = await pool.query(
          `SELECT user_id FROM users WHERE roles LIKE '%Quality%'`,
        );
        userList = (urows || []).map((r) => r.user_id);
      }

      if (userList.length === 0) return []; // nothing to do

      // --- prepare user placeholder and params for queries --------------
      const userPlaceholders = userList.map(() => "?").join(", ");
      const userParams = [...userList];

      // --- Aggregates: productivity (updated_date) and followups (cna_date) ---
      // NOTE: aliases here must match what we read later (productivity_count, cna_moved, ...)
      const productivityAgg = `
      SELECT u.user_id,
        DATE_FORMAT(
          CASE
            WHEN DAY(CAST(qm.updated_date AS DATE)) >= ${boundaryDay}
              THEN DATE_ADD(CAST(qm.updated_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(qm.updated_date AS DATE)
          END, '%Y-%m'
        ) AS month,
        IFNULL(COUNT(qm.id), 0) AS productivity_count,
        IFNULL(SUM(CASE WHEN qm.status = 3 THEN 1 ELSE 0 END), 0) AS cna_moved,
        IFNULL(SUM(CASE WHEN qm.status <> 3 AND qm.cna_date IS NOT NULL THEN 1 ELSE 0 END), 0) AS cna_reached,
        IFNULL(SUM(CASE WHEN qm.status <> 3 AND qm.cna_date IS NULL THEN 1 ELSE 0 END), 0) AS direct_reached
      FROM users AS u
      LEFT JOIN quality_master AS qm
        ON u.user_id = qm.updated_by
        AND qm.is_updated = 1
        AND qm.updated_date >= ?
        AND qm.updated_date < ?
      WHERE u.roles LIKE '%Quality%'
        AND u.user_id IN (${userPlaceholders})
      GROUP BY u.user_id, month;
    `;

      const followupsAgg = `
      SELECT u.user_id,
        DATE_FORMAT(
          CASE
            WHEN DAY(CAST(qm.cna_date AS DATE)) >= ${boundaryDay}
              THEN DATE_ADD(CAST(qm.cna_date AS DATE), INTERVAL 1 MONTH)
            ELSE CAST(qm.cna_date AS DATE)
          END, '%Y-%m'
        ) AS month,
        IFNULL(COUNT(qm.id), 0) AS total_followups,
        IFNULL(SUM(CASE WHEN qm.is_updated = 1 THEN 1 ELSE 0 END), 0) AS followup_handled,
        IFNULL(SUM(CASE WHEN qm.is_updated = 0 THEN 1 ELSE 0 END), 0) AS followup_unhandled
      FROM users AS u
      LEFT JOIN quality_master AS qm
        ON u.user_id = qm.updated_by
        AND qm.cna_date >= ?
        AND qm.cna_date < ?
      WHERE u.roles LIKE '%Quality%'
        AND u.user_id IN (${userPlaceholders})
      GROUP BY u.user_id, month;
    `;

      // --- execute aggregates (params: date range then user list for each) ---
      const productivityParams = [
        startDateTimeSQL,
        endExclusiveDateTimeSQL,
        ...userParams,
      ];
      const followupParams = [
        startDateTimeSQL,
        endExclusiveDateTimeSQL,
        ...userParams,
      ];

      const [productivityRows] = await pool.query(
        productivityAgg,
        productivityParams,
      );
      const [followRows] = await pool.query(followupsAgg, followupParams);

      // --- build maps keyed by 'userId||YYYY-MM' ---------------------------
      const productivityMap = (productivityRows || []).reduce((acc, r) => {
        const key = `${r.user_id}||${r.month}`;
        acc[key] = {
          productivity_count: toNum(r.productivity_count),
          cna_moved: toNum(r.cna_moved),
          cna_reached: toNum(r.cna_reached),
          direct_reached: toNum(r.direct_reached),
        };
        return acc;
      }, {});

      const followMap = (followRows || []).reduce((acc, r) => {
        const key = `${r.user_id}||${r.month}`;
        acc[key] = {
          total_followups: toNum(r.total_followups),
          followup_handled: toNum(r.followup_handled),
          followup_unhandled: toNum(r.followup_unhandled),
        };
        return acc;
      }, {});

      // --- fetch user names (batch) -------------------------------------
      const [userRows] = await pool.query(
        `SELECT user_id, user_name FROM users WHERE user_id IN (${userPlaceholders})`,
        userParams,
      );
      const userNameMap = (userRows || []).reduce((acc, r) => {
        acc[r.user_id] = r.user_name;
        return acc;
      }, {});

      // --- construct final per-user result: every user × every mapped month ---
      const final = [];
      for (const uid of userList) {
        const uname = userNameMap[uid] || "";
        for (const m of months) {
          const monthKey = m.key; // "YYYY-MM"
          const productivityData = productivityMap[`${uid}||${monthKey}`] || {
            productivity_count: 0,
            cna_moved: 0,
            cna_reached: 0,
            direct_reached: 0,
          };
          const followData = followMap[`${uid}||${monthKey}`] || {
            total_followups: 0,
            followup_handled: 0,
            followup_unhandled: 0,
          };

          final.push({
            user_id: uid,
            user_name: uname,
            month: m.abbrev, // "Jan 2025"
            label: m.label, // "January 2025"
            productivity_count: productivityData.productivity_count,
            cna_moved: productivityData.cna_moved,
            cna_reached: productivityData.cna_reached,
            direct_reached: productivityData.direct_reached,
            total_followups: followData.total_followups,
            followup_handled: followData.followup_handled,
            followup_unhandled: followData.followup_unhandled,
          });
        }
      }

      return final;
    } catch (error) {
      throw new Error(error && error.message ? error.message : String(error));
    }
  },

  reportPostSale: async (
    user_ids,
    start_date,
    end_date,
    boundaryDay = 26,
    type = "month",
  ) => {
    try {
      // --- helpers & normalize boundaryDay --------------------------------
      const toNum = (v) => {
        if (v === null || v === undefined) return 0;
        const n = Number(v);
        return Number.isNaN(n) ? 0 : n;
      };

      boundaryDay = Number(boundaryDay) || 26;
      if (boundaryDay < 1) boundaryDay = 1;
      if (boundaryDay > 31) boundaryDay = 31;

      const isDate = type === "date";

      const parseToDateOnly = (d) => {
        if (!d) return null;
        if (d instanceof Date && !isNaN(d)) {
          const dt = new Date(d.getTime());
          dt.setHours(0, 0, 0, 0);
          return dt;
        }
        const iso =
          typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)
            ? `${d}T00:00:00`
            : d;
        const dt = new Date(iso);
        if (isNaN(dt)) return null;
        dt.setHours(0, 0, 0, 0);
        return dt;
      };

      const formatDateTimeSQL = (dt) => {
        const z = (n) => n.toString().padStart(2, "0");
        return `${dt.getFullYear()}-${z(dt.getMonth() + 1)}-${z(
          dt.getDate(),
        )} ${z(dt.getHours())}:${z(dt.getMinutes())}:${z(dt.getSeconds())}`;
      };

      // --- build half-open datetimes --------------------------------------
      const startDateOnly = parseToDateOnly(start_date);
      const endDateOnly = parseToDateOnly(end_date);
      if (!startDateOnly || !endDateOnly) {
        throw new Error(
          "Invalid start_date or end_date. Expect 'YYYY-MM-DD' or Date.",
        );
      }
      const startDateTimeSQL = formatDateTimeSQL(startDateOnly);
      const endExclusive = new Date(endDateOnly.getTime());
      endExclusive.setDate(endExclusive.getDate() + 1);
      const endExclusiveDateTimeSQL = formatDateTimeSQL(endExclusive);

      // --- SQL aggregate ---
      const b = boundaryDay;

      const getGroupExpr = (field) => {
        if (isDate) {
          return `DATE_FORMAT(${field}, '%Y-%m-%d')`;
        } else {
          return `DATE_FORMAT(
            CASE WHEN DAY(CAST(${field} AS DATE)) >= ${b}
              THEN DATE_ADD(CAST(${field} AS DATE), INTERVAL 1 MONTH)
              ELSE CAST(${field} AS DATE) END, '%Y-%m'
          )`;
        }
      };

      const getLabelExpr = (field) => {
        if (isDate) {
          return `DATE_FORMAT(${field}, '%d %M %Y')`;
        } else {
          return `DATE_FORMAT(
            CASE WHEN DAY(CAST(${field} AS DATE)) >= ${b}
              THEN DATE_ADD(CAST(${field} AS DATE), INTERVAL 1 MONTH)
              ELSE CAST(${field} AS DATE) END, '%M %Y'
          )`;
        }
      };

      let sql = `SELECT
        ${getLabelExpr("c.created_date")} AS sale_month,
        ${getGroupExpr("c.created_date")} AS ym,
        SUM(CASE WHEN c.status = 'Awaiting Trainer' THEN 1 ELSE 0 END) AS awaiting_trainer,
        SUM(CASE WHEN c.status = 'Awaiting Trainer Verify' THEN 1 ELSE 0 END) AS awaiting_trainer_verify,
        SUM(CASE WHEN c.status = 'Trainer Rejected' THEN 1 ELSE 0 END) AS rejected_trainer,
        SUM(CASE WHEN c.status = 'Awaiting Class' THEN 1 ELSE 0 END) AS verified_trainer,
        SUM(CASE WHEN c.status = 'Awaiting Verify' THEN 1 ELSE 0 END) AS awaiting_verify,
        SUM(CASE WHEN c.status = 'Awaiting Class' THEN 1 ELSE 0 END) AS awaiting_class,
        SUM(CASE WHEN c.status = 'Class Scheduled' THEN 1 ELSE 0 END) AS class_scheduled,
        SUM(CASE WHEN c.status = 'Escalated' THEN 1 ELSE 0 END) AS escalated,
        SUM(CASE WHEN c.status = 'Class Going' THEN 1 ELSE 0 END) AS class_going,
        SUM(CASE WHEN c.google_review IS NOT NULL THEN 1 ELSE 0 END) AS google_review_count,
        SUM(CASE WHEN c.linkedin_review IS NOT NULL THEN 1 ELSE 0 END) AS linkedin_review_count,
        SUM(CASE WHEN c.status = 'Completed' THEN 1 ELSE 0 END) AS class_completed,
        SUM(CASE WHEN c.status = 'Videos Given' THEN 1 ELSE 0 END) AS videos_given,
        SUM(CASE WHEN c.is_certificate_generated = 1 THEN 1 ELSE 0 END) AS certificate_generated
      FROM customers c
      INNER JOIN lead_master l ON c.lead_id = l.id
      LEFT JOIN customer_status_history AS csh
        ON csh.id = c.latest_status_history_id
      WHERE 1 = 1
        AND CAST(COALESCE(csh.updated_at, c.created_date) AS DATE) BETWEEN ? AND ?`;

      const params = [startDateTimeSQL, endExclusiveDateTimeSQL];

      // optional user filter
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const ph = user_ids.map(() => "?").join(", ");
          sql += ` AND l.assigned_to IN (${ph})`;
          params.push(...user_ids);
        } else {
          sql += ` AND l.assigned_to = ?`;
          params.push(user_ids);
        }
      }

      sql += ` GROUP BY ym, sale_month ORDER BY ym ASC`;

      const [rows] = await pool.query(sql, params);

      const monthNames = [
        "January",
        "February",
        "March",
        "April",
        "May",
        "June",
        "July",
        "August",
        "September",
        "October",
        "November",
        "December",
      ];
      const monthAbbrev = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ];

      const getMappedMonthStart = (dateInput) => {
        const d = new Date(dateInput.getTime());
        const day = d.getDate();
        if (day >= boundaryDay) d.setMonth(d.getMonth() + 1);
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
      };

      const getMonths = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];
        const startMapped = getMappedMonthStart(sDate);
        const endMapped = getMappedMonthStart(eDate);
        const months = [];
        const cur = new Date(startMapped.getTime());
        while (cur <= endMapped) {
          months.push({
            label: `${monthNames[cur.getMonth()]} ${cur.getFullYear()}`,
            abbrev: `${monthAbbrev[cur.getMonth()]} ${cur.getFullYear()}`,
            key: `${cur.getFullYear()}-${(cur.getMonth() + 1)
              .toString()
              .padStart(2, "0")}`,
          });
          cur.setMonth(cur.getMonth() + 1);
        }
        return months;
      };

      const getDates = (startDateStr, endDateStr) => {
        const sDate = parseToDateOnly(startDateStr);
        const eDate = parseToDateOnly(endDateStr);
        if (!sDate || !eDate) return [];
        const dates = [];
        const cur = new Date(sDate.getTime());
        while (cur <= eDate) {
          const dd = cur.getDate().toString().padStart(2, "0");
          const mmAbbrev = monthAbbrev[cur.getMonth()];
          const mmFull = monthNames[cur.getMonth()];
          const yy = cur.getFullYear();
          dates.push({
            label: `${dd} ${mmFull} ${yy}`,
            abbrev: `${dd} ${mmAbbrev} ${yy}`,
            key: `${yy}-${(cur.getMonth() + 1).toString().padStart(2, "0")}-${dd}`,
          });
          cur.setDate(cur.getDate() + 1);
        }
        return dates;
      };

      const timeItems = isDate
        ? getDates(start_date, end_date)
        : getMonths(start_date, end_date);

      // build lookup map from query rows keyed by 'YYYY-MM' or 'YYYY-MM-DD'
      const rowMap = {};
      (rows || []).forEach((r) => {
        rowMap[r.ym] = {
          ...r,
          awaiting_trainer: toNum(r.awaiting_trainer),
          awaiting_trainer_verify: toNum(r.awaiting_trainer_verify),
          rejected_trainer: toNum(r.rejected_trainer),
          verified_trainer: toNum(r.verified_trainer),
          awaiting_verify: toNum(r.awaiting_verify),
          awaiting_class: toNum(r.awaiting_class),
          class_scheduled: toNum(r.class_scheduled),
          escalated: toNum(r.escalated),
          class_going: toNum(r.class_going),
          google_review_count: toNum(r.google_review_count),
          linkedin_review_count: toNum(r.linkedin_review_count),
          class_completed: toNum(r.class_completed),
          videos_given: toNum(r.videos_given),
          certificate_generated: toNum(r.certificate_generated),
        };
      });

      const items = timeItems.map((item) => {
        const data = rowMap[item.key] || null;
        const entry = {
          label: item.label,
          awaiting_trainer: data ? data.awaiting_trainer : 0,
          awaiting_trainer_verify: data ? data.awaiting_trainer_verify : 0,
          rejected_trainer: data ? data.rejected_trainer : 0,
          verified_trainer: data ? data.verified_trainer : 0,
          awaiting_verify: data ? data.awaiting_verify : 0,
          awaiting_class: data ? data.awaiting_class : 0,
          class_scheduled: data ? data.class_scheduled : 0,
          escalated: data ? data.escalated : 0,
          class_going: data ? data.class_going : 0,
          google_review_count: data ? data.google_review_count : 0,
          linkedin_review_count: data ? data.linkedin_review_count : 0,
          class_completed: data ? data.class_completed : 0,
          videos_given: data ? data.videos_given : 0,
          certificate_generated: data ? data.certificate_generated : 0,
        };
        if (isDate) {
          entry.date = item.abbrev;
        } else {
          entry.month = item.abbrev;
        }
        return entry;
      });

      return isDate ? { date_wise: items } : { month_wise: items };
    } catch (error) {
      throw new Error(error && error.message ? error.message : String(error));
    }
  },

  getTopPerformingReport: async (
    user_ids,
    region_id,
    branch_id,
    start_date,
    end_date,
  ) => {
    try {
      const queryParams = [];
      const totalParams = [];

      let getQuery = `
      WITH RECURSIVE date_range AS (
        SELECT DATE(?) AS dt
        UNION ALL
        SELECT DATE_ADD(dt, INTERVAL 1 DAY)
        FROM date_range
        WHERE dt < DATE(?)
      ),
      sources AS (
        SELECT 
          lsc.category_id AS lead_type_id,
          lsc.id AS lead_sub_source,
          CONCAT(lsc.sub_category, ' (', lt.name, ')') AS name
        FROM lead_sub_category lsc
        INNER JOIN lead_type lt ON lsc.category_id = lt.id
        WHERE lsc.is_active = 1
        UNION ALL
        SELECT 
          lt.id AS lead_type_id,
          NULL AS lead_sub_source,
          lt.name AS name
        FROM lead_type lt
        WHERE lt.is_active = 1
          AND lt.id NOT IN (SELECT category_id FROM lead_sub_category WHERE is_active = 1)
      ),
      payment_trans_agg AS (
        SELECT
          pm.lead_id,
          (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS total_collection
        FROM payment_master pm
        INNER JOIN payment_trans pt
          ON pm.id = pt.payment_master_id
        WHERE pt.payment_status <> 'Rejected'
        GROUP BY pm.lead_id
      ),
      total_collection AS (
        SELECT
          s.name,
          CAST(pt.invoice_date AS DATE) AS invoice_date,
          (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection
        FROM sources s
        LEFT JOIN lead_master lm 
          ON lm.lead_type_id = s.lead_type_id
         AND IFNULL(lm.lead_sub_source, 0) = IFNULL(s.lead_sub_source, 0)
        LEFT JOIN payment_master pm ON lm.id = pm.lead_id
        LEFT JOIN payment_trans pt ON pm.id = pt.payment_master_id
        WHERE pt.payment_status <> 'Rejected'
        GROUP BY s.name, CAST(pt.invoice_date AS DATE)
      ),
      base_data AS (
        SELECT
          s.name,
          dr.dt AS date,
          COUNT(l.id) AS lead_count,
          SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END) AS converted_to_customer,
          SUM(IFNULL(pm.total_amount, 0)) AS sale_volume,
          SUM(IFNULL(pta.total_collection, 0)) AS collection,
          (SUM(IFNULL(pm.total_amount, 0)) - SUM(IFNULL(pta.total_collection, 0))) AS pending
        FROM date_range dr
        CROSS JOIN sources s
        LEFT JOIN lead_master l
          ON CAST(l.created_date AS DATE) = dr.dt
         AND l.lead_type_id = s.lead_type_id
         AND IFNULL(l.lead_sub_source, 0) = IFNULL(s.lead_sub_source, 0)
    `;

      queryParams.push(start_date, end_date);

      if (region_id) {
        getQuery += ` AND l.region_id = ? `;
        queryParams.push(region_id);
      }

      if (branch_id) {
        getQuery += ` AND l.branch_id = ? `;
        queryParams.push(branch_id);
      }

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(",");
          getQuery += ` AND l.assigned_to IN (${placeholders}) `;
          queryParams.push(...user_ids);
        } else {
          getQuery += ` AND l.assigned_to = ? `;
          queryParams.push(user_ids);
        }
      }

      getQuery += `
        LEFT JOIN customers c ON c.lead_id = l.id
        LEFT JOIN payment_master pm ON pm.lead_id = l.id
        LEFT JOIN payment_trans_agg pta ON pta.lead_id = l.id
        GROUP BY s.name, dr.dt
      )
      SELECT
        b.name,
        b.date,
        b.lead_count,
        b.converted_to_customer,
        b.sale_volume,
        b.collection,
        b.pending,
        IFNULL(tc.collection, 0) AS total_collection
      FROM base_data b
      LEFT JOIN total_collection tc
        ON tc.name = b.name
       AND tc.invoice_date = b.date
      ORDER BY b.name, b.date
    `;

      let totalQuery = `
      WITH sources AS (
        SELECT 
          lsc.category_id AS lead_type_id,
          lsc.id AS lead_sub_source,
          CONCAT(lsc.sub_category, ' (', lt.name, ')') AS name
        FROM lead_sub_category lsc
        INNER JOIN lead_type lt ON lsc.category_id = lt.id
        WHERE lsc.is_active = 1
        UNION ALL
        SELECT 
          lt.id AS lead_type_id,
          NULL AS lead_sub_source,
          lt.name AS name
        FROM lead_type lt
        WHERE lt.is_active = 1
          AND lt.id NOT IN (SELECT category_id FROM lead_sub_category WHERE is_active = 1)
      ),
      payment_trans_agg AS (
        SELECT
          pm.lead_id,
          (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS total_collection
        FROM payment_master pm
        INNER JOIN payment_trans pt
          ON pm.id = pt.payment_master_id
        WHERE pt.payment_status <> 'Rejected'
        GROUP BY pm.lead_id
      ),
      total_collection AS (
        SELECT
          s.name,
          (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection
        FROM sources s
        LEFT JOIN lead_master lm 
          ON lm.lead_type_id = s.lead_type_id
         AND IFNULL(lm.lead_sub_source, 0) = IFNULL(s.lead_sub_source, 0)
        LEFT JOIN payment_master pm ON lm.id = pm.lead_id
        LEFT JOIN payment_trans pt ON pm.id = pt.payment_master_id
        WHERE pt.payment_status <> 'Rejected'
          AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?
        GROUP BY s.name
      )
      SELECT
        s.name,
        COUNT(l.id) AS lead_count,
        SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END) AS converted_to_customer,
        SUM(IFNULL(pm.total_amount, 0)) AS sale_volume,
        SUM(IFNULL(pta.total_collection, 0)) AS collection,
        (SUM(IFNULL(pm.total_amount, 0)) - SUM(IFNULL(pta.total_collection, 0))) AS pending,
        MAX(IFNULL(tc.collection, 0)) AS total_collection
      FROM sources s
      LEFT JOIN lead_master l
        ON l.lead_type_id = s.lead_type_id
       AND IFNULL(l.lead_sub_source, 0) = IFNULL(s.lead_sub_source, 0)
       AND CAST(l.created_date AS DATE) BETWEEN ? AND ?
    `;

      totalParams.push(start_date, end_date, start_date, end_date);

      if (region_id) {
        totalQuery += ` AND l.region_id = ? `;
        totalParams.push(region_id);
      }

      if (branch_id) {
        totalQuery += ` AND l.branch_id = ? `;
        totalParams.push(branch_id);
      }

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(",");
          totalQuery += ` AND l.assigned_to IN (${placeholders}) `;
          totalParams.push(...user_ids);
        } else {
          totalQuery += ` AND l.assigned_to = ? `;
          totalParams.push(user_ids);
        }
      }

      totalQuery += `
      LEFT JOIN customers c ON c.lead_id = l.id
      LEFT JOIN payment_master pm ON pm.lead_id = l.id
      LEFT JOIN payment_trans_agg pta ON pta.lead_id = l.id
      LEFT JOIN total_collection tc ON tc.name = s.name
      GROUP BY s.name
      ORDER BY s.name
    `;

      const [data] = await pool.query(getQuery, queryParams);
      const [total_result] = await pool.query(totalQuery, totalParams);

      let total_lead_count = {
        lead_count: 0,
        converted_to_customer: 0,
        sale_volume: 0,
        collection: 0,
        pending: 0,
        total_collection: 0,
      };

      total_result.forEach((r) => {
        total_lead_count.lead_count += Number(r.lead_count);
        total_lead_count.converted_to_customer += Number(
          r.converted_to_customer,
        );
        total_lead_count.sale_volume += Number(r.sale_volume);
        total_lead_count.collection += Number(r.collection);
        total_lead_count.pending += Number(r.pending);
        total_lead_count.total_collection += Number(r.total_collection);
      });

      return {
        data,
        total_result,
        total_lead_count,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getRegionWiseFinance: async (start_date, end_date, type) => {
    try {
      let finalResult;
      let getRegionQuery = `WITH RECURSIVE date_range AS (
                          SELECT DATE(?) AS dt
                          UNION ALL
                          SELECT DATE_ADD(dt, INTERVAL 1 DAY) FROM date_range WHERE dt < DATE(?)
                      ),
                      date_wise_collection AS (
                          SELECT
                              r.name AS region_name,
                              DATE(pt.invoice_date) AS invoice_date,
                              (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection
                          FROM region r
                          LEFT JOIN customers c ON c.region_id = r.id
                          LEFT JOIN payment_master pm ON pm.lead_id = c.lead_id
                          LEFT JOIN payment_trans pt
                              ON pt.payment_master_id = pm.id
                            AND pt.payment_status <> 'Rejected'
                          GROUP BY r.name, DATE(pt.invoice_date)
                      )
                      SELECT
                          dr.dt AS date,
                          IFNULL(SUM(CASE WHEN dwc.region_name = 'Bangalore' THEN dwc.collection END), 0) AS bangalore,
                          IFNULL(SUM(CASE WHEN dwc.region_name = 'Chennai' THEN dwc.collection END), 0) AS chennai,
                          IFNULL(SUM(CASE WHEN dwc.region_name = 'Hub' THEN dwc.collection END), 0) AS hub,
                          IFNULL(SUM(dwc.collection), 0) AS total
                      FROM date_range dr
                      LEFT JOIN date_wise_collection dwc
                          ON dwc.invoice_date = dr.dt
                      GROUP BY dr.dt
                      ORDER BY dr.dt;`;

      let getBranchQuery = `WITH RECURSIVE date_range AS (
                                SELECT DATE(?) AS dt
                                UNION ALL
                                SELECT DATE_ADD(dt, INTERVAL 1 DAY) FROM date_range WHERE dt < DATE(?)
                            ),
                            date_wise_collection AS (
                                SELECT
                                    b.name AS branch_name,
                                    DATE(pt.invoice_date) AS invoice_date,
                                    (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection
                                FROM branches b
                                LEFT JOIN customers c ON c.branch_id = b.id
                                LEFT JOIN payment_master pm ON pm.lead_id = c.lead_id
                                LEFT JOIN payment_trans pt
                                    ON pt.payment_master_id = pm.id
                                  AND pt.payment_status <> 'Rejected'
                                GROUP BY b.name, DATE(pt.invoice_date)
                            )
                            SELECT
                                dr.dt AS date,
                                IFNULL(SUM(CASE WHEN dwc.branch_name = 'Anna Nagar' THEN dwc.collection END), 0) AS anna_nagar,
                                IFNULL(SUM(CASE WHEN dwc.branch_name = 'OMR' THEN dwc.collection END), 0) AS omr,
                                IFNULL(SUM(CASE WHEN dwc.branch_name = 'Porur' THEN dwc.collection END), 0) AS porur,
                                IFNULL(SUM(CASE WHEN dwc.branch_name = 'Velachery' THEN dwc.collection END), 0) AS velachery,
                                IFNULL(SUM(CASE WHEN dwc.branch_name = 'BTM Layout' THEN dwc.collection END), 0) AS btm_layout,
                                IFNULL(SUM(CASE WHEN dwc.branch_name = 'Electronic city' THEN dwc.collection END), 0) AS e_city,
                                IFNULL(SUM(CASE WHEN dwc.branch_name = 'Marathahalli' THEN dwc.collection END), 0) AS marathahalli,
                                IFNULL(SUM(CASE WHEN dwc.branch_name = 'Rajaji Nagar' THEN dwc.collection END), 0) AS rajaji_nagar,
                                IFNULL(SUM(dwc.collection), 0) AS total
                            FROM date_range dr
                            LEFT JOIN date_wise_collection dwc
                                ON dwc.invoice_date = dr.dt
                                AND dwc.branch_name <> 'Online'
                            GROUP BY dr.dt
                            ORDER BY dr.dt;`;

      let getPaymodeQuery = `WITH RECURSIVE date_range AS (
                                SELECT DATE(?) AS dt
                                UNION ALL
                                SELECT DATE_ADD(dt, INTERVAL 1 DAY) FROM date_range WHERE dt < DATE(?)
                            ),
                            date_wise_collection AS (
                                SELECT
                                    p.name AS paymode_name,
                                    DATE(pt.invoice_date) AS invoice_date,
                                    (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0)) AS collection
                                FROM payment_mode p
                                LEFT JOIN payment_trans pt
                                    ON pt.paymode_id = p.id
                                  AND pt.payment_status <> 'Rejected'
                                GROUP BY p.name, DATE(pt.invoice_date)
                            )
                            SELECT
                                dr.dt AS date,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'CASH' THEN dwc.collection END), 0) AS cash,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'SBI POS' THEN dwc.collection END), 0) AS sbi_pos,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'SBI BANK' THEN dwc.collection END), 0) AS sbi_bank,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'UPI' THEN dwc.collection END), 0) AS upi,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'RAZORPAY' THEN dwc.collection END), 0) AS razorpay,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'RAZORPAY-UPI' THEN dwc.collection END), 0) AS razorpay_upi,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'AXIS BANK' THEN dwc.collection END), 0) AS axis_bank,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'HDFC BANK' THEN dwc.collection END), 0) AS hdfc_bank,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'TDS' THEN dwc.collection END), 0) AS tds,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'RAZORPAY POS' THEN dwc.collection END), 0) AS razorpay_pos,
                                IFNULL(SUM(CASE WHEN dwc.paymode_name = 'KOTAK' THEN dwc.collection END), 0) AS kotak,
                                IFNULL(SUM(dwc.collection), 0) AS total
                            FROM date_range dr
                            LEFT JOIN date_wise_collection dwc
                                ON dwc.invoice_date = dr.dt
                            GROUP BY dr.dt
                            ORDER BY dr.dt;`;

      if (type === "Region") {
        const [result] = await pool.query(getRegionQuery, [
          start_date,
          end_date,
        ]);

        let over_all_total = 0;
        let bangalore_total = 0;
        let chennai_total = 0;
        let hub_total = 0;

        result.map((item) => {
          ((bangalore_total += Number(item.bangalore)),
            (chennai_total += Number(item.chennai)),
            (hub_total += Number(item.hub)),
            (over_all_total += Number(item.total)));
        });

        finalResult = {
          day_wise: result,
          over_all: {
            bangalore_total,
            chennai_total,
            hub_total,
            over_all_total,
          },
        };
      } else if (type === "Branch") {
        const [result] = await pool.query(getBranchQuery, [
          start_date,
          end_date,
        ]);

        let anna_nagar_total = 0;
        let omr_total = 0;
        let porur_total = 0;
        let velachery_total = 0;
        let btm_layout_total = 0;
        let e_city_total = 0;
        let marathahalli_total = 0;
        let rajaji_nagar = 0;
        let over_all_total = 0;

        let chennai_total = 0;
        let bangalore_total = 0;

        result.map((item) => {
          ((anna_nagar_total += Number(item.anna_nagar)),
            (omr_total += Number(item.omr)),
            (porur_total += Number(item.porur)),
            (velachery_total += Number(item.velachery)),
            (btm_layout_total += Number(item.btm_layout)),
            (e_city_total += Number(item.e_city)),
            (marathahalli_total += Number(item.marathahalli)),
            (rajaji_nagar += Number(item.rajaji_nagar)),
            (over_all_total += Number(item.total)));
        });

        chennai_total =
          anna_nagar_total + omr_total + porur_total + velachery_total;
        bangalore_total =
          btm_layout_total + e_city_total + rajaji_nagar + marathahalli_total;

        finalResult = {
          day_wise: result,
          over_all: {
            anna_nagar_total,
            omr_total,
            porur_total,
            velachery_total,
            btm_layout_total,
            e_city_total,
            marathahalli_total,
            rajaji_nagar,
            over_all_total,
            chennai_total,
            bangalore_total,
          },
        };
      } else if (type === "Paymode") {
        const [result] = await pool.query(getPaymodeQuery, [
          start_date,
          end_date,
        ]);

        let cash_total = 0;
        let sbi_pos_total = 0;
        let sbi_bank_total = 0;
        let upi_total = 0;
        let razorpay_total = 0;
        let razorpay_upi_total = 0;
        let axis_bank_total = 0;
        let hdfc_bank_total = 0;
        let tds_total = 0;
        let razorpay_pos_total = 0;
        let kotak_total = 0;
        let over_all_total = 0;
        result.map((item) => {
          ((cash_total += Number(item.cash)),
            (sbi_pos_total += Number(item.sbi_pos)),
            (sbi_bank_total += Number(item.sbi_bank)),
            (upi_total += Number(item.upi)),
            (razorpay_total += Number(item.razorpay)),
            (razorpay_upi_total += Number(item.razorpay_upi)),
            (axis_bank_total += Number(item.axis_bank)),
            (hdfc_bank_total += Number(item.hdfc_bank)),
            (tds_total += Number(item.tds)),
            (razorpay_pos_total += Number(item.razorpay_pos)),
            (kotak_total += Number(item.kotak)),
            (over_all_total += Number(item.total)));
        });

        finalResult = {
          day_wise: result,
          over_all: {
            cash_total,
            sbi_pos_total,
            sbi_bank_total,
            upi_total,
            razorpay_total,
            razorpay_upi_total,
            axis_bank_total,
            hdfc_bank_total,
            tds_total,
            razorpay_pos_total,
            kotak_total,
            over_all_total,
          },
        };
      } else {
        finalResult = [];
      }

      return finalResult;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTransactionWiseReport: async (start_date, end_date) => {
    try {
      const getQuery = `SELECT
                            x.trans_id,
                            x.master_id,
                            x.entry_date,
                            x.paid_date,
                            x.region_name,
                            x.branch_name,
                            x.closed_by,
                            x.cus_name,
                            x.cus_phone,
                            x.course_name,
                            x.place_of_payment,
                            x.course_fees,
                            x.gst_amount,
                            x.total_course_fees,
                            x.paid_amount,
                            x.convenience_fees,
                            x.collected_fees,
                            x.transacted_to,
                            x.collected_by,
                            x.payment_status,
                            x.verified_date,
                            x.is_second_due,
                            x.cus_reg_date,
                            CASE
                                WHEN x.paid_month = x.current_month
                                    AND x.cus_month = x.current_month
                                    AND x.is_second_due = 0
                                THEN 'New'
                                WHEN x.paid_month = x.current_month
                                    AND x.cus_month = x.current_month
                                    AND x.is_second_due = 1
                                THEN 'CMJ'
                                WHEN x.paid_month = x.current_month
                                    AND x.cus_month = DATE_SUB(x.current_month, INTERVAL 1 MONTH)
                                THEN 'LMJ'
                                WHEN x.paid_month = x.current_month
                                    AND x.cus_month = DATE_SUB(x.current_month, INTERVAL 2 MONTH)
                                THEN 'PMJ'
                                ELSE 'Other'
                            END AS collection_type
                        FROM (
                            SELECT
                                pt.id AS trans_id,
                                pt.payment_master_id AS master_id,
                                CAST(pt.created_date AS DATE) AS entry_date,
                                pt.invoice_date AS paid_date,
                                r.name AS region_name,
                                b.name AS branch_name,
                                u.user_name AS closed_by,
                                c.name AS cus_name,
                                c.phone AS cus_phone,
                                t.name AS course_name,
                                IFNULL(pt.place_of_payment, '') AS place_of_payment,
                              l.primary_fees AS course_fees,
                              pm.gst_amount,
                              pm.total_amount AS total_course_fees,
                                IFNULL(pt.amount, 0) AS paid_amount,
                                IFNULL(pt.convenience_fees, 0) AS convenience_fees,
                                (pt.amount + pt.convenience_fees) AS collected_fees,
                                p.name AS transacted_to,
                                cu.user_name AS collected_by,
                                pt.payment_status,
                                pt.verified_date,
                                pt.is_second_due,
                                CAST(c.created_date AS DATE) AS cus_reg_date,
                                CASE 
                                    WHEN DAY(pt.invoice_date) >= 26
                                    THEN DATE_FORMAT(pt.invoice_date, '%Y-%m-26')
                                    ELSE DATE_FORMAT(DATE_SUB(pt.invoice_date, INTERVAL 1 MONTH), '%Y-%m-26')
                                END AS paid_month,
                                CASE 
                                    WHEN DAY(c.created_date) >= 26
                                    THEN DATE_FORMAT(c.created_date, '%Y-%m-26')
                                    ELSE DATE_FORMAT(DATE_SUB(c.created_date, INTERVAL 1 MONTH), '%Y-%m-26')
                                END AS cus_month,
                                CASE 
                                    WHEN DAY(pt.invoice_date) >= 26
                                    THEN DATE_FORMAT(pt.invoice_date, '%Y-%m-26')
                                    ELSE DATE_FORMAT(DATE_SUB(pt.invoice_date, INTERVAL 1 MONTH), '%Y-%m-26')
                                END AS current_month
                            FROM payment_trans pt
                            INNER JOIN payment_master pm ON pm.id = pt.payment_master_id
                            INNER JOIN customers c ON c.lead_id = pm.lead_id
                            INNER JOIN region r ON r.id = c.region_id
                            INNER JOIN branches b ON b.id = c.branch_id
                            INNER JOIN payment_mode p ON p.id = pt.paymode_id
                            INNER JOIN technologies t ON t.id = c.enrolled_course
                            INNER JOIN lead_master l ON l.id = c.lead_id
                            INNER JOIN users u ON u.user_id = l.assigned_to
                            LEFT JOIN users cu ON pt.collected_by = cu.id
                            WHERE pt.payment_status <> 'Rejected'
                              AND pt.invoice_date BETWEEN ? AND ?
                        ) x
                        ORDER BY x.entry_date, x.trans_id;`;

      const [result] = await pool.query(getQuery, [start_date, end_date]);

      const formattedResult = await Promise.all(
        result.map(async (item) => {
          let feesBalance = 0;
          let balance = 0;
          const [paidAmount] = await pool.query(
            `SELECT IFNULL(SUM(amount), 0) AS paid_amount FROM payment_trans WHERE payment_master_id = ? AND id < ? AND payment_status <> 'Rejected';`,
            [item.master_id, item.trans_id],
          );

          feesBalance =
            Number(item.total_course_fees) - paidAmount[0].paid_amount;
          balance = feesBalance - Number(item.paid_amount);

          return {
            ...item,
            fees_balance: feesBalance,
            balance_due: balance,
          };
        }),
      );

      return formattedResult;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getUserwiseTransaction: async (start_date, end_date, user_ids) => {
    try {
      const userIdsParam =
        Array.isArray(user_ids) && user_ids.length > 0
          ? user_ids.join(",")
          : null;

      const queryParams = [start_date, end_date, userIdsParam];

      const [result] = await pool.query(
        `CALL sp_date_wise_collection (?, ?, ?)`,
        queryParams,
      );

      return result[0];
    } catch (error) {
      throw new Error(error.message);
    }
  },
  getPreSalesReportsCounts: async (
    start_date,
    end_date,
    user_ids,
    branch,
    region,
  ) => {
    try {
      const hasDateRange = Boolean(start_date && end_date);
      const hasUserFilter = Array.isArray(user_ids) && user_ids.length > 0;
      const userPlaceholders = hasUserFilter
        ? user_ids.map(() => "?").join(", ")
        : "";

      const appendUserBranchRegion = (
        sql,
        params,
        {
          includeUserFilter = true,
          userCol = "l.assigned_to",
          branchCol = "aub.id",
          regionCol = "aur.id",
        } = {},
      ) => {
        let out = sql;
        if (includeUserFilter && hasUserFilter) {
          out += ` AND ${userCol} IN (${userPlaceholders})`;
          params.push(...user_ids);
        }
        if (branch) {
          out += ` AND ${branchCol} = ?`;
          params.push(branch);
        }
        if (region) {
          out += ` AND ${regionCol} = ?`;
          params.push(region);
        }
        return out;
      };

      const dateFilterCreated = hasDateRange
        ? "l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)"
        : "1 = 1";
      const dateFilterInterested = hasDateRange
        ? "(lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY) OR lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY))"
        : "1 = 1";
      const dateFilterFollowup = hasDateRange
        ? "AND CAST(lf.next_follow_up_date AS DATE) BETWEEN ? AND ?"
        : "";
      const dateFilterReassign = hasDateRange
        ? "l.re_assigned_date >= ? AND l.re_assigned_date < DATE_ADD(?, INTERVAL 1 DAY)"
        : "1 = 1";

      // 1A. Created-date scoped bucket counts (eliminates full-table scan & global history GROUP BY)
      const createdBucketParams = hasDateRange
        ? [start_date, end_date, start_date, end_date]
        : [];
      const maxLhScopeClause = hasDateRange
        ? `INNER JOIN lead_master AS lm ON lm.id = lfh.lead_id
           WHERE lm.created_date >= ? AND lm.created_date < DATE_ADD(?, INTERVAL 1 DAY)`
        : "";

      let createdBucketQuery = `
        SELECT
          COUNT(*) AS all_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) THEN 1 ELSE 0 END), 0) AS valid_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) THEN 1 ELSE 0 END), 0) AS validated_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name = 'Data Incorrect' OR l.primary_course_id IS NULL OR l.lead_type_id IS NULL) THEN 1 ELSE 0 END), 0) AS need_screening,
          IFNULL(SUM(CASE WHEN ls.name = 'Dormant' THEN 1 ELSE 0 END), 0) AS junk_leads,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 4 THEN 1 ELSE 0 END), 0) AS website_leads,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 1 THEN 1 ELSE 0 END), 0) AS 'call',
          IFNULL(SUM(CASE WHEN l.lead_type_id = 2 THEN 1 ELSE 0 END), 0) AS direct,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 3 THEN 1 ELSE 0 END), 0) AS live_chat,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 4 THEN 1 ELSE 0 END), 0) AS website,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 5 THEN 1 ELSE 0 END), 0) AS smo,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 6 THEN 1 ELSE 0 END), 0) AS reference,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 1 THEN 1 ELSE 0 END), 0) AS ivr,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 2 THEN 1 ELSE 0 END), 0) AS branch,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 3 THEN 1 ELSE 0 END), 0) AS enquiry_form,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 4 THEN 1 ELSE 0 END), 0) AS whatsapp_website,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 5 THEN 1 ELSE 0 END), 0) AS instant_form,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 6 THEN 1 ELSE 0 END), 0) AS 'call_sub',
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 7 THEN 1 ELSE 0 END), 0) AS whatsapp_smo,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 8 THEN 1 ELSE 0 END), 0) AS google_ads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name != 'Data Incorrect') AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL THEN 1 ELSE 0 END), 0) AS eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name != 'Data Incorrect') AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Communicated' OR cm.name IS NULL) THEN 1 ELSE 0 END), 0) AS communicated_eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name = 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name NOT IN ('Data Incorrect', 'Data Correct But No Response')) AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Not Communicated' OR cm.name IS NULL) THEN 1 ELSE 0 END), 0) AS not_communicated_eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name NOT IN ('Data Incorrect', 'Incorrect Data')) AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Not Communicated' OR cm.name IS NULL) AND cm1.name = 'Data Correct But No Response' THEN 1 ELSE 0 END), 0) AS no_response_eligible_leads,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS interested_leads,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Super Hot' THEN 1 ELSE 0 END), 0) AS super_hot,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Hot' THEN 1 ELSE 0 END), 0) AS hot,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Warm' THEN 1 ELSE 0 END), 0) AS warm,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Cold' THEN 1 ELSE 0 END), 0) AS cold,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Dormant' THEN 1 ELSE 0 END), 0) AS dormant,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Not Interested' THEN 1 ELSE 0 END), 0) AS not_interested,
          IFNULL(SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS joinings,
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.in' THEN 1 ELSE 0 END), 0) AS 'acte.in',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'learnovita.com' THEN 1 ELSE 0 END), 0) AS 'learnovita.com',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.co.in' THEN 1 ELSE 0 END), 0) AS 'acte.co.in',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.courses' THEN 1 ELSE 0 END), 0) AS 'acte.courses',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'Google Ads' THEN 1 ELSE 0 END), 0) AS 'Google Ads',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'careerfast.in' THEN 1 ELSE 0 END), 0) AS 'careerfast.in'
        FROM lead_master AS l
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN (
          SELECT lfh.lead_id, MAX(lfh.id) AS max_id, MAX(CASE WHEN lfh.is_updated = 1 THEN lfh.id END) AS max_updated_id
          FROM lead_follow_up_history AS lfh
          ${maxLhScopeClause}
          GROUP BY lfh.lead_id
        ) AS max_lh ON max_lh.lead_id = l.id
        LEFT JOIN lead_follow_up_history AS lh ON lh.id = max_lh.max_id
        LEFT JOIN lead_follow_up_history AS luh ON luh.id = max_lh.max_updated_id
        LEFT JOIN communication_master AS cm ON luh.communication_status = cm.id
        LEFT JOIN contact_mode AS cm1 ON luh.contact_mode = cm1.id
        LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
        WHERE ${dateFilterCreated}
      `;
      createdBucketQuery = appendUserBranchRegion(
        createdBucketQuery,
        createdBucketParams,
      );

      // 1B. Followup-date scoped action counts (aggregates directly in SQL)
      const followupActionParams = hasDateRange
        ? [start_date, end_date, start_date, end_date]
        : [];
      let followupActionQuery = `
        SELECT
          COUNT(*) AS followup_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Sales Ready' THEN 1 ELSE 0 END), 0) AS sales_ready_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Highly Interested' THEN 1 ELSE 0 END), 0) AS highly_interested_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Interested' THEN 1 ELSE 0 END), 0) AS followup_interested_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Exploring' THEN 1 ELSE 0 END), 0) AS exploring_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Not Responding' THEN 1 ELSE 0 END), 0) AS not_responding_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Not Interested' THEN 1 ELSE 0 END), 0) AS not_interested_leads
        FROM lead_follow_up_history AS lh
        INNER JOIN lead_master AS l ON l.id = lh.lead_id
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN lead_follow_up_history AS luh
          ON luh.id = (
            SELECT MAX(lfh_u.id)
            FROM lead_follow_up_history AS lfh_u
            WHERE lfh_u.lead_id = l.id AND lfh_u.is_updated = 1
          )
        LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id
        WHERE lh.is_updated = 0
          AND c.id IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM lead_follow_up_history AS newer
            WHERE newer.lead_id = lh.lead_id AND newer.id > lh.id
          )
          AND ${dateFilterInterested}
      `;
      followupActionQuery = appendUserBranchRegion(
        followupActionQuery,
        followupActionParams,
      );

      // 2. Open Leads Count (matches original behavior: branch/region only)
      const openLeadsCountQueryParams = hasDateRange
        ? [start_date, end_date]
        : [];
      let openLeadsCountQuery = `
        SELECT COUNT(*) AS open_leads
        FROM lead_master AS l
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
        WHERE ${dateFilterCreated}
          AND c.id IS NULL
          AND (
            (DATEDIFF(NOW(), COALESCE(l.re_assigned_date, l.created_date)) > 45 AND DATEDIFF(NOW(), l.next_follow_up_date) > 14)
            OR ls.name IN ('Dormant', 'Not Interested')
          )
      `;
      openLeadsCountQuery = appendUserBranchRegion(
        openLeadsCountQuery,
        openLeadsCountQueryParams,
        { includeUserFilter: false },
      );

      // 3. Follow-ups (single combined query produces both summary totals & user/branch/region breakdown)
      const followupsNewQueryParams = hasDateRange
        ? [start_date, end_date]
        : [];
      let followupsNewQuery = `
        SELECT
          aur.id AS region_id,
          aur.name AS region_name,
          aub.id AS branch_id,
          aub.name AS branch_name,
          l.assigned_to AS user_id,
          au.user_name AS user_name,
          COUNT(lf.id) AS total_followups,
          SUM(CASE WHEN lf.is_updated = 1 THEN 1 ELSE 0 END) AS follow_up_handled,
          SUM(CASE WHEN lf.is_updated = 0 THEN 1 ELSE 0 END) AS follow_up_unhandled
        FROM lead_follow_up_history AS lf
        INNER JOIN lead_master AS l ON l.id = lf.lead_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        WHERE c.id IS NULL ${dateFilterFollowup}
      `;
      followupsNewQuery = appendUserBranchRegion(
        followupsNewQuery,
        followupsNewQueryParams,
      );
      followupsNewQuery += `
        GROUP BY
          aur.id,
          aur.name,
          aub.id,
          aub.name,
          l.assigned_to,
          au.user_name
        ORDER BY
          aur.id,
          aub.id,
          l.assigned_to
      `;

      // 4. Assigned & Awaiting Leads
      const assignAndAwaitingParam = hasDateRange ? [start_date, end_date] : [];
      let assignAndAwaitingQuery = `
        SELECT
          IFNULL(SUM(CASE WHEN l.is_reassigned = 1 THEN 1 ELSE 0 END), 0) AS assign_leads,
          IFNULL(SUM(CASE WHEN l.is_reassigned = 1 AND l.is_acknowledged = 0 THEN 1 ELSE 0 END), 0) AS awaiting_leads
        FROM lead_master AS l
        LEFT JOIN users AS u ON u.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = u.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        WHERE ${dateFilterReassign}
      `;
      assignAndAwaitingQuery = appendUserBranchRegion(
        assignAndAwaitingQuery,
        assignAndAwaitingParam,
      );

      // 5. Consigned Leads (uses l.consigned_id when user_ids provided)
      const consignedParam = hasDateRange ? [start_date, end_date] : [];
      let consignedQuery = `
        SELECT COUNT(*) AS consigned_leads
        FROM lead_master AS l
        LEFT JOIN users AS u ON u.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = u.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        WHERE l.consigned_id IS NOT NULL
          AND ${dateFilterReassign}
      `;
      consignedQuery = appendUserBranchRegion(consignedQuery, consignedParam, {
        userCol: "l.consigned_id",
      });

      // 6. User-Wise Leads & Joinings (removes unused max_lh/lh/ls joins & scopes created_date)
      const userWiseQueryParams = hasDateRange ? [start_date, end_date] : [];
      let userWiseQuery = `
        SELECT
          aur.id AS region_id,
          aur.name AS region_name,
          aub.id AS branch_id,
          aub.name AS branch_name,
          l.assigned_to AS user_id,
          au.user_name AS user_name,
          COUNT(*) AS all_total,
          IFNULL(SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS joinings_total
        FROM lead_master AS l
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        WHERE ${dateFilterCreated}
      `;
      userWiseQuery = appendUserBranchRegion(
        userWiseQuery,
        userWiseQueryParams,
      );
      userWiseQuery += `
        GROUP BY
          aur.id,
          aur.name,
          aub.id,
          aub.name,
          l.assigned_to,
          au.user_name
        ORDER BY
          aur.id,
          aub.id,
          l.assigned_to
      `;

      // 7. Zero-count user directory
      const userDirectoryParams = [];
      let userDirectoryQuery = `
        SELECT
          aur1.id AS region_id,
          aur1.name AS region_name,
          aub1.id AS branch_id,
          aub1.name AS branch_name,
          u.user_id,
          u.user_name
        FROM users AS u
        LEFT JOIN branches AS aub1 ON aub1.id = u.branch_id
        LEFT JOIN region AS aur1 ON aur1.id = aub1.region_id
        WHERE JSON_CONTAINS(u.roles, '{"role_id": 2}', '$') = 1
          AND u.is_active = 1
          AND (
            u.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
            OR u.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
            OR u.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
          )
      `;
      if (hasUserFilter) {
        userDirectoryQuery += ` AND u.user_id IN (${userPlaceholders})`;
        userDirectoryParams.push(...user_ids);
      }
      if (branch) {
        userDirectoryQuery += ` AND aub1.id = ?`;
        userDirectoryParams.push(branch);
      }
      if (region) {
        userDirectoryQuery += ` AND aur1.id = ?`;
        userDirectoryParams.push(region);
      }
      userDirectoryQuery += ` ORDER BY aur1.id, aub1.id, u.user_id`;

      // 8. Active Lead Sources & Sub-Sources Master (lead_type -> lead_sub_category)
      const sourceMasterQuery = `
        SELECT
          lt.id AS source_id,
          lt.name AS source_name,
          lsc.id AS sub_source_id,
          lsc.sub_category AS sub_source_name
        FROM lead_type AS lt
        LEFT JOIN lead_sub_category AS lsc
          ON lsc.category_id = lt.id
          AND lsc.is_active = 1
        WHERE lt.is_active = 1
        ORDER BY lt.id, lsc.id
      `;

      // 9. Source & Sub-Source Wise Leads (Region -> Branch hierarchy)
      const sourceWiseQueryParams = hasDateRange ? [start_date, end_date] : [];
      let sourceWiseQuery = `
        SELECT
          aur.id AS region_id,
          aur.name AS region_name,
          aub.id AS branch_id,
          aub.name AS branch_name,
          lt.id AS source_id,
          lsc.id AS sub_source_id,
          COUNT(*) AS leads_count
        FROM lead_master AS l
        INNER JOIN lead_type AS lt
          ON lt.id = l.lead_type_id
          AND lt.is_active = 1
        LEFT JOIN lead_sub_category AS lsc
          ON lsc.id = l.lead_sub_source
          AND lsc.category_id = lt.id
          AND lsc.is_active = 1
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        WHERE ${dateFilterCreated}
      `;
      sourceWiseQuery = appendUserBranchRegion(
        sourceWiseQuery,
        sourceWiseQueryParams,
      );
      sourceWiseQuery += `
        GROUP BY
          aur.id,
          aur.name,
          aub.id,
          aub.name,
          lt.id,
          lsc.id
        ORDER BY
          aur.id,
          aub.id,
          lt.id,
          lsc.id
      `;

      const [
        [createdBucketRes],
        [followupActionRes],
        [openLeadsCountResult],
        [followupsNewRows],
        [assignAndAwaitingResult],
        [consignedResult],
        [userWiseRows],
        [userDirectoryRows],
        [sourceMasterRows],
        [sourceWiseRows],
      ] = await Promise.all([
        pool.query(createdBucketQuery, createdBucketParams),
        pool.query(followupActionQuery, followupActionParams),
        pool.query(openLeadsCountQuery, openLeadsCountQueryParams),
        pool.query(followupsNewQuery, followupsNewQueryParams),
        pool.query(assignAndAwaitingQuery, assignAndAwaitingParam),
        pool.query(consignedQuery, consignedParam),
        pool.query(userWiseQuery, userWiseQueryParams),
        pool.query(userDirectoryQuery, userDirectoryParams),
        pool.query(sourceMasterQuery),
        pool.query(sourceWiseQuery, sourceWiseQueryParams),
      ]);

      const bucketRow = createdBucketRes[0] || {};
      const fActRow = followupActionRes[0] || {};

      // Add zero-count directory users.
      // Actual counts come ONLY from userWiseRows.
      const hierarchyRows = [
        ...userDirectoryRows.map((row) => ({
          ...row,
          all_total: 0,
          joinings_total: 0,
        })),
        ...userWiseRows,
      ];

      const followupsHierarchyRows = [
        ...userDirectoryRows.map((row) => ({
          ...row,
          total_followups: 0,
          follow_up_handled: 0,
          follow_up_unhandled: 0,
        })),
        ...followupsNewRows,
      ];

      const buildUserWiseHierarchy = (countKey) => {
        const regionMap = new Map();

        for (const row of hierarchyRows) {
          const regionKey = row.region_id ?? "null";
          const branchKey = row.branch_id ?? "null";

          if (!regionMap.has(regionKey)) {
            regionMap.set(regionKey, {
              region_id: row.region_id,
              region_name: row.region_name,
              total: 0,
              branches: [],
              branchMap: new Map(),
            });
          }

          const regionData = regionMap.get(regionKey);

          if (!regionData.branchMap.has(branchKey)) {
            const branchData = {
              branch_id: row.branch_id,
              branch_name: row.branch_name,
              leads_count: 0,
              users: [],
              userMap: new Map(),
            };

            regionData.branchMap.set(branchKey, branchData);
            regionData.branches.push(branchData);
          }

          const branchData = regionData.branchMap.get(branchKey);
          const userKey = row.user_id;

          if (!branchData.userMap.has(userKey)) {
            const userData = {
              user_id: row.user_id,
              user_name: row.user_name,
              leads_count: 0,
            };

            branchData.userMap.set(userKey, userData);
            branchData.users.push(userData);
          }

          const userData = branchData.userMap.get(userKey);
          const count = Number(row[countKey] || 0);

          userData.leads_count += count;
          branchData.leads_count += count;
          regionData.total += count;
        }

        return {
          total: [...regionMap.values()].reduce(
            (sum, regionItem) => sum + regionItem.total,
            0,
          ),
          user_leads_counts: [...regionMap.values()].map((regionItem) => {
            const { branchMap, ...regionResult } = regionItem;
            return {
              ...regionResult,
              branches: regionItem.branches.map((branchItem) => {
                const { userMap, ...branchResult } = branchItem;
                return branchResult;
              }),
            };
          }),
        };
      };

      const allNewResult = buildUserWiseHierarchy("all_total");
      const joiningsNewResult = buildUserWiseHierarchy("joinings_total");

      const buildFollowupsNewHierarchy = () => {
        const regionMap = new Map();

        for (const row of followupsHierarchyRows) {
          const regionKey = row.region_id ?? "null";
          const branchKey = row.branch_id ?? "null";
          const userKey = row.user_id ?? "null";

          if (!regionMap.has(regionKey)) {
            regionMap.set(regionKey, {
              region_id: row.region_id,
              region_name: row.region_name,
              total_followups: 0,
              follow_up_handled: 0,
              follow_up_unhandled: 0,
              branches: [],
              branchMap: new Map(),
            });
          }

          const regionData = regionMap.get(regionKey);

          if (!regionData.branchMap.has(branchKey)) {
            const branchData = {
              branch_id: row.branch_id,
              branch_name: row.branch_name,
              total_followups: 0,
              follow_up_handled: 0,
              follow_up_unhandled: 0,
              users: [],
              userMap: new Map(),
            };

            regionData.branchMap.set(branchKey, branchData);
            regionData.branches.push(branchData);
          }

          const branchData = regionData.branchMap.get(branchKey);

          if (!branchData.userMap.has(userKey)) {
            const userData = {
              user_id: row.user_id,
              user_name: row.user_name,
              total_followups: 0,
              follow_up_handled: 0,
              follow_up_unhandled: 0,
            };

            branchData.userMap.set(userKey, userData);
            branchData.users.push(userData);
          }

          const userData = branchData.userMap.get(userKey);
          const totalFollowups = Number(row.total_followups || 0);
          const handled = Number(row.follow_up_handled || 0);
          const unhandled = Number(row.follow_up_unhandled || 0);

          userData.total_followups += totalFollowups;
          userData.follow_up_handled += handled;
          userData.follow_up_unhandled += unhandled;

          branchData.total_followups += totalFollowups;
          branchData.follow_up_handled += handled;
          branchData.follow_up_unhandled += unhandled;

          regionData.total_followups += totalFollowups;
          regionData.follow_up_handled += handled;
          regionData.follow_up_unhandled += unhandled;
        }

        const userLeadsCounts = [...regionMap.values()].map((regionItem) => {
          const { branchMap, ...regionResult } = regionItem;
          return {
            ...regionResult,
            branches: regionItem.branches.map((branchItem) => {
              const { userMap, ...branchResult } = branchItem;
              return branchResult;
            }),
          };
        });

        return {
          total_followups: userLeadsCounts.reduce(
            (sum, regionItem) => sum + regionItem.total_followups,
            0,
          ),
          follow_up_handled: userLeadsCounts.reduce(
            (sum, regionItem) => sum + regionItem.follow_up_handled,
            0,
          ),
          follow_up_unhandled: userLeadsCounts.reduce(
            (sum, regionItem) => sum + regionItem.follow_up_unhandled,
            0,
          ),
          user_leads_counts: userLeadsCounts,
        };
      };

      const followupsNewResult = buildFollowupsNewHierarchy();

      const buildSourceCountsNewHierarchy = () => {
        const sourceTemplateMap = new Map();
        for (const row of sourceMasterRows) {
          const sourceId = Number(row.source_id);
          if (!sourceTemplateMap.has(sourceId)) {
            sourceTemplateMap.set(sourceId, {
              source_id: sourceId,
              source_name: row.source_name,
              sub_sources: [],
            });
          }
          if (row.sub_source_id != null) {
            sourceTemplateMap.get(sourceId).sub_sources.push({
              sub_source_id: Number(row.sub_source_id),
              sub_source_name: row.sub_source_name,
            });
          }
        }
        const sourceTemplates = [...sourceTemplateMap.values()];

        const createSourceTracker = () => {
          const sourceMap = new Map();
          for (const tpl of sourceTemplates) {
            const subSourceMap = new Map();
            for (const sub of tpl.sub_sources) {
              subSourceMap.set(sub.sub_source_id, {
                sub_source_id: sub.sub_source_id,
                sub_source_name: sub.sub_source_name,
                leads_count: 0,
              });
            }
            sourceMap.set(tpl.source_id, {
              source_id: tpl.source_id,
              source_name: tpl.source_name,
              leads_count: 0,
              subSourceMap,
            });
          }
          return sourceMap;
        };

        const incrementSourceTracker = (
          sourceMap,
          sourceId,
          subSourceId,
          count,
        ) => {
          const sourceItem = sourceMap.get(sourceId);
          if (!sourceItem) return;
          sourceItem.leads_count += count;
          if (subSourceId != null) {
            const subItem = sourceItem.subSourceMap.get(subSourceId);
            if (subItem) {
              subItem.leads_count += count;
            }
          }
        };

        const serializeSourceTracker = (sourceMap) =>
          [...sourceMap.values()].map(({ subSourceMap, ...sourceRest }) => ({
            ...sourceRest,
            sub_sources: [...subSourceMap.values()],
          }));

        const regionMap = new Map();
        const overallSourceTracker = createSourceTracker();
        let overallTotal = 0;

        const ensureHierarchyNodes = (row) => {
          const regionKey = row.region_id ?? "null";
          const branchKey = row.branch_id ?? "null";

          if (!regionMap.has(regionKey)) {
            regionMap.set(regionKey, {
              region_id: row.region_id,
              region_name: row.region_name,
              total: 0,
              sourceTracker: createSourceTracker(),
              branches: [],
              branchMap: new Map(),
            });
          }

          const regionData = regionMap.get(regionKey);

          if (!regionData.branchMap.has(branchKey)) {
            const branchData = {
              branch_id: row.branch_id,
              branch_name: row.branch_name,
              leads_count: 0,
              sourceTracker: createSourceTracker(),
            };

            regionData.branchMap.set(branchKey, branchData);
            regionData.branches.push(branchData);
          }

          const branchData = regionData.branchMap.get(branchKey);
          return { regionData, branchData };
        };

        for (const row of userDirectoryRows) {
          ensureHierarchyNodes(row);
        }

        for (const row of sourceWiseRows) {
          const { regionData, branchData } = ensureHierarchyNodes(row);
          const count = Number(row.leads_count || 0);
          const sourceId = Number(row.source_id);
          const subSourceId =
            row.sub_source_id != null ? Number(row.sub_source_id) : null;

          overallTotal += count;
          regionData.total += count;
          branchData.leads_count += count;

          incrementSourceTracker(
            overallSourceTracker,
            sourceId,
            subSourceId,
            count,
          );
          incrementSourceTracker(
            regionData.sourceTracker,
            sourceId,
            subSourceId,
            count,
          );
          incrementSourceTracker(
            branchData.sourceTracker,
            sourceId,
            subSourceId,
            count,
          );
        }

        return {
          total: overallTotal,
          OverAllSourcesAndsubSources:
            serializeSourceTracker(overallSourceTracker),
          regionAndbranchWise_leads_counts: [...regionMap.values()].map(
            (regionItem) => ({
              region_id: regionItem.region_id,
              region_name: regionItem.region_name,
              total: regionItem.total,
              sources: serializeSourceTracker(regionItem.sourceTracker),
              branches: regionItem.branches.map((branchItem) => ({
                branch_id: branchItem.branch_id,
                branch_name: branchItem.branch_name,
                leads_count: branchItem.leads_count,
                sources: serializeSourceTracker(branchItem.sourceTracker),
              })),
            }),
          ),
        };
      };

      const sourceCountsNewResult = buildSourceCountsNewHierarchy();

      const totalFollowupsSum = followupsNewRows.reduce(
        (s, r) => s + Number(r.total_followups || 0),
        0,
      );
      const handledFollowupsSum = followupsNewRows.reduce(
        (s, r) => s + Number(r.follow_up_handled || 0),
        0,
      );
      const unhandledFollowupsSum = followupsNewRows.reduce(
        (s, r) => s + Number(r.follow_up_unhandled || 0),
        0,
      );
      const followupPct =
        totalFollowupsSum > 0
          ? Number(((handledFollowupsSum / totalFollowupsSum) * 100).toFixed(2))
          : 0;

      const response = {
        bucket_counts: {
          all: parseInt(bucketRow.all_leads || 0),
          website_leads: parseInt(bucketRow.website_leads || 0),
          valid_leads: parseInt(bucketRow.valid_leads || 0),
          eligible_leads: parseInt(bucketRow.eligible_leads || 0),
          interested_leads: parseInt(bucketRow.interested_leads || 0),
          followup_leads: parseInt(fActRow.followup_leads || 0),
          joinings: parseInt(bucketRow.joinings || 0),
          open_leads: parseInt(openLeadsCountResult[0]?.open_leads || 0),
        },

        all_new: allNewResult,
        joinings_new: joiningsNewResult,
        followup_leads_new: followupsNewResult,
        source_counts_new: sourceCountsNewResult,

        source_counts: {
          call: parseInt(bucketRow.call || 0),
          direct: parseInt(bucketRow.direct || 0),
          live_chat: parseInt(bucketRow.live_chat || 0),
          website: parseInt(bucketRow.website || 0),
          smo: parseInt(bucketRow.smo || 0),
          reference: parseInt(bucketRow.reference || 0),
        },
        sub_source_counts: {
          ivr: parseInt(bucketRow.ivr || 0),
          branch: parseInt(bucketRow.branch || 0),
          enquiry_form: parseInt(bucketRow.enquiry_form || 0),
          whatsapp_website: parseInt(bucketRow.whatsapp_website || 0),
          instant_form: parseInt(bucketRow.instant_form || 0),
          call: parseInt(bucketRow.call_sub || 0),
          whatsapp_smo: parseInt(bucketRow.whatsapp_smo || 0),
          google_ads: parseInt(bucketRow.google_ads || 0),
        },

        domain_origins: {
          "acte.in": parseInt(bucketRow["acte.in"] || 0),
          "learnovita.com": parseInt(bucketRow["learnovita.com"] || 0),
          "acte.co.in": parseInt(bucketRow["acte.co.in"] || 0),
          "acte.courses": parseInt(bucketRow["acte.courses"] || 0),
          "Google Ads": parseInt(bucketRow["Google Ads"] || 0),
          "careerfast.in": parseInt(bucketRow["careerfast.in"] || 0),
        },

        valid_lead_actions: {
          validated: parseInt(bucketRow.validated_leads || 0),
          need_screening: parseInt(bucketRow.need_screening || 0),
          junk: parseInt(bucketRow.junk_leads || 0),
        },
        eligible_lead_actions: {
          communicated: parseInt(bucketRow.communicated_eligible_leads || 0),
          not_communicated: parseInt(
            bucketRow.not_communicated_eligible_leads || 0,
          ),
          no_response: parseInt(bucketRow.no_response_eligible_leads || 0),
        },
        interested_lead_actions: {
          all: parseInt(bucketRow.interested_leads || 0),
          super_hot: parseInt(bucketRow.super_hot || 0),
          hot: parseInt(bucketRow.hot || 0),
          warm: parseInt(bucketRow.warm || 0),
          cold: parseInt(bucketRow.cold || 0),
          dormant: parseInt(bucketRow.dormant || 0),
          not_interested: parseInt(bucketRow.not_interested || 0),
        },
        followup_actions: {
          sales_ready_leads: parseInt(fActRow.sales_ready_leads || 0),
          highly_interested_leads: parseInt(
            fActRow.highly_interested_leads || 0,
          ),
          interested_leads: parseInt(fActRow.followup_interested_leads || 0),
          exploring_leads: parseInt(fActRow.exploring_leads || 0),
          not_responding_leads: parseInt(fActRow.not_responding_leads || 0),
          not_interested_leads: parseInt(fActRow.not_interested_leads || 0),
        },
        followup_leads: {
          total_followups: totalFollowupsSum,
          follow_up_handled: handledFollowupsSum,
          follow_up_unhandled: unhandledFollowupsSum,
          follow_up_percentage: followupPct,
        },
        assign_leads_counts: {
          assign_leads: parseInt(assignAndAwaitingResult[0]?.assign_leads || 0),
          awaiting_leads: parseInt(
            assignAndAwaitingResult[0]?.awaiting_leads || 0,
          ),
          consigned_leads: parseInt(consignedResult[0]?.consigned_leads || 0),
        },
      };

      const totalDays =
        start_date && end_date
          ? Math.floor(
              (new Date(`${end_date}T00:00:00Z`) -
                new Date(`${start_date}T00:00:00Z`)) /
                (1000 * 60 * 60 * 24),
            ) + 1
          : 0;

      const averagePerDay = {
        all: totalDays
          ? Number((response.bucket_counts.all / totalDays).toFixed(2))
          : null,
        open_leads: totalDays
          ? Number((response.bucket_counts.open_leads / totalDays).toFixed(2))
          : null,
        website_leads: totalDays
          ? Number(
              (response.bucket_counts.website_leads / totalDays).toFixed(2),
            )
          : null,
        assign_leads: totalDays
          ? Number(
              (response.assign_leads_counts.assign_leads / totalDays).toFixed(
                2,
              ),
            )
          : null,
      };

      const totalLeads = response.bucket_counts.all;

      const percentage = {
        valid_leads: totalLeads
          ? Number(
              ((response.bucket_counts.valid_leads / totalLeads) * 100).toFixed(
                2,
              ),
            )
          : 0,
        eligible_leads: totalLeads
          ? Number(
              (
                (response.bucket_counts.eligible_leads / totalLeads) *
                100
              ).toFixed(2),
            )
          : 0,
        interested_leads: totalLeads
          ? Number(
              (
                (response.bucket_counts.interested_leads / totalLeads) *
                100
              ).toFixed(2),
            )
          : 0,
        joinings: totalLeads
          ? Number(
              ((response.bucket_counts.joinings / totalLeads) * 100).toFixed(2),
            )
          : 0,
      };

      return {
        ...response,
        average: averagePerDay,
        percentage,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getPreSalesDetailsReportsCounts: async (
    start_date,
    end_date,
    user_ids,
    branch,
    region,
    date_type = "day",
  ) => {
    try {
      // -----------------------------------------
      // 1. VALIDATION
      // -----------------------------------------

      if (!start_date || !end_date) {
        throw new Error("start_date and end_date are required");
      }

      const requestedStart = new Date(`${start_date}T00:00:00Z`);
      const requestedEnd = new Date(`${end_date}T00:00:00Z`);

      if (
        Number.isNaN(requestedStart.getTime()) ||
        Number.isNaN(requestedEnd.getTime())
      ) {
        throw new Error("Invalid start_date or end_date");
      }

      if (requestedStart > requestedEnd) {
        throw new Error("start_date cannot be greater than end_date");
      }

      const reportType = String(date_type || "day")
        .trim()
        .toLowerCase();

      if (!["day", "month"].includes(reportType)) {
        throw new Error("date_type must be day or month");
      }

      // -----------------------------------------
      // 2. BUILD PERIOD LIST (DAY OR CUSTOM MONTH 26th-25th)
      // -----------------------------------------

      const periods = [];
      if (reportType === "day") {
        const currentDate = new Date(requestedStart);
        while (currentDate <= requestedEnd) {
          const dStr = currentDate.toISOString().slice(0, 10);
          periods.push({
            key: dStr,
            date: dStr,
            start_date: dStr,
            end_date: dStr,
          });
          currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }
      } else {
        let monthStart = new Date(requestedStart);
        if (monthStart.getUTCDate() < 26) {
          monthStart.setUTCMonth(monthStart.getUTCMonth() - 1);
        }
        monthStart.setUTCDate(26);

        while (monthStart <= requestedEnd) {
          const monthEnd = new Date(monthStart);
          monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
          monthEnd.setUTCDate(25);

          const actualStart =
            monthStart < requestedStart ? requestedStart : monthStart;
          const actualEnd = monthEnd > requestedEnd ? requestedEnd : monthEnd;

          const formattedStart = actualStart.toISOString().slice(0, 10);
          const formattedEnd = actualEnd.toISOString().slice(0, 10);
          const monthLabel = monthEnd.toLocaleString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          });

          periods.push({
            key: `${monthLabel}|${formattedStart}|${formattedEnd}`,
            month: monthLabel,
            start_date: formattedStart,
            end_date: formattedEnd,
          });

          monthStart = new Date(monthEnd);
          monthStart.setUTCDate(26);
        }
      }

      const overallStart =
        periods.length > 0 ? periods[0].start_date : start_date;
      const overallEnd =
        periods.length > 0 ? periods[periods.length - 1].end_date : end_date;

      const toDateKey = (value) => {
        if (!value) return null;
        return value instanceof Date
          ? value.toISOString().slice(0, 10)
          : String(value).slice(0, 10);
      };

      const findPeriodForDate = (dateStr) => {
        if (!dateStr) return null;
        if (reportType === "day") {
          return dateStr;
        }
        const found = periods.find(
          (p) => dateStr >= p.start_date && dateStr <= p.end_date,
        );
        return found ? found.key : null;
      };

      // -----------------------------------------
      // 3. FILTER HELPERS (EXACT SAME LOGIC AS getPreSalesReportsCounts)
      // -----------------------------------------

      const hasUserFilter = Array.isArray(user_ids) && user_ids.length > 0;
      const userPlaceholders = hasUserFilter
        ? user_ids.map(() => "?").join(", ")
        : "";

      const appendReassignedUserBranchRegion = (
        sql,
        params,
        {
          userCol = "l.assigned_to",
          branchCol = "aub.id",
          regionCol = "aur.id",
        } = {},
      ) => {
        let out = sql;
        if (hasUserFilter) {
          out += ` AND ${userCol} IN (${userPlaceholders})`;
          params.push(...user_ids);
        }
        if (branch) {
          out += ` AND ${branchCol} = ?`;
          params.push(branch);
        }
        if (region) {
          out += ` AND ${regionCol} = ?`;
          params.push(region);
        }
        return out;
      };

      // -----------------------------------------
      // 4. EXECUTE ALL 8 BATCHED QUERIES ONCE OVER [overallStart, overallEnd]
      // -----------------------------------------

      // 4A. Created-date bucket metrics (all 38 created_date-scoped columns)
      const createdBucketParams = [
        overallStart,
        overallEnd,
        overallStart,
        overallEnd,
      ];
      let createdBucketQuery = `
        SELECT
          DATE(l.created_date) AS report_date,
          COUNT(*) AS all_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) THEN 1 ELSE 0 END), 0) AS valid_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) THEN 1 ELSE 0 END), 0) AS validated_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name = 'Data Incorrect' OR l.primary_course_id IS NULL OR l.lead_type_id IS NULL) THEN 1 ELSE 0 END), 0) AS need_screening,
          IFNULL(SUM(CASE WHEN ls.name = 'Dormant' THEN 1 ELSE 0 END), 0) AS junk_leads,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 4 THEN 1 ELSE 0 END), 0) AS website_leads,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 1 THEN 1 ELSE 0 END), 0) AS 'call',
          IFNULL(SUM(CASE WHEN l.lead_type_id = 2 THEN 1 ELSE 0 END), 0) AS direct,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 3 THEN 1 ELSE 0 END), 0) AS live_chat,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 4 THEN 1 ELSE 0 END), 0) AS website,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 5 THEN 1 ELSE 0 END), 0) AS smo,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 6 THEN 1 ELSE 0 END), 0) AS reference,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 1 THEN 1 ELSE 0 END), 0) AS ivr,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 2 THEN 1 ELSE 0 END), 0) AS branch,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 3 THEN 1 ELSE 0 END), 0) AS enquiry_form,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 4 THEN 1 ELSE 0 END), 0) AS whatsapp_website,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 5 THEN 1 ELSE 0 END), 0) AS instant_form,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 6 THEN 1 ELSE 0 END), 0) AS 'call_sub',
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 7 THEN 1 ELSE 0 END), 0) AS whatsapp_smo,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 8 THEN 1 ELSE 0 END), 0) AS google_ads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name != 'Data Incorrect') AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL THEN 1 ELSE 0 END), 0) AS eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name != 'Data Incorrect') AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Communicated' OR cm.name IS NULL) THEN 1 ELSE 0 END), 0) AS communicated_eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name = 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name NOT IN ('Data Incorrect', 'Data Correct But No Response')) AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Not Communicated' OR cm.name IS NULL) THEN 1 ELSE 0 END), 0) AS not_communicated_eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name NOT IN ('Data Incorrect', 'Incorrect Data')) AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Not Communicated' OR cm.name IS NULL) AND cm1.name = 'Data Correct But No Response' THEN 1 ELSE 0 END), 0) AS no_response_eligible_leads,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS interested_leads,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Super Hot' THEN 1 ELSE 0 END), 0) AS super_hot,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Hot' THEN 1 ELSE 0 END), 0) AS hot,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Warm' THEN 1 ELSE 0 END), 0) AS warm,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Cold' THEN 1 ELSE 0 END), 0) AS cold,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Dormant' THEN 1 ELSE 0 END), 0) AS dormant,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Not Interested' THEN 1 ELSE 0 END), 0) AS not_interested,
          IFNULL(SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS joinings,
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.in' THEN 1 ELSE 0 END), 0) AS 'acte.in',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'learnovita.com' THEN 1 ELSE 0 END), 0) AS 'learnovita.com',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.co.in' THEN 1 ELSE 0 END), 0) AS 'acte.co.in',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.courses' THEN 1 ELSE 0 END), 0) AS 'acte.courses',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'Google Ads' THEN 1 ELSE 0 END), 0) AS 'Google Ads',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'careerfast.in' THEN 1 ELSE 0 END), 0) AS 'careerfast.in'
        FROM lead_master AS l
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN (
          SELECT lfh.lead_id, MAX(lfh.id) AS max_id, MAX(CASE WHEN lfh.is_updated = 1 THEN lfh.id END) AS max_updated_id
          FROM lead_follow_up_history AS lfh
          INNER JOIN lead_master AS lm ON lm.id = lfh.lead_id
          WHERE lm.created_date >= ? AND lm.created_date < DATE_ADD(?, INTERVAL 1 DAY)
          GROUP BY lfh.lead_id
        ) AS max_lh ON max_lh.lead_id = l.id
        LEFT JOIN lead_follow_up_history AS lh ON lh.id = max_lh.max_id
        LEFT JOIN lead_follow_up_history AS luh ON luh.id = max_lh.max_updated_id
        LEFT JOIN communication_master AS cm ON luh.communication_status = cm.id
        LEFT JOIN contact_mode AS cm1 ON luh.contact_mode = cm1.id
        LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
        WHERE l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
      `;
      createdBucketQuery = appendReassignedUserBranchRegion(
        createdBucketQuery,
        createdBucketParams,
      );
      createdBucketQuery += ` GROUP BY report_date ORDER BY report_date`;

      // 4B. Followup-date-scoped Interested/Action counts (7 followup action columns)
      const followupActionParams = [
        overallStart,
        overallEnd,
        overallStart,
        overallEnd,
      ];
      let followupActionQuery = `
        SELECT
          DATE(lh.next_follow_up_date) AS nf_date,
          DATE(lh.today_followup_date) AS tf_date,
          ula.name AS ula_name
        FROM lead_follow_up_history AS lh
        INNER JOIN lead_master AS l ON l.id = lh.lead_id
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN lead_follow_up_history AS luh
          ON luh.id = (
            SELECT MAX(lfh_u.id)
            FROM lead_follow_up_history AS lfh_u
            WHERE lfh_u.lead_id = l.id AND lfh_u.is_updated = 1
          )
        LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id
        WHERE lh.is_updated = 0
          AND c.id IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM lead_follow_up_history AS newer
            WHERE newer.lead_id = lh.lead_id AND newer.id > lh.id
          )
          AND (
            (lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY))
            OR (lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY))
          )
      `;
      followupActionQuery = appendReassignedUserBranchRegion(
        followupActionQuery,
        followupActionParams,
      );

      // 4C. Open Leads Query (note: matches getPreSalesReportsCounts where user_ids filter is omitted for openLeadsCountQuery)
      const openLeadsParams = [overallStart, overallEnd];
      let openLeadsQuery = `
        SELECT
          DATE(l.created_date) AS report_date,
          COUNT(*) AS open_leads
        FROM lead_master AS l
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
        WHERE l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
          AND c.id IS NULL
          AND (
            (DATEDIFF(NOW(), COALESCE(l.re_assigned_date, l.created_date)) > 45 AND DATEDIFF(NOW(), l.next_follow_up_date) > 14)
            OR ls.name IN ('Dormant', 'Not Interested')
          )
      `;
      if (branch) {
        openLeadsQuery += ` AND aub.id = ?`;
        openLeadsParams.push(branch);
      }
      if (region) {
        openLeadsQuery += ` AND aur.id = ?`;
        openLeadsParams.push(region);
      }
      openLeadsQuery += ` GROUP BY report_date ORDER BY report_date`;

      // 4D. Combined Follow-up Summary + User/Branch/Region Follow-up Breakdown Query
      const followupsParams = [overallStart, overallEnd];
      let followupsQuery = `
        SELECT
          CAST(lf.next_follow_up_date AS DATE) AS report_date,
          aur.id AS region_id,
          aur.name AS region_name,
          aub.id AS branch_id,
          aub.name AS branch_name,
          l.assigned_to AS user_id,
          au.user_name AS user_name,
          COUNT(lf.id) AS total_followups,
          SUM(CASE WHEN lf.is_updated = 1 THEN 1 ELSE 0 END) AS follow_up_handled,
          SUM(CASE WHEN lf.is_updated = 0 THEN 1 ELSE 0 END) AS follow_up_unhandled
        FROM lead_follow_up_history AS lf
        INNER JOIN lead_master AS l ON l.id = lf.lead_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        WHERE c.id IS NULL
          AND CAST(lf.next_follow_up_date AS DATE) BETWEEN ? AND ?
      `;
      followupsQuery = appendReassignedUserBranchRegion(
        followupsQuery,
        followupsParams,
      );
      followupsQuery += `
        GROUP BY
          report_date,
          aur.id,
          aur.name,
          aub.id,
          aub.name,
          l.assigned_to,
          au.user_name
        ORDER BY
          report_date,
          aur.id,
          aub.id,
          l.assigned_to
      `;

      // 4E. Assigned & Awaiting Leads Query
      const assignParams = [overallStart, overallEnd];
      let assignQuery = `
        SELECT
          DATE(l.re_assigned_date) AS report_date,
          IFNULL(SUM(CASE WHEN l.is_reassigned = 1 THEN 1 ELSE 0 END), 0) AS assign_leads,
          IFNULL(SUM(CASE WHEN l.is_reassigned = 1 AND l.is_acknowledged = 0 THEN 1 ELSE 0 END), 0) AS awaiting_leads
        FROM lead_master AS l
        LEFT JOIN users AS u ON u.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = u.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        WHERE l.re_assigned_date >= ? AND l.re_assigned_date < DATE_ADD(?, INTERVAL 1 DAY)
      `;
      assignQuery = appendReassignedUserBranchRegion(assignQuery, assignParams);
      assignQuery += ` GROUP BY report_date ORDER BY report_date`;

      // 4F. Consigned Leads Query (matches l.consigned_id filter when user_ids provided)
      const consignedParams = [overallStart, overallEnd];
      let consignedQuery = `
        SELECT
          DATE(l.re_assigned_date) AS report_date,
          COUNT(*) AS consigned_leads
        FROM lead_master AS l
        LEFT JOIN users AS u ON u.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = u.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        WHERE l.consigned_id IS NOT NULL
          AND l.re_assigned_date >= ? AND l.re_assigned_date < DATE_ADD(?, INTERVAL 1 DAY)
      `;
      consignedQuery = appendReassignedUserBranchRegion(
        consignedQuery,
        consignedParams,
        { userCol: "l.consigned_id" },
      );
      consignedQuery += ` GROUP BY report_date ORDER BY report_date`;

      // 4G. User-wise Leads & Joinings Query
      const userWiseParams = [overallStart, overallEnd];
      let userWiseQuery = `
        SELECT
          DATE(l.created_date) AS report_date,
          aur.id AS region_id,
          aur.name AS region_name,
          aub.id AS branch_id,
          aub.name AS branch_name,
          l.assigned_to AS user_id,
          au.user_name AS user_name,
          COUNT(*) AS all_total,
          IFNULL(SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END), 0) AS joinings_total
        FROM lead_master AS l
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        WHERE l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
      `;
      userWiseQuery = appendReassignedUserBranchRegion(
        userWiseQuery,
        userWiseParams,
      );
      userWiseQuery += `
        GROUP BY
          report_date,
          aur.id,
          aur.name,
          aub.id,
          aub.name,
          l.assigned_to,
          au.user_name
        ORDER BY
          report_date,
          aur.id,
          aub.id,
          l.assigned_to
      `;

      // 4H. Zero-Count User Directory (runs ONCE instead of once per day/month)
      const userDirectoryParams = [];
      let userDirectoryQuery = `
        SELECT
          aur1.id AS region_id,
          aur1.name AS region_name,
          aub1.id AS branch_id,
          aub1.name AS branch_name,
          u.user_id,
          u.user_name
        FROM users AS u
        LEFT JOIN branches AS aub1 ON aub1.id = u.branch_id
        LEFT JOIN region AS aur1 ON aur1.id = aub1.region_id
        WHERE JSON_CONTAINS(u.roles, '{"role_id": 2}', '$') = 1
          AND u.is_active = 1
          AND (
            u.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
            OR u.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
            OR u.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
          )
      `;
      if (hasUserFilter) {
        userDirectoryQuery += ` AND u.user_id IN (${userPlaceholders})`;
        userDirectoryParams.push(...user_ids);
      }
      if (branch) {
        userDirectoryQuery += ` AND aub1.id = ?`;
        userDirectoryParams.push(branch);
      }
      if (region) {
        userDirectoryQuery += ` AND aur1.id = ?`;
        userDirectoryParams.push(region);
      }
      userDirectoryQuery += ` ORDER BY aur1.id, aub1.id, u.user_id`;

      // 4I. Active Lead Sources & Sub-Sources Master (runs ONCE)
      const sourceMasterQuery = `
        SELECT
          lt.id AS source_id,
          lt.name AS source_name,
          lsc.id AS sub_source_id,
          lsc.sub_category AS sub_source_name
        FROM lead_type AS lt
        LEFT JOIN lead_sub_category AS lsc
          ON lsc.category_id = lt.id
          AND lsc.is_active = 1
        WHERE lt.is_active = 1
        ORDER BY lt.id, lsc.id
      `;

      // 4J. Source & Sub-Source Wise Leads Query (Region -> Branch hierarchy)
      const sourceWiseParams = [overallStart, overallEnd];
      let sourceWiseQuery = `
        SELECT
          DATE(l.created_date) AS report_date,
          aur.id AS region_id,
          aur.name AS region_name,
          aub.id AS branch_id,
          aub.name AS branch_name,
          lt.id AS source_id,
          lsc.id AS sub_source_id,
          COUNT(*) AS leads_count
        FROM lead_master AS l
        INNER JOIN lead_type AS lt
          ON lt.id = l.lead_type_id
          AND lt.is_active = 1
        LEFT JOIN lead_sub_category AS lsc
          ON lsc.id = l.lead_sub_source
          AND lsc.category_id = lt.id
          AND lsc.is_active = 1
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        WHERE l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
      `;
      sourceWiseQuery = appendReassignedUserBranchRegion(
        sourceWiseQuery,
        sourceWiseParams,
      );
      sourceWiseQuery += `
        GROUP BY
          report_date,
          aur.id,
          aur.name,
          aub.id,
          aub.name,
          lt.id,
          lsc.id
        ORDER BY
          report_date,
          aur.id,
          aub.id,
          lt.id,
          lsc.id
      `;

      const [
        [createdBucketRows],
        [followupActionRows],
        [openLeadsRows],
        [followupsRows],
        [assignRows],
        [consignedRows],
        [userWiseRows],
        [userDirectoryRows],
        [sourceMasterRows],
        [sourceWiseRows],
      ] = await Promise.all([
        pool.query(createdBucketQuery, createdBucketParams),
        pool.query(followupActionQuery, followupActionParams),
        pool.query(openLeadsQuery, openLeadsParams),
        pool.query(followupsQuery, followupsParams),
        pool.query(assignQuery, assignParams),
        pool.query(consignedQuery, consignedParams),
        pool.query(userWiseQuery, userWiseParams),
        pool.query(userDirectoryQuery, userDirectoryParams),
        pool.query(sourceMasterQuery),
        pool.query(sourceWiseQuery, sourceWiseParams),
      ]);

      // -----------------------------------------
      // 5. ASSEMBLE PER-PERIOD REPORTS IN MEMORY
      // -----------------------------------------

      const emptyBucketAcc = () => ({
        all_leads: 0,
        valid_leads: 0,
        validated_leads: 0,
        need_screening: 0,
        junk_leads: 0,
        website_leads: 0,
        call: 0,
        direct: 0,
        live_chat: 0,
        website: 0,
        smo: 0,
        reference: 0,
        ivr: 0,
        branch: 0,
        enquiry_form: 0,
        whatsapp_website: 0,
        instant_form: 0,
        call_sub: 0,
        whatsapp_smo: 0,
        google_ads: 0,
        eligible_leads: 0,
        communicated_eligible_leads: 0,
        not_communicated_eligible_leads: 0,
        no_response_eligible_leads: 0,
        interested_leads: 0,
        super_hot: 0,
        hot: 0,
        warm: 0,
        cold: 0,
        dormant: 0,
        not_interested: 0,
        followup_leads: 0,
        sales_ready_leads: 0,
        highly_interested_leads: 0,
        followup_interested_leads: 0,
        exploring_leads: 0,
        not_responding_leads: 0,
        not_interested_leads: 0,
        joinings: 0,
        "acte.in": 0,
        "learnovita.com": 0,
        "acte.co.in": 0,
        "acte.courses": 0,
        "Google Ads": 0,
        "careerfast.in": 0,
        open_leads: 0,
        assign_leads: 0,
        awaiting_leads: 0,
        consigned_leads: 0,
      });

      const periodStateMap = new Map();
      periods.forEach((p) => {
        periodStateMap.set(p.key, {
          bucket: emptyBucketAcc(),
          userWiseRows: [],
          followupsRows: [],
          sourceWiseRows: [],
        });
      });

      const BUCKET_NUMERIC_KEYS = Object.keys(emptyBucketAcc()).filter(
        (k) =>
          ![
            "followup_leads",
            "sales_ready_leads",
            "highly_interested_leads",
            "followup_interested_leads",
            "exploring_leads",
            "not_responding_leads",
            "not_interested_leads",
            "open_leads",
            "assign_leads",
            "awaiting_leads",
            "consigned_leads",
          ].includes(k),
      );

      createdBucketRows.forEach((row) => {
        const pKey = findPeriodForDate(toDateKey(row.report_date));
        const st = periodStateMap.get(pKey);
        if (!st) return;
        BUCKET_NUMERIC_KEYS.forEach((k) => {
          st.bucket[k] += Number(row[k] || 0);
        });
      });

      followupActionRows.forEach((row) => {
        const nfDate = toDateKey(row.nf_date);
        const tfDate = toDateKey(row.tf_date);
        const actionName = row.ula_name;

        periods.forEach((p) => {
          const matchesNf =
            nfDate && nfDate >= p.start_date && nfDate <= p.end_date;
          const matchesTf =
            tfDate && tfDate >= p.start_date && tfDate <= p.end_date;
          if (!matchesNf && !matchesTf) return;

          const st = periodStateMap.get(p.key);
          st.bucket.followup_leads += 1;
          if (actionName === "Sales Ready") st.bucket.sales_ready_leads += 1;
          else if (actionName === "Highly Interested")
            st.bucket.highly_interested_leads += 1;
          else if (actionName === "Interested")
            st.bucket.followup_interested_leads += 1;
          else if (actionName === "Exploring") st.bucket.exploring_leads += 1;
          else if (actionName === "Not Responding")
            st.bucket.not_responding_leads += 1;
          else if (actionName === "Not Interested")
            st.bucket.not_interested_leads += 1;
        });
      });

      openLeadsRows.forEach((row) => {
        const pKey = findPeriodForDate(toDateKey(row.report_date));
        const st = periodStateMap.get(pKey);
        if (st) st.bucket.open_leads += Number(row.open_leads || 0);
      });

      assignRows.forEach((row) => {
        const pKey = findPeriodForDate(toDateKey(row.report_date));
        const st = periodStateMap.get(pKey);
        if (st) {
          st.bucket.assign_leads += Number(row.assign_leads || 0);
          st.bucket.awaiting_leads += Number(row.awaiting_leads || 0);
        }
      });

      consignedRows.forEach((row) => {
        const pKey = findPeriodForDate(toDateKey(row.report_date));
        const st = periodStateMap.get(pKey);
        if (st) st.bucket.consigned_leads += Number(row.consigned_leads || 0);
      });

      userWiseRows.forEach((row) => {
        const pKey = findPeriodForDate(toDateKey(row.report_date));
        const st = periodStateMap.get(pKey);
        if (st) st.userWiseRows.push(row);
      });

      followupsRows.forEach((row) => {
        const pKey = findPeriodForDate(toDateKey(row.report_date));
        const st = periodStateMap.get(pKey);
        if (st) st.followupsRows.push(row);
      });

      sourceWiseRows.forEach((row) => {
        const pKey = findPeriodForDate(toDateKey(row.report_date));
        const st = periodStateMap.get(pKey);
        if (st) st.sourceWiseRows.push(row);
      });

      const sourceTemplateMap = new Map();
      for (const row of sourceMasterRows) {
        const sourceId = Number(row.source_id);
        if (!sourceTemplateMap.has(sourceId)) {
          sourceTemplateMap.set(sourceId, {
            source_id: sourceId,
            source_name: row.source_name,
            sub_sources: [],
          });
        }
        if (row.sub_source_id != null) {
          sourceTemplateMap.get(sourceId).sub_sources.push({
            sub_source_id: Number(row.sub_source_id),
            sub_source_name: row.sub_source_name,
          });
        }
      }
      const sourceTemplates = [...sourceTemplateMap.values()];

      const createSourceTracker = () => {
        const sourceMap = new Map();
        for (const tpl of sourceTemplates) {
          const subSourceMap = new Map();
          for (const sub of tpl.sub_sources) {
            subSourceMap.set(sub.sub_source_id, {
              sub_source_id: sub.sub_source_id,
              sub_source_name: sub.sub_source_name,
              leads_count: 0,
            });
          }
          sourceMap.set(tpl.source_id, {
            source_id: tpl.source_id,
            source_name: tpl.source_name,
            leads_count: 0,
            subSourceMap,
          });
        }
        return sourceMap;
      };

      const incrementSourceTracker = (
        sourceMap,
        sourceId,
        subSourceId,
        count,
      ) => {
        const sourceItem = sourceMap.get(sourceId);
        if (!sourceItem) return;
        sourceItem.leads_count += count;
        if (subSourceId != null) {
          const subItem = sourceItem.subSourceMap.get(subSourceId);
          if (subItem) {
            subItem.leads_count += count;
          }
        }
      };

      const serializeSourceTracker = (sourceMap) =>
        [...sourceMap.values()].map(({ subSourceMap, ...sourceRest }) => ({
          ...sourceRest,
          sub_sources: [...subSourceMap.values()],
        }));

      const buildPeriodHierarchy = (pUserRows, pFollowupRows, pSourceRows) => {
        const hierarchyRows = [
          ...userDirectoryRows.map((row) => ({
            ...row,
            all_total: 0,
            joinings_total: 0,
          })),
          ...pUserRows,
        ];

        const buildUserWiseHierarchy = (countKey) => {
          const regionMap = new Map();
          for (const row of hierarchyRows) {
            const regionKey = row.region_id ?? "null";
            const branchKey = row.branch_id ?? "null";
            if (!regionMap.has(regionKey)) {
              regionMap.set(regionKey, {
                region_id: row.region_id,
                region_name: row.region_name,
                total: 0,
                branches: [],
                branchMap: new Map(),
              });
            }
            const regionData = regionMap.get(regionKey);
            if (!regionData.branchMap.has(branchKey)) {
              const branchData = {
                branch_id: row.branch_id,
                branch_name: row.branch_name,
                leads_count: 0,
                users: [],
                userMap: new Map(),
              };
              regionData.branchMap.set(branchKey, branchData);
              regionData.branches.push(branchData);
            }
            const branchData = regionData.branchMap.get(branchKey);
            const userKey = row.user_id;
            if (!branchData.userMap.has(userKey)) {
              const userData = {
                user_id: row.user_id,
                user_name: row.user_name,
                leads_count: 0,
              };
              branchData.userMap.set(userKey, userData);
              branchData.users.push(userData);
            }
            const userData = branchData.userMap.get(userKey);
            const count = Number(row[countKey] || 0);
            userData.leads_count += count;
            branchData.leads_count += count;
            regionData.total += count;
          }

          return {
            total: [...regionMap.values()].reduce(
              (sum, reg) => sum + reg.total,
              0,
            ),
            user_leads_counts: [...regionMap.values()].map((reg) => {
              const { branchMap, ...regionResult } = reg;
              return {
                ...regionResult,
                branches: reg.branches.map((br) => {
                  const { userMap, ...branchResult } = br;
                  return branchResult;
                }),
              };
            }),
          };
        };

        const followupsHierarchyRows = [
          ...userDirectoryRows.map((row) => ({
            ...row,
            total_followups: 0,
            follow_up_handled: 0,
            follow_up_unhandled: 0,
          })),
          ...pFollowupRows,
        ];

        const fRegionMap = new Map();
        for (const row of followupsHierarchyRows) {
          const regionKey = row.region_id ?? "null";
          const branchKey = row.branch_id ?? "null";
          const userKey = row.user_id ?? "null";

          if (!fRegionMap.has(regionKey)) {
            fRegionMap.set(regionKey, {
              region_id: row.region_id,
              region_name: row.region_name,
              total_followups: 0,
              follow_up_handled: 0,
              follow_up_unhandled: 0,
              branches: [],
              branchMap: new Map(),
            });
          }
          const regionData = fRegionMap.get(regionKey);
          if (!regionData.branchMap.has(branchKey)) {
            const branchData = {
              branch_id: row.branch_id,
              branch_name: row.branch_name,
              total_followups: 0,
              follow_up_handled: 0,
              follow_up_unhandled: 0,
              users: [],
              userMap: new Map(),
            };
            regionData.branchMap.set(branchKey, branchData);
            regionData.branches.push(branchData);
          }
          const branchData = regionData.branchMap.get(branchKey);
          if (!branchData.userMap.has(userKey)) {
            const userData = {
              user_id: row.user_id,
              user_name: row.user_name,
              total_followups: 0,
              follow_up_handled: 0,
              follow_up_unhandled: 0,
            };
            branchData.userMap.set(userKey, userData);
            branchData.users.push(userData);
          }
          const userData = branchData.userMap.get(userKey);
          const totalFollowups = Number(row.total_followups || 0);
          const handled = Number(row.follow_up_handled || 0);
          const unhandled = Number(row.follow_up_unhandled || 0);

          userData.total_followups += totalFollowups;
          userData.follow_up_handled += handled;
          userData.follow_up_unhandled += unhandled;
          branchData.total_followups += totalFollowups;
          branchData.follow_up_handled += handled;
          branchData.follow_up_unhandled += unhandled;
          regionData.total_followups += totalFollowups;
          regionData.follow_up_handled += handled;
          regionData.follow_up_unhandled += unhandled;
        }

        const fUserLeadsCounts = [...fRegionMap.values()].map((reg) => {
          const { branchMap, ...regionResult } = reg;
          return {
            ...regionResult,
            branches: reg.branches.map((br) => {
              const { userMap, ...branchResult } = br;
              return branchResult;
            }),
          };
        });

        let sumTotalFollowups = 0;
        let sumHandledFollowups = 0;
        let sumUnhandledFollowups = 0;
        pFollowupRows.forEach((row) => {
          sumTotalFollowups += Number(row.total_followups || 0);
          sumHandledFollowups += Number(row.follow_up_handled || 0);
          sumUnhandledFollowups += Number(row.follow_up_unhandled || 0);
        });

        const sRegionMap = new Map();
        const overallSourceTracker = createSourceTracker();
        let overallSourceTotal = 0;

        const ensureSourceHierarchyNodes = (row) => {
          const regionKey = row.region_id ?? "null";
          const branchKey = row.branch_id ?? "null";

          if (!sRegionMap.has(regionKey)) {
            sRegionMap.set(regionKey, {
              region_id: row.region_id,
              region_name: row.region_name,
              total: 0,
              sourceTracker: createSourceTracker(),
              branches: [],
              branchMap: new Map(),
            });
          }

          const regionData = sRegionMap.get(regionKey);

          if (!regionData.branchMap.has(branchKey)) {
            const branchData = {
              branch_id: row.branch_id,
              branch_name: row.branch_name,
              leads_count: 0,
              sourceTracker: createSourceTracker(),
            };

            regionData.branchMap.set(branchKey, branchData);
            regionData.branches.push(branchData);
          }

          const branchData = regionData.branchMap.get(branchKey);
          return { regionData, branchData };
        };

        for (const row of userDirectoryRows) {
          ensureSourceHierarchyNodes(row);
        }

        for (const row of pSourceRows) {
          const { regionData, branchData } = ensureSourceHierarchyNodes(row);
          const count = Number(row.leads_count || 0);
          const sourceId = Number(row.source_id);
          const subSourceId =
            row.sub_source_id != null ? Number(row.sub_source_id) : null;

          overallSourceTotal += count;
          regionData.total += count;
          branchData.leads_count += count;

          incrementSourceTracker(
            overallSourceTracker,
            sourceId,
            subSourceId,
            count,
          );
          incrementSourceTracker(
            regionData.sourceTracker,
            sourceId,
            subSourceId,
            count,
          );
          incrementSourceTracker(
            branchData.sourceTracker,
            sourceId,
            subSourceId,
            count,
          );
        }

        return {
          all_new: buildUserWiseHierarchy("all_total"),
          joinings_new: buildUserWiseHierarchy("joinings_total"),
          followup_leads_new: {
            total_followups: fUserLeadsCounts.reduce(
              (s, reg) => s + reg.total_followups,
              0,
            ),
            follow_up_handled: fUserLeadsCounts.reduce(
              (s, reg) => s + reg.follow_up_handled,
              0,
            ),
            follow_up_unhandled: fUserLeadsCounts.reduce(
              (s, reg) => s + reg.follow_up_unhandled,
              0,
            ),
            user_leads_counts: fUserLeadsCounts,
          },
          source_counts_new: {
            total: overallSourceTotal,
            OverAllSourcesAndsubSources:
              serializeSourceTracker(overallSourceTracker),
            regionAndbranchWise_leads_counts: [...sRegionMap.values()].map(
              (regionItem) => ({
                region_id: regionItem.region_id,
                region_name: regionItem.region_name,
                total: regionItem.total,
                sources: serializeSourceTracker(regionItem.sourceTracker),
                branches: regionItem.branches.map((branchItem) => ({
                  branch_id: branchItem.branch_id,
                  branch_name: branchItem.branch_name,
                  leads_count: branchItem.leads_count,
                  sources: serializeSourceTracker(branchItem.sourceTracker),
                })),
              }),
            ),
          },
          followup_totals: {
            total_followups: sumTotalFollowups,
            follow_up_handled: sumHandledFollowups,
            follow_up_unhandled: sumUnhandledFollowups,
          },
        };
      };

      const buildPeriodReport = (period) => {
        const st = periodStateMap.get(period.key);
        const b = st.bucket;
        const {
          all_new,
          joinings_new,
          followup_leads_new,
          source_counts_new,
          followup_totals,
        } = buildPeriodHierarchy(
          st.userWiseRows,
          st.followupsRows,
          st.sourceWiseRows,
        );

        const totalDays =
          Math.floor(
            (new Date(`${period.end_date}T00:00:00Z`) -
              new Date(`${period.start_date}T00:00:00Z`)) /
              (1000 * 60 * 60 * 24),
          ) + 1;

        const totalLeads = b.all_leads;
        const fTot = followup_totals.total_followups;
        const fHandled = followup_totals.follow_up_handled;
        const fPct =
          fTot > 0 ? Number(((fHandled / fTot) * 100).toFixed(2)) : 0;

        const baseReport = {
          bucket_counts: {
            all: b.all_leads,
            website_leads: b.website_leads,
            valid_leads: b.valid_leads,
            eligible_leads: b.eligible_leads,
            interested_leads: b.interested_leads,
            followup_leads: b.followup_leads,
            joinings: b.joinings,
            open_leads: b.open_leads,
          },
          all_new,
          joinings_new,
          followup_leads_new,
          source_counts_new,
          source_counts: {
            call: b.call,
            direct: b.direct,
            live_chat: b.live_chat,
            website: b.website,
            smo: b.smo,
            reference: b.reference,
          },
          sub_source_counts: {
            ivr: b.ivr,
            branch: b.branch,
            enquiry_form: b.enquiry_form,
            whatsapp_website: b.whatsapp_website,
            instant_form: b.instant_form,
            call: b.call_sub,
            whatsapp_smo: b.whatsapp_smo,
            google_ads: b.google_ads,
          },
          domain_origins: {
            "acte.in": b["acte.in"],
            "learnovita.com": b["learnovita.com"],
            "acte.co.in": b["acte.co.in"],
            "acte.courses": b["acte.courses"],
            "Google Ads": b["Google Ads"],
            "careerfast.in": b["careerfast.in"],
          },
          valid_lead_actions: {
            validated: b.validated_leads,
            need_screening: b.need_screening,
            junk: b.junk_leads,
          },
          eligible_lead_actions: {
            communicated: b.communicated_eligible_leads,
            not_communicated: b.not_communicated_eligible_leads,
            no_response: b.no_response_eligible_leads,
          },
          interested_lead_actions: {
            all: b.interested_leads,
            super_hot: b.super_hot,
            hot: b.hot,
            warm: b.warm,
            cold: b.cold,
            dormant: b.dormant,
            not_interested: b.not_interested,
          },
          followup_actions: {
            sales_ready_leads: b.sales_ready_leads,
            highly_interested_leads: b.highly_interested_leads,
            interested_leads: b.followup_interested_leads,
            exploring_leads: b.exploring_leads,
            not_responding_leads: b.not_responding_leads,
            not_interested_leads: b.not_interested_leads,
          },
          followup_leads: {
            total_followups: fTot,
            follow_up_handled: fHandled,
            follow_up_unhandled: followup_totals.follow_up_unhandled,
            follow_up_percentage: fPct,
          },
          assign_leads_counts: {
            assign_leads: b.assign_leads,
            awaiting_leads: b.awaiting_leads,
            consigned_leads: b.consigned_leads,
          },
          average: {
            all: totalDays
              ? Number((b.all_leads / totalDays).toFixed(2))
              : null,
            open_leads: totalDays
              ? Number((b.open_leads / totalDays).toFixed(2))
              : null,
            website_leads: totalDays
              ? Number((b.website_leads / totalDays).toFixed(2))
              : null,
            assign_leads: totalDays
              ? Number((b.assign_leads / totalDays).toFixed(2))
              : null,
          },
          percentage: {
            valid_leads: totalLeads
              ? Number(((b.valid_leads / totalLeads) * 100).toFixed(2))
              : 0,
            eligible_leads: totalLeads
              ? Number(((b.eligible_leads / totalLeads) * 100).toFixed(2))
              : 0,
            interested_leads: totalLeads
              ? Number(((b.interested_leads / totalLeads) * 100).toFixed(2))
              : 0,
            joinings: totalLeads
              ? Number(((b.joinings / totalLeads) * 100).toFixed(2))
              : 0,
          },
        };

        return reportType === "day"
          ? { date: period.date, ...baseReport }
          : {
              month: period.month,
              start_date: period.start_date,
              end_date: period.end_date,
              ...baseReport,
            };
      };

      const reportsList = periods.map(buildPeriodReport);

      return reportType === "day"
        ? { date_wise_reports: reportsList }
        : { month_wise_reports: reportsList };
    } catch (error) {
      console.error("getPreSalesDetailsReportsCounts Error:", error);

      throw new Error(error.message);
    }
  },

  getAdmissionsReportsCounts: async (
    start_date,
    end_date,
    user_ids,
    branch,
    region,
    mode_of_class,
  ) => {
    try {
      const bucketCountQueryParams = [];
      const leadcountsQueryparams = [];
      const courseParms = [];
      const courseCompany = [];

      let dateFilterAll = "1 = 1";

      if (start_date && end_date) {
        dateFilterAll = ` COALESCE(c.date_of_joining, c.created_date) >= ? AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
      }

      let bucketCountQuery = `SELECT 
       COUNT(CASE
    WHEN ${dateFilterAll} THEN 1
END) AS total_count,
  
         SUM(CASE WHEN cm.name = 'Online' AND ${dateFilterAll} THEN 1 ELSE 0 END) AS online_mode,
         SUM(CASE WHEN cm.name = 'Classroom' AND ${dateFilterAll} THEN 1 ELSE 0 END) AS classroom_mode,
          
          IFNULL(SUM(CASE WHEN l.lead_type_id = 1 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as 'call',
          IFNULL(SUM(CASE WHEN l.lead_type_id = 2 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as direct,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 3 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as live_chat,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 4 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as website,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 5 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as smo,
          IFNULL(SUM(CASE WHEN l.lead_type_id = 6 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as reference,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 1 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as ivr,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 2 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as branch,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 3 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as enquiry_form,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 4 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as whatsapp_website,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 5 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as instant_form,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 6 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as 'call_sub',
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 7 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as whatsapp_smo,
          IFNULL(SUM(CASE WHEN l.lead_sub_source = 8 AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as google_ads,

          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.in' AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as 'acte.in',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'learnovita.com' AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as 'learnovita.com',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.co.in' AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as 'acte.co.in',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.courses' AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as 'acte.courses',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'Google Ads' AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as 'Google Ads',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'careerfast.in' AND ${dateFilterAll} THEN 1 ELSE 0 END), 0) as 'careerfast.in'

        FROM
                            customers AS c
                        INNER JOIN technologies AS t ON
                            t.id = c.enrolled_course
                        INNER JOIN lead_master AS l ON
                            l.id = c.lead_id
                        LEFT JOIN users AS su ON
                            su.user_id = l.assigned_to
                        LEFT JOIN class_mode AS cm ON
                            c.mode_of_class = cm.id
                        LEFT JOIN branches AS b ON
                            su.branch_id = b.id
                        LEFT JOIN region AS r ON
                        b.region_id = r.id
                                 LEFT JOIN (
    SELECT
        MAX(id) AS trainer_map_id,
        customer_id
    FROM trainer_mapping
    GROUP BY customer_id
) AS latest_map
    ON latest_map.customer_id = c.id
    LEFT JOIN trainer_mapping AS map
    ON map.id = latest_map.trainer_map_id
    LEFT JOIN trainer AS tr
    ON tr.id = map.trainer_id
    LEFT JOIN (
    SELECT
        MAX(ticket_id) AS max_ticket_id,
        raised_by_id
    FROM tickets
    where raised_by_role in ('Student', 'Customer') 
    GROUP BY raised_by_id
) AS latest_tickets on latest_tickets.raised_by_id = c.id
LEFT JOIN tickets as ti on ti.ticket_id = latest_tickets.max_ticket_id
                        WHERE 1 = 1`;

      if (start_date && end_date) {
        const placeholderPairs =
          (bucketCountQuery.match(/\?/g) || []).length / 2;
        for (let i = 0; i < placeholderPairs; i++) {
          bucketCountQueryParams.push(start_date, end_date);
        }
      }

      let leadcountsQuery = `SELECT 
          count(l.id) as all_leads
        
        FROM lead_master AS l
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        left join branches as brss on brss.id = l.assigned_branch_id
        left join region as regn on regn.id = brss.region_id
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN (
          SELECT lead_id, MAX(id) AS max_id, MAX(CASE WHEN is_updated = 1 THEN id END) AS max_updated_id
          FROM lead_follow_up_history 
          GROUP BY lead_id
        ) AS max_lh ON max_lh.lead_id = l.id
        LEFT JOIN lead_follow_up_history AS lh ON lh.id = max_lh.max_id
        LEFT JOIN lead_follow_up_history AS luh ON luh.id = max_lh.max_updated_id
        LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id
        LEFT JOIN communication_master AS cm ON luh.communication_status = cm.id
        LEFT JOIN contact_mode AS cm1 ON luh.contact_mode = cm1.id
        LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
        LEFT JOIN technologies AS pt ON pt.id = l.primary_course_id
        WHERE 1 = 1`;

      let courseQuery = `SELECT
    t.id AS course_id,
    t.name AS course_name,
    COUNT(DISTINCT c.id) AS customer_count
FROM customers AS c
INNER JOIN technologies AS t
    ON t.id = c.enrolled_course
INNER JOIN lead_master AS l
    ON l.id = c.lead_id
 LEFT JOIN class_mode AS cm ON
                            c.mode_of_class = cm.id
                        LEFT JOIN users AS su ON
                            su.user_id = l.assigned_to
                        LEFT JOIN branches AS b ON
                            su.branch_id = b.id
                        LEFT JOIN region AS r ON
                        b.region_id = r.id 
where 1 = 1`;

      let courseQueryCompany = `SELECT
    t.id AS course_id,
    t.name AS course_name,
    COUNT(DISTINCT c.id) AS customer_count
FROM customers AS c
INNER JOIN technologies AS t
    ON t.id = c.enrolled_course
INNER JOIN lead_master AS l
    ON l.id = c.lead_id
 LEFT JOIN class_mode AS cm ON
                            c.mode_of_class = cm.id
                        LEFT JOIN users AS su ON
                            su.user_id = l.assigned_to
                        LEFT JOIN branches AS b ON
                            su.branch_id = b.id
                        LEFT JOIN region AS r ON
                        b.region_id = r.id 
where 1 = 1`;

      // Handle user_ids parameter for both queries

      if (start_date && end_date) {
        leadcountsQuery += ` AND l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)`;

        leadcountsQueryparams.push(start_date, end_date);
      }

      if (start_date && end_date) {
        courseQuery += ` and COALESCE(c.date_of_joining, c.created_date) >= ? AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
        courseQueryCompany += ` and COALESCE(c.date_of_joining, c.created_date) >= ? AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
        courseParms.push(start_date, end_date);
        courseCompany.push(start_date, end_date);
      }

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          bucketCountQuery += ` AND l.assigned_to IN (${placeholders})`;
          courseQuery += ` AND l.assigned_to IN (${placeholders})`;
          leadcountsQuery += ` AND l.assigned_to IN (${placeholders}) AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`;

          bucketCountQueryParams.push(...user_ids);
          courseParms.push(...user_ids);
          leadcountsQueryparams.push(...user_ids);
        }
      }

      if (branch) {
        bucketCountQuery += ` AND b.id = ?`;
        courseQuery += ` AND b.id = ?`;
        leadcountsQuery += ` AND l.assigned_branch_id = ?`;

        bucketCountQueryParams.push(branch);
        courseParms.push(branch);
        leadcountsQueryparams.push(branch);
      }

      if (region) {
        bucketCountQuery += ` AND r.id = ?`;
        courseQuery += ` AND r.id = ?`;
        leadcountsQuery += ` AND regn.id = ?`;

        bucketCountQueryParams.push(region);
        courseParms.push(region);
        leadcountsQueryparams.push(region);
      }
      if (mode_of_class) {
        bucketCountQuery += ` AND cm.name = ?`;
        courseQuery += ` AND cm.name = ?`;

        bucketCountQueryParams.push(mode_of_class);
        courseParms.push(mode_of_class);
      }

      courseQuery += `
    GROUP BY
    t.id,
    t.name
ORDER BY
    customer_count DESC
LIMIT 10`;

      courseQueryCompany += `
    GROUP BY
    t.id,
    t.name
ORDER BY
    customer_count DESC
LIMIT 10`;

      const userCustomerCountParams = [];
      const selectedUserIds = Array.isArray(user_ids) ? user_ids : [];

      let userCustomerCountQuery = `
    SELECT
        CASE
            WHEN su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                THEN 'Chennai'
            WHEN su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                THEN 'Bangalore'
            WHEN su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
                THEN 'Hub'
        END AS region_name,

        r.id AS region_id,
        b.id AS branch_id,
        b.name AS branch_name,
        su.user_id AS user_id,
        su.view_user_id AS view_user_id,
        su.user_name AS user_name,

        COUNT(DISTINCT c.id) AS customer_count

    FROM users AS su

    LEFT JOIN branches AS b
        ON b.id = su.branch_id

    LEFT JOIN region AS r
        ON r.id = b.region_id

    LEFT JOIN lead_master AS l
        ON l.assigned_to = su.user_id

    LEFT JOIN customers AS c
        ON c.lead_id = l.id

        ${
          start_date && end_date
            ? `AND COALESCE(c.date_of_joining, c.created_date) >= ?
               AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`
            : ""
        }

        ${
          mode_of_class
            ? `AND c.mode_of_class = (
                  SELECT id
                  FROM class_mode
                  WHERE name = ?
              )`
            : ""
        }

    WHERE
        JSON_CONTAINS(
            su.roles,
            '{"role_id": 2}',
            '$'
        ) = 1
        AND su.is_active = 1
`;

      if (start_date && end_date) {
        userCustomerCountParams.push(start_date, end_date);
      }

      if (mode_of_class) {
        userCustomerCountParams.push(mode_of_class);
      }

      if (selectedUserIds.length > 0) {
        userCustomerCountQuery += `
    AND su.user_id IN (${selectedUserIds.map(() => "?").join(",")})
  `;
        userCustomerCountParams.push(...selectedUserIds);
      }

      if (branch) {
        userCustomerCountQuery += ` AND b.id = ?`;
        userCustomerCountParams.push(branch);
      }

      if (region) {
        userCustomerCountQuery += ` AND r.id = ?`;
        userCustomerCountParams.push(region);
      }

      userCustomerCountQuery += `
    AND (
        su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
        OR su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
        OR su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
    )

    GROUP BY
        region_name,
        r.id,
        b.id,
        b.name,
        su.user_id,
        su.view_user_id,
        su.user_name

    ORDER BY
        region_name,
        b.id,
        su.user_id
`;

      const [
        bucketRes,
        leadsCounts,
        course,
        courseCompanys,
        userCustomerCountRes,
      ] = await Promise.all([
        pool.query(bucketCountQuery, bucketCountQueryParams),
        pool.query(leadcountsQuery, leadcountsQueryparams),
        pool.query(courseQuery, courseParms),
        pool.query(courseQueryCompany, courseCompany),
        pool.query(userCustomerCountQuery, userCustomerCountParams),
      ]);

      const admissionRow = bucketRes[0]?.[0] || {};
      const leadsCountRow = leadsCounts[0]?.[0] || {};
      const courseResult = course[0] || [];
      const courseCompanysResult = courseCompanys[0] || [];
      const userCustomerCountResult = userCustomerCountRes[0] || [];

      const regionMap = {};

      userCustomerCountResult.forEach((item) => {
        const regionKey = item.region_name;

        if (!regionMap[regionKey]) {
          regionMap[regionKey] = {
            region: regionKey,
            region_id: item.region_id,
            total_count: 0,
            branches: {},
          };
        }

        const regionData = regionMap[regionKey];

        const branchKey = item.branch_id ?? "no_branch";

        if (!regionData.branches[branchKey]) {
          regionData.branches[branchKey] = {
            branch_id: item.branch_id,
            branch_name: item.branch_name,
            total_count: 0,
            users: [],
          };
        }

        const branchData = regionData.branches[branchKey];

        const count = Number(item.customer_count);

        branchData.users.push({
          user_id: item.user_id,
          view_user_id: item.view_user_id,
          user_name: item.user_name,
          customer_count: count,
        });

        branchData.total_count += count;
        regionData.total_count += count;
      });

      const user_customer_counts = Object.values(regionMap).map((region) => ({
        ...region,
        branches: Object.values(region.branches),
      }));

      const admission = {
        total_count: parseInt(admissionRow.total_count || 0),
        online_mode: parseInt(admissionRow.online_mode || 0),
        classroom_mode: parseInt(admissionRow.classroom_mode || 0),
      };

      const sources = {
        direct: parseInt(admissionRow.direct || 0),
        website: parseInt(admissionRow.website || 0),
        reference: parseInt(admissionRow.reference || 0),
        smo: parseInt(admissionRow.smo || 0),
        call: parseInt(admissionRow.call || 0),
        live_chat: parseInt(admissionRow.live_chat || 0),
      };

      const sub_sources = {
        branch: parseInt(admissionRow.branch || 0),
        instant_form: parseInt(admissionRow.instant_form || 0),
        call_sub: parseInt(admissionRow.call_sub || 0),
        whatsapp_smo: parseInt(admissionRow.whatsapp_smo || 0),
        enquiry_form: parseInt(admissionRow.enquiry_form || 0),
        ivr: parseInt(admissionRow.ivr || 0),
        whatsapp_website: parseInt(admissionRow.whatsapp_website || 0),
        google_ads: parseInt(admissionRow.google_ads || 0),
      };

      const domain_origins = {
        "acte.in": parseInt(admissionRow["acte.in"] || 0),
        "learnovita.com": parseInt(admissionRow["learnovita.com"] || 0),
        "acte.co.in": parseInt(admissionRow["acte.co.in"] || 0),
        "acte.courses": parseInt(admissionRow["acte.courses"] || 0),
        "Google Ads": parseInt(admissionRow["Google Ads"] || 0),
        "careerfast.in": parseInt(admissionRow["careerfast.in"] || 0),
      };

      const leadsCount = {
        all_leads: parseInt(leadsCountRow.all_leads || 0),
      };

      return {
        admission,
        sources,
        sub_sources,
        domain_origins,
        leadsCount,
        courseResult,
        companies_top_10_courses: courseCompanysResult,
        region_branches_usersCounts: user_customer_counts,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getAdmissionsDetailsReportsCounts: async (
    start_date,
    end_date,
    user_ids,
    branch,
    region,
    mode_of_class,
    date_type,
  ) => {
    try {
      if (!start_date || !end_date) {
        throw new Error("start_date and end_date are required");
      }

      if (String(date_type).trim().toLowerCase() === "month") {
        const startDate = new Date(`${start_date}T00:00:00.000Z`);
        const endDate = new Date(`${end_date}T00:00:00.000Z`);

        if (
          isNaN(startDate.getTime()) ||
          isNaN(endDate.getTime()) ||
          startDate > endDate
        ) {
          throw new Error("Invalid date range");
        }

        const formatDate = (date) => date.toISOString().slice(0, 10);

        // -----------------------------------------
        // CUSTOM MONTH: 26TH TO 25TH
        // -----------------------------------------

        const getMonthPeriod = (date) => {
          const d = new Date(date);

          let periodStart;
          let periodEnd;

          if (d.getUTCDate() >= 26) {
            periodStart = new Date(
              Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 26),
            );

            periodEnd = new Date(
              Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 25),
            );
          } else {
            periodStart = new Date(
              Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 26),
            );

            periodEnd = new Date(
              Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 25),
            );
          }

          return {
            start_date: formatDate(periodStart),
            end_date: formatDate(periodEnd),

            month: periodEnd.toLocaleString("en-US", {
              month: "long",
              timeZone: "UTC",
            }),

            year: periodEnd.getUTCFullYear(),

            startDateObject: periodStart,
          };
        };

        const firstPeriod = getMonthPeriod(startDate);
        const lastPeriod = getMonthPeriod(endDate);

        const monthlyPeriods = [];

        let currentPeriod = new Date(firstPeriod.startDateObject);

        // -----------------------------------------
        // GENERATE MONTH PERIODS
        // -----------------------------------------

        while (currentPeriod <= lastPeriod.startDateObject) {
          const period = getMonthPeriod(currentPeriod);

          monthlyPeriods.push({
            start_date: period.start_date,
            end_date: period.end_date,
            month: period.month,
            year: period.year,
          });

          currentPeriod = new Date(
            Date.UTC(
              currentPeriod.getUTCFullYear(),
              currentPeriod.getUTCMonth() + 1,
              26,
            ),
          );
        }

        // -----------------------------------------
        // CALCULATE EACH MONTH SEPARATELY
        // EXISTING AGGREGATE API LOGIC
        // -----------------------------------------

        const monthlyReports = await Promise.all(
          monthlyPeriods.map(async (period) => {
            const report = await ReportModel.getAdmissionsReportsCounts(
              period.start_date,
              period.end_date,
              user_ids,
              branch,
              region,
              mode_of_class,
            );

            return {
              month: period.month,
              year: period.year,

              start_date: period.start_date,
              end_date: period.end_date,

              ...report,
            };
          }),
        );

        return {
          month_wise_reports: monthlyReports,
        };
      }

      const startDate = new Date(`${start_date}T00:00:00.000Z`);
      const endDate = new Date(`${end_date}T00:00:00.000Z`);

      if (
        isNaN(startDate.getTime()) ||
        isNaN(endDate.getTime()) ||
        startDate > endDate
      ) {
        throw new Error("Invalid date range");
      }

      // -----------------------------------------
      // DATE GENERATION
      // -----------------------------------------

      const dates = [];
      const currentDate = new Date(startDate);

      while (currentDate <= endDate) {
        dates.push(currentDate.toISOString().slice(0, 10));
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
      }

      // -----------------------------------------
      // COMMON HELPERS
      // -----------------------------------------

      const getDateKey = (value) => {
        if (!value) return null;
        return value instanceof Date
          ? value.toISOString().slice(0, 10)
          : String(value).slice(0, 10);
      };

      const toCount = (value) => Number(value || 0);

      const getDateMap = (rows) => {
        const map = new Map();

        rows.forEach((row) => {
          const date = getDateKey(row.report_date);
          if (date) map.set(date, row);
        });

        return map;
      };

      const getGroupedDateMap = (rows) => {
        const map = new Map();

        rows.forEach((row) => {
          const date = getDateKey(row.report_date);

          if (!date) return;

          if (!map.has(date)) {
            map.set(date, []);
          }

          map.get(date).push(row);
        });

        return map;
      };

      // -----------------------------------------
      // COMMON DATE FILTER
      // -----------------------------------------

      const joiningDateCondition = `
      DATE(COALESCE(c.date_of_joining, c.created_date))
      BETWEEN ? AND ?
    `;

      const invoiceDateCondition = `
      CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?
    `;

      // -----------------------------------------
      // 1. ADMISSION BUCKET QUERY
      // Same joins, conditions and calculations
      // -----------------------------------------

      let bucketCountQuery = `
      SELECT
        DATE(COALESCE(c.date_of_joining, c.created_date)) AS report_date,

        COUNT(*) AS total_count,

        SUM(CASE WHEN cm.name = 'Online' THEN 1 ELSE 0 END) AS online_mode,

        SUM(CASE WHEN cm.name = 'Classroom' THEN 1 ELSE 0 END) AS classroom_mode,

        IFNULL(SUM(CASE WHEN l.lead_type_id = 1 THEN 1 ELSE 0 END), 0) AS \`call\`,
        IFNULL(SUM(CASE WHEN l.lead_type_id = 2 THEN 1 ELSE 0 END), 0) AS direct,
        IFNULL(SUM(CASE WHEN l.lead_type_id = 3 THEN 1 ELSE 0 END), 0) AS live_chat,
        IFNULL(SUM(CASE WHEN l.lead_type_id = 4 THEN 1 ELSE 0 END), 0) AS website,
        IFNULL(SUM(CASE WHEN l.lead_type_id = 5 THEN 1 ELSE 0 END), 0) AS smo,
        IFNULL(SUM(CASE WHEN l.lead_type_id = 6 THEN 1 ELSE 0 END), 0) AS reference,

        IFNULL(SUM(CASE WHEN l.lead_sub_source = 1 THEN 1 ELSE 0 END), 0) AS ivr,
        IFNULL(SUM(CASE WHEN l.lead_sub_source = 2 THEN 1 ELSE 0 END), 0) AS branch,
        IFNULL(SUM(CASE WHEN l.lead_sub_source = 3 THEN 1 ELSE 0 END), 0) AS enquiry_form,
        IFNULL(SUM(CASE WHEN l.lead_sub_source = 4 THEN 1 ELSE 0 END), 0) AS whatsapp_website,
        IFNULL(SUM(CASE WHEN l.lead_sub_source = 5 THEN 1 ELSE 0 END), 0) AS instant_form,
        IFNULL(SUM(CASE WHEN l.lead_sub_source = 6 THEN 1 ELSE 0 END), 0) AS call_sub,
        IFNULL(SUM(CASE WHEN l.lead_sub_source = 7 THEN 1 ELSE 0 END), 0) AS whatsapp_smo,
        IFNULL(SUM(CASE WHEN l.lead_sub_source = 8 THEN 1 ELSE 0 END), 0) AS google_ads,

         IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.in' THEN 1 ELSE 0 END), 0) as 'acte.in',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'learnovita.com' THEN 1 ELSE 0 END), 0) as 'learnovita.com',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.co.in' THEN 1 ELSE 0 END), 0) as 'acte.co.in',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'acte.courses' THEN 1 ELSE 0 END), 0) as 'acte.courses',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'Google Ads' THEN 1 ELSE 0 END), 0) as 'Google Ads',
          IFNULL(SUM(CASE WHEN l.domain_origin = 'careerfast.in' THEN 1 ELSE 0 END), 0) as 'careerfast.in'

      FROM customers AS c

      INNER JOIN technologies AS t
        ON t.id = c.enrolled_course

      INNER JOIN lead_master AS l
        ON l.id = c.lead_id

      LEFT JOIN users AS su
        ON su.user_id = l.assigned_to

      LEFT JOIN class_mode AS cm
        ON c.mode_of_class = cm.id

      LEFT JOIN branches AS b
        ON su.branch_id = b.id

      LEFT JOIN region AS r
        ON b.region_id = r.id

      LEFT JOIN (
        SELECT
          MAX(id) AS trainer_map_id,
          customer_id
        FROM trainer_mapping
        GROUP BY customer_id
      ) AS latest_map
        ON latest_map.customer_id = c.id

      LEFT JOIN trainer_mapping AS map
        ON map.id = latest_map.trainer_map_id

      LEFT JOIN trainer AS tr
        ON tr.id = map.trainer_id

      LEFT JOIN (
        SELECT
          MAX(ticket_id) AS max_ticket_id,
          raised_by_id
        FROM tickets
        WHERE raised_by_role IN ('Student', 'Customer')
        GROUP BY raised_by_id
      ) AS latest_tickets
        ON latest_tickets.raised_by_id = c.id

      LEFT JOIN tickets AS ti
        ON ti.ticket_id = latest_tickets.max_ticket_id

      WHERE ${joiningDateCondition}
    `;

      const bucketParams = [start_date, end_date];

      if (Array.isArray(user_ids) && user_ids.length > 0) {
        bucketCountQuery += `
        AND l.assigned_to IN (${user_ids.map(() => "?").join(", ")})
      `;
        bucketParams.push(...user_ids);
      }

      if (branch) {
        bucketCountQuery += ` AND b.id = ?`;
        bucketParams.push(branch);
      }

      if (region) {
        bucketCountQuery += ` AND r.id = ?`;
        bucketParams.push(region);
      }

      if (mode_of_class) {
        bucketCountQuery += ` AND cm.name = ?`;
        bucketParams.push(mode_of_class);
      }

      bucketCountQuery += `
      GROUP BY report_date
      ORDER BY report_date
    `;

      // -----------------------------------------
      // 2. LEADS COUNT QUERY
      // Date based on l.created_date
      // -----------------------------------------

      let leadcountsQuery = `
      SELECT
        DATE(l.created_date) AS report_date,
        COUNT(l.id) AS all_leads

      FROM lead_master AS l

      LEFT JOIN users AS au
        ON au.user_id = l.assigned_to

      LEFT JOIN branches AS brss
        ON brss.id = l.assigned_branch_id

      LEFT JOIN region AS regn
        ON regn.id = brss.region_id

      LEFT JOIN branches AS aub
        ON aub.id = au.branch_id

      LEFT JOIN region AS aur
        ON aur.id = aub.region_id

      LEFT JOIN customers AS c
        ON c.lead_id = l.id

      LEFT JOIN (
        SELECT
          lead_id,
          MAX(id) AS max_id,
          MAX(CASE WHEN is_updated = 1 THEN id END) AS max_updated_id
        FROM lead_follow_up_history
        GROUP BY lead_id
      ) AS max_lh
        ON max_lh.lead_id = l.id

      LEFT JOIN lead_follow_up_history AS lh
        ON lh.id = max_lh.max_id

      LEFT JOIN lead_follow_up_history AS luh
        ON luh.id = max_lh.max_updated_id

      LEFT JOIN lead_action AS ula
        ON ula.id = luh.lead_action_id

      LEFT JOIN communication_master AS cm
        ON luh.communication_status = cm.id

      LEFT JOIN contact_mode AS cm1
        ON luh.contact_mode = cm1.id

      LEFT JOIN lead_status AS ls
        ON ls.id = l.lead_status_id

      LEFT JOIN technologies AS pt
        ON pt.id = l.primary_course_id

      WHERE
        l.created_date >= ?
        AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
    `;

      const leadParams = [start_date, end_date];

      if (Array.isArray(user_ids) && user_ids.length > 0) {
        leadcountsQuery += `
        AND l.assigned_to IN (${user_ids.map(() => "?").join(", ")})
        AND (
          IFNULL(l.is_reassigned, 0) = 0
          OR (
            l.is_reassigned = 1
            AND l.is_acknowledged = 1
          )
        )
      `;
        leadParams.push(...user_ids);
      }

      if (branch) {
        leadcountsQuery += ` AND l.assigned_branch_id = ?`;
        leadParams.push(branch);
      }

      if (region) {
        leadcountsQuery += ` AND regn.id = ?`;
        leadParams.push(region);
      }

      leadcountsQuery += `
      GROUP BY report_date
      ORDER BY report_date
    `;

      // -----------------------------------------
      // 3. COURSE QUERY
      // -----------------------------------------

      let courseQuery = `
      SELECT
        DATE(COALESCE(c.date_of_joining, c.created_date)) AS report_date,
        t.id AS course_id,
        t.name AS course_name,
        COUNT(DISTINCT c.id) AS customer_count

      FROM customers AS c

      INNER JOIN technologies AS t
        ON t.id = c.enrolled_course

      INNER JOIN lead_master AS l
        ON l.id = c.lead_id

      LEFT JOIN class_mode AS cm
        ON c.mode_of_class = cm.id

      LEFT JOIN users AS su
        ON su.user_id = l.assigned_to

      LEFT JOIN branches AS b
        ON su.branch_id = b.id

      LEFT JOIN region AS r
        ON b.region_id = r.id

      WHERE ${joiningDateCondition}
    `;

      const courseParams = [start_date, end_date];

      if (Array.isArray(user_ids) && user_ids.length > 0) {
        courseQuery += `
        AND l.assigned_to IN (${user_ids.map(() => "?").join(", ")})
      `;
        courseParams.push(...user_ids);
      }

      if (branch) {
        courseQuery += ` AND b.id = ?`;
        courseParams.push(branch);
      }

      if (region) {
        courseQuery += ` AND r.id = ?`;
        courseParams.push(region);
      }

      if (mode_of_class) {
        courseQuery += ` AND cm.name = ?`;
        courseParams.push(mode_of_class);
      }

      courseQuery += `
      GROUP BY
        report_date,
        t.id,
        t.name
      ORDER BY
        report_date,
        customer_count DESC
    `;

      // -----------------------------------------
      // 4. COURSE COMPANY QUERY
      // Same as existing: date filter only
      // -----------------------------------------

      const courseCompanyQuery = `
      SELECT
        DATE(COALESCE(c.date_of_joining, c.created_date)) AS report_date,
        t.id AS course_id,
        t.name AS course_name,
        COUNT(DISTINCT c.id) AS customer_count

      FROM customers AS c

      INNER JOIN technologies AS t
        ON t.id = c.enrolled_course

      INNER JOIN lead_master AS l
        ON l.id = c.lead_id

      LEFT JOIN class_mode AS cm
        ON c.mode_of_class = cm.id

      LEFT JOIN users AS su
        ON su.user_id = l.assigned_to

      LEFT JOIN branches AS b
        ON su.branch_id = b.id

      LEFT JOIN region AS r
        ON b.region_id = r.id

      WHERE ${joiningDateCondition}

      GROUP BY
        report_date,
        t.id,
        t.name

      ORDER BY
        report_date,
        customer_count DESC
    `;

      const courseCompanyParams = [start_date, end_date];

      // -----------------------------------------
      // 5. USER CUSTOMER COUNT QUERY
      // Same active Sale user and mode conditions
      // -----------------------------------------

      let userCustomerCountQuery = `
      SELECT
        DATE(COALESCE(c.date_of_joining, c.created_date)) AS report_date,

        CASE
          WHEN su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
            THEN 'Chennai'
          WHEN su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
            THEN 'Bangalore'
          WHEN su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
            THEN 'Hub'
        END AS region_name,

        r.id AS region_id,
        b.id AS branch_id,
        b.name AS branch_name,
        su.user_id,
        su.view_user_id,
        su.user_name,

        COUNT(DISTINCT c.id) AS customer_count

      FROM users AS su

      LEFT JOIN branches AS b
        ON b.id = su.branch_id

      LEFT JOIN region AS r
        ON r.id = b.region_id

      LEFT JOIN lead_master AS l
        ON l.assigned_to = su.user_id

      LEFT JOIN customers AS c
        ON c.lead_id = l.id
        AND ${joiningDateCondition}
        ${
          mode_of_class
            ? `AND c.mode_of_class = (
                SELECT id
                FROM class_mode
                WHERE name = ?
              )`
            : ""
        }

      WHERE
        JSON_CONTAINS(
          su.roles,
          '{"role_id": 2}',
          '$'
        ) = 1

        AND su.is_active = 1
    `;

      const userCustomerParams = [start_date, end_date];

      if (mode_of_class) {
        userCustomerParams.push(mode_of_class);
      }

      if (Array.isArray(user_ids) && user_ids.length > 0) {
        userCustomerCountQuery += ` AND su.user_id IN (${user_ids.map(() => "?").join(",")})`;
        userCustomerParams.push(...user_ids);
      }

      if (branch) {
        userCustomerCountQuery += ` AND b.id = ?`;
        userCustomerParams.push(branch);
      }

      if (region) {
        userCustomerCountQuery += ` AND r.id = ?`;
        userCustomerParams.push(region);
      }

      userCustomerCountQuery += `
      AND (
        su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
        OR su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
        OR su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
      )

      GROUP BY
        report_date,
        region_name,
        r.id,
        b.id,
        b.name,
        su.user_id,
        su.view_user_id,
        su.user_name

      ORDER BY
        report_date,
        region_name,
        b.id,
        su.user_id
    `;

      // -----------------------------------------
      // EXECUTE ALL QUERIES ONCE
      // -----------------------------------------

      const [
        bucketResult,
        leadsResult,
        courseResult,
        courseCompanyResult,
        userCustomerResult,
      ] = await Promise.all([
        pool.query(bucketCountQuery, bucketParams),
        pool.query(leadcountsQuery, leadParams),
        pool.query(courseQuery, courseParams),
        pool.query(courseCompanyQuery, courseCompanyParams),
        pool.query(userCustomerCountQuery, userCustomerParams),
      ]);

      const bucketRows = bucketResult[0] || [];
      const leadsRows = leadsResult[0] || [];
      const courseRows = courseResult[0] || [];
      const courseCompanyRows = courseCompanyResult[0] || [];
      const userRows = userCustomerResult[0] || [];

      // -----------------------------------------
      // DATE MAPS
      // -----------------------------------------

      const bucketMap = getDateMap(bucketRows);
      const leadsMap = getDateMap(leadsRows);

      const courseMap = getGroupedDateMap(courseRows);
      const courseCompanyMap = getGroupedDateMap(courseCompanyRows);
      const userDateMap = getGroupedDateMap(userRows);

      // -----------------------------------------
      // UNIQUE ACTIVE SALE USERS
      // Includes users with zero customers
      // -----------------------------------------

      const userMap = new Map();

      userRows.forEach((item) => {
        if (!userMap.has(item.user_id)) {
          userMap.set(item.user_id, {
            region_name: item.region_name,
            region_id: item.region_id,
            branch_id: item.branch_id,
            branch_name: item.branch_name,
            user_id: item.user_id,
            view_user_id: item.view_user_id,
            user_name: item.user_name,
          });
        }
      });

      const activeUsers = Array.from(userMap.values());

      // -----------------------------------------
      // USER CUSTOMER HIERARCHY BUILDER
      // -----------------------------------------

      const buildUserCustomerCounts = (date) => {
        const dailyRows = userDateMap.get(date) || [];

        const countMap = new Map();

        dailyRows.forEach((item) => {
          countMap.set(item.user_id, Number(item.customer_count || 0));
        });

        const regionMap = {};

        activeUsers.forEach((item) => {
          const regionKey = item.region_name;

          if (!regionMap[regionKey]) {
            regionMap[regionKey] = {
              region: regionKey,
              region_id: item.region_id,
              total_count: 0,
              branches: {},
            };
          }

          const regionData = regionMap[regionKey];
          const branchKey = item.branch_id ?? "no_branch";

          if (!regionData.branches[branchKey]) {
            regionData.branches[branchKey] = {
              branch_id: item.branch_id,
              branch_name: item.branch_name,
              total_count: 0,
              users: [],
            };
          }

          const branchData = regionData.branches[branchKey];
          const count = countMap.get(item.user_id) || 0;

          branchData.users.push({
            user_id: item.user_id,
            view_user_id: item.view_user_id,
            user_name: item.user_name,
            customer_count: count,
          });

          branchData.total_count += count;
          regionData.total_count += count;
        });

        return Object.values(regionMap).map((regionItem) => ({
          ...regionItem,
          branches: Object.values(regionItem.branches),
        }));
      };

      // -----------------------------------------
      // DATE WISE RESPONSE
      // -----------------------------------------

      const dateWiseReports = dates.map((date) => {
        const bucket = bucketMap.get(date) || {};
        const lead = leadsMap.get(date) || {};

        const sources = {
          direct: toCount(bucket.direct),
          website: toCount(bucket.website),
          reference: toCount(bucket.reference),
          smo: toCount(bucket.smo),
          call: toCount(bucket.call),
          live_chat: toCount(bucket.live_chat),
        };

        const sub_sources = {
          branch: toCount(bucket.branch),
          instant_form: toCount(bucket.instant_form),
          call_sub: toCount(bucket.call_sub),
          whatsapp_smo: toCount(bucket.whatsapp_smo),
          enquiry_form: toCount(bucket.enquiry_form),
          ivr: toCount(bucket.ivr),
          whatsapp_website: toCount(bucket.whatsapp_website),
          google_ads: toCount(bucket.google_ads),
        };

        const domain_origins = {
          "acte.in": toCount(bucket["acte.in"]),
          "learnovita.com": toCount(bucket["learnovita.com"]),
          "acte.co.in": toCount(bucket["acte.co.in"]),
          "acte.courses": toCount(bucket["acte.courses"]),
          "Google Ads": toCount(bucket["Google Ads"]),
          "careerfast.in": toCount(bucket["careerfast.in"]),
        };

        const admission = {
          total_count: toCount(bucket.total_count),
          online_mode: toCount(bucket.online_mode),
          classroom_mode: toCount(bucket.classroom_mode),
        };

        const leadsCount = {
          all_leads: toCount(lead.all_leads),
        };

        const dailyCourses = (courseMap.get(date) || [])
          .sort((a, b) => Number(b.customer_count) - Number(a.customer_count))
          .slice(0, 10)
          .map((item) => ({
            course_id: item.course_id,
            course_name: item.course_name,
            customer_count: toCount(item.customer_count),
          }));

        const dailyCompanyCourses = (courseCompanyMap.get(date) || [])
          .sort((a, b) => Number(b.customer_count) - Number(a.customer_count))
          .slice(0, 10)
          .map((item) => ({
            course_id: item.course_id,
            course_name: item.course_name,
            customer_count: toCount(item.customer_count),
          }));

        return {
          date,
          admission,
          sources,
          sub_sources,
          domain_origins,
          leadsCount,
          //courseResult: dailyCourses,
          //companies_top_10_courses: dailyCompanyCourses,
          region_branches_usersCounts: buildUserCustomerCounts(date),
        };
      });

      return {
        date_wise_reports: dateWiseReports,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getCustomersReportsCounts: async (
    from_date,
    to_date,
    user_ids,
    date_type,
    region_id,
    branch_id,
  ) => {
    try {
      const allCustomerParams = [];
      const formCompletedParams = [];
      const isUpdatedDate = date_type === "Updated";

      const RA_TRACK_STATUSES = [
        { key: "student_verified", status: "Student Verified" },
        { key: "class_scheduled", status: "Class Scheduled" },
        { key: "class_going_updation", status: "Class Going" },
        { key: "passedout_processed", status: "Passedout Process" },
        { key: "certificate_generated", status: "Certificate Generated" },
        { key: "course_completed", status: "Completed" },
        { key: "escalated", status: "Escalated" },
        { key: "hold", status: "Hold" },
        { key: "discontinued", status: "Discontinued" },
        { key: "partially_closed", status: "Partially Closed" },
        { key: "refund", status: "Refund" },
      ];

      const HR_TRACK_STATUSES = [
        { key: "trainer_assigned", status: "Trainer Assigned" },
        { key: "trainer_reAssigned", status: "Trainer Re-Assigned" },
      ];

      const ALL_TRACK_STATUSES = [...RA_TRACK_STATUSES, ...HR_TRACK_STATUSES];
      const allTrackStatusPlaceholders = ALL_TRACK_STATUSES.map(() => "?").join(
        ", ",
      );

      // 1. ALL CUSTOMER QUERY
      let allCustomerQuery = "";
      if (isUpdatedDate) {
        allCustomerParams.push(...ALL_TRACK_STATUSES.map((s) => s.status));
        allCustomerQuery = `
          SELECT
            COUNT(DISTINCT ct.customer_id) AS all_customer
          FROM customer_track AS ct
          LEFT JOIN users AS su ON ct.updated_by = su.user_id
          LEFT JOIN branches AS b ON su.branch_id = b.id
          LEFT JOIN region AS re ON b.region_id = re.id
          WHERE ct.status IN (${allTrackStatusPlaceholders})
        `;
      } else {
        allCustomerQuery = `
          SELECT
            COUNT(DISTINCT c.id) AS all_customer
          FROM customers AS c
          LEFT JOIN lead_master AS l ON c.lead_id = l.id
          LEFT JOIN users AS au ON l.assigned_to = au.user_id
          LEFT JOIN branches AS b ON au.branch_id = b.id
          LEFT JOIN region AS re ON b.region_id = re.id
          WHERE 1 = 1
        `;
      }

      // 2. FORM COMPLETED QUERY
      let formCompletedQuery = `
      SELECT
        COUNT(DISTINCT CASE
        WHEN csh.status = 'Awaiting Finance'
        THEN c.id
    END) AS form_completed,

    COUNT(DISTINCT CASE
        WHEN csh.status = 'Awaiting Verify'
        THEN c.id
    END) AS payment_verified,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Awaiting Trainer'
        THEN c.id
    END) AS student_verified,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Awaiting Trainer Verify'
        THEN c.id
    END) AS trainer_assigned,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Trainer Rejected'
        THEN c.id
    END) AS trainer_rejected,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Trainer Approval'
        THEN c.id
    END) AS trainer_verified,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Approval Rejected'
        THEN c.id
    END) AS trainer_approval_rejected,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Awaiting Class'
        THEN c.id
    END) AS trainer_approved,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Class Going'
        THEN c.id
    END) AS class_scheduled,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Escalated'
        THEN c.id
    END) AS escalated,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Hold'
        THEN c.id
    END) AS hold,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Passedout process'
        THEN c.id
    END) AS passedout_processed,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Completed'
        THEN c.id
    END) AS course_completed,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Demo Completed'
        THEN c.id
    END) AS demo_completed,
     COUNT(DISTINCT CASE
        WHEN csh.status = 'Videos Given'
        THEN c.id
    END) AS videos_given,
     COUNT(DISTINCT CASE
        WHEN csh.status in ('Refund Request', 'Refund Ready to Pay', 'Refunded')
        THEN c.id
    END) AS refunded,
    COUNT(DISTINCT CASE
        WHEN csh.status in ('Partially Closed', 'Discontinued')
        THEN c.id
    END) AS others,
    COUNT(DISTINCT CASE
        WHEN csh.status = 'Partially Closed'
        THEN c.id
    END) AS partially_closed,
    COUNT(DISTINCT CASE
        WHEN csh.status = 'Discontinued'
        THEN c.id
    END) AS discontinued,
    COUNT(DISTINCT CASE
        WHEN csh.status = 'Part Payment Verified'
        THEN c.id
    END) AS part_payment_verified,
    COUNT(DISTINCT CASE
        WHEN csh.status = 'Part Payment'
        THEN c.id
    END) AS part_payment,
    COUNT(DISTINCT CASE
        WHEN csh.status = 'Payment Rejected'
        THEN c.id
    END) AS payment_rejected


    
      FROM customers AS c
      INNER JOIN customer_status_history AS csh
        ON csh.customer_id = c.id
        
      LEFT JOIN lead_master AS l
        ON c.lead_id = l.id
      LEFT JOIN users AS au
        ON l.assigned_to = au.user_id
      LEFT JOIN branches AS b
        ON au.branch_id = b.id
      LEFT JOIN region AS re
        ON b.region_id = re.id
      WHERE 1 = 1
    `;

      // 3. USER FILTER
      if (user_ids && Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");

        if (isUpdatedDate) {
          allCustomerQuery += ` AND ct.updated_by IN (${placeholders})`;
          allCustomerParams.push(...user_ids);
        } else {
          allCustomerQuery += `
            AND (
              l.assigned_to IN (${placeholders})
              OR l.ra_id IN (${placeholders})
              OR l.hr_id IN (${placeholders})
            )
          `;
          allCustomerParams.push(...user_ids, ...user_ids, ...user_ids);
        }

        formCompletedQuery += `
          AND (
            l.assigned_to IN (${placeholders})
            OR l.ra_id IN (${placeholders})
            OR l.hr_id IN (${placeholders})
          )
        `;
        formCompletedParams.push(...user_ids, ...user_ids, ...user_ids);
      }

      // 4. REGION FILTER
      if (region_id) {
        allCustomerQuery += ` AND re.id = ?`;
        formCompletedQuery += ` AND re.id = ?`;

        allCustomerParams.push(region_id);
        formCompletedParams.push(region_id);
      }

      // 5. BRANCH FILTER
      if (branch_id) {
        allCustomerQuery += ` AND b.id = ?`;
        formCompletedQuery += ` AND b.id = ?`;

        allCustomerParams.push(branch_id);
        formCompletedParams.push(branch_id);
      }

      // 6. DATE FILTER
      if (from_date && to_date) {
        const joiningDateColumn = "COALESCE(c.date_of_joining, c.created_date)";
        allCustomerParams.push(from_date, to_date);

        if (isUpdatedDate) {
          allCustomerQuery += `
            AND ct.status_date >= ?
            AND ct.status_date < DATE_ADD(?, INTERVAL 1 DAY)
          `;

          formCompletedQuery += `
            AND csh.updated_at >= ?
            AND csh.updated_at < DATE_ADD(?, INTERVAL 1 DAY)
          `;
        } else {
          allCustomerQuery += `
            AND ${joiningDateColumn} >= ?
            AND ${joiningDateColumn} < DATE_ADD(?, INTERVAL 1 DAY)
          `;

          formCompletedQuery += `
            AND ${joiningDateColumn} >= ?
            AND ${joiningDateColumn} < DATE_ADD(?, INTERVAL 1 DAY)
          `;
        }

        formCompletedParams.push(from_date, to_date);
      }

      // 6B. RA (role_id: 4) & HR (role_id: 5) CUSTOMER TRACK COUNTS
      const selectedUserIds = Array.isArray(user_ids) ? user_ids : [];

      const buildRoleTrackQuery = (
        roleId,
        statusConfig,
        { usePrefixRegionFallback = false } = {},
      ) => {
        const params = [];
        const statusSelectSql = statusConfig
          .map(
            (s) =>
              `COUNT(DISTINCT CASE WHEN LOWER(TRIM(ct.status)) = ? THEN ct.customer_id END) AS \`${s.key}\`,
          SUM(CASE WHEN LOWER(TRIM(ct.status)) = ? THEN 1 ELSE 0 END) AS \`${s.key}_records\``,
          )
          .join(",\n          ");
        statusConfig.forEach((s) => {
          const norm = s.status.trim().toLowerCase();
          params.push(norm, norm);
        });

        const roleStatusPlaceholders = statusConfig.map(() => "?").join(", ");
        statusConfig.forEach((s) => params.push(s.status));

        let ctJoinSql = "";
        let ctDateWhereSql = "";
        if (isUpdatedDate) {
          if (from_date && to_date) {
            ctDateWhereSql = `
              AND ct_all.status_date >= ?
              AND ct_all.status_date < DATE_ADD(?, INTERVAL 1 DAY)
            `;
            params.push(from_date, to_date);
          }
        } else {
          // Joining Date: filter customers by joining date, and fetch ALL their customer_track records (no status_date filter)
          ctJoinSql = `INNER JOIN customers AS cust_join ON cust_join.id = ct_all.customer_id`;
          if (from_date && to_date) {
            ctDateWhereSql = `
              AND COALESCE(cust_join.date_of_joining, cust_join.created_date) >= ?
              AND COALESCE(cust_join.date_of_joining, cust_join.created_date) < DATE_ADD(?, INTERVAL 1 DAY)
            `;
            params.push(from_date, to_date);
          }
        }

        const branchIdExpr = usePrefixRegionFallback
          ? "COALESCE(b.id, rb.id)"
          : "b.id";
        const branchNameExpr = usePrefixRegionFallback
          ? "COALESCE(b.name, rb.name)"
          : "b.name";

        const regionBranchJoinSql = usePrefixRegionFallback
          ? `
          LEFT JOIN region AS r
            ON r.name = (
              CASE
                WHEN su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%' THEN 'Chennai'
                WHEN su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%' THEN 'Bangalore'
                WHEN su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%' THEN 'Hub'
              END
            )
          LEFT JOIN branches AS b
            ON b.id = su.branch_id
            AND b.region_id = r.id
          LEFT JOIN (
            SELECT region_id, MIN(id) AS default_branch_id
            FROM branches
            WHERE is_active = 1
            GROUP BY region_id
          ) AS def_b
            ON def_b.region_id = r.id
          LEFT JOIN branches AS rb
            ON rb.id = def_b.default_branch_id
          `
          : `
          LEFT JOIN branches AS b
            ON b.id = su.branch_id
          LEFT JOIN region AS r
            ON r.id = b.region_id
          `;

        let sql = `
          SELECT
            r.name AS region_name,
            r.id AS region_id,
            ${branchIdExpr} AS branch_id,
            ${branchNameExpr} AS branch_name,
            su.user_id AS user_id,
            su.view_user_id AS view_user_id,
            su.user_name AS user_name,
            ${statusSelectSql}
          FROM users AS su
          ${regionBranchJoinSql}
          LEFT JOIN (
            SELECT ct_all.customer_id, ct_all.status, ct_all.updated_by
            FROM customer_track AS ct_all
            ${ctJoinSql}
            WHERE ct_all.status IN (${roleStatusPlaceholders})
              ${ctDateWhereSql}
          ) AS ct
            ON ct.updated_by = su.user_id
          WHERE (
            (
              JSON_CONTAINS(
                su.roles,
                '{"role_id": ${roleId}}',
                '$'
              ) = 1
              AND su.is_active = 1
              AND (
                su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                OR su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                OR su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
              )
            )
            OR ct.updated_by IS NOT NULL
          )
        `;

        if (selectedUserIds.length > 0) {
          sql += `
            AND su.user_id IN (${selectedUserIds.map(() => "?").join(",")})
          `;
          params.push(...selectedUserIds);
        }

        if (branch_id) {
          sql += ` AND ${branchIdExpr} = ?`;
          params.push(branch_id);
        }

        if (region_id) {
          sql += ` AND r.id = ?`;
          params.push(region_id);
        }

        sql += `
          GROUP BY
            r.name,
            r.id,
            ${branchIdExpr},
            ${branchNameExpr},
            su.user_id,
            su.view_user_id,
            su.user_name
          ORDER BY
            r.id,
            ${branchIdExpr},
            su.user_id
        `;

        return { sql, params };
      };

      const buildOverallTrackSummaryQuery = () => {
        const params = [...ALL_TRACK_STATUSES.map((s) => s.status)];
        let joinSql = "";
        let whereSql = `WHERE ct.status IN (${allTrackStatusPlaceholders})`;

        if (isUpdatedDate) {
          if (from_date && to_date) {
            whereSql += ` AND ct.status_date >= ? AND ct.status_date < DATE_ADD(?, INTERVAL 1 DAY)`;
            params.push(from_date, to_date);
          }
        } else {
          joinSql += ` INNER JOIN customers AS cust_join ON cust_join.id = ct.customer_id`;
          if (from_date && to_date) {
            whereSql += ` AND COALESCE(cust_join.date_of_joining, cust_join.created_date) >= ? AND COALESCE(cust_join.date_of_joining, cust_join.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
            params.push(from_date, to_date);
          }
        }

        if (selectedUserIds.length > 0 || branch_id || region_id) {
          joinSql += `
            LEFT JOIN users AS su ON ct.updated_by = su.user_id
            LEFT JOIN branches AS b ON su.branch_id = b.id
            LEFT JOIN region AS r ON b.region_id = r.id
          `;
          if (selectedUserIds.length > 0) {
            whereSql += ` AND ct.updated_by IN (${selectedUserIds.map(() => "?").join(",")})`;
            params.push(...selectedUserIds);
          }
          if (branch_id) {
            whereSql += ` AND b.id = ?`;
            params.push(branch_id);
          }
          if (region_id) {
            whereSql += ` AND r.id = ?`;
            params.push(region_id);
          }
        }

        const sql = `
          SELECT
            LOWER(TRIM(ct.status)) AS status_norm,
            COUNT(*) AS total_records,
            COUNT(DISTINCT ct.customer_id) AS total_customers
          FROM customer_track AS ct
          ${joinSql}
          ${whereSql}
          GROUP BY LOWER(TRIM(ct.status))
          ORDER BY total_customers DESC
        `;
        return { sql, params };
      };

      const raTrackQueryObj = buildRoleTrackQuery(4, RA_TRACK_STATUSES, {
        usePrefixRegionFallback: true,
      });
      const hrTrackQueryObj = buildRoleTrackQuery(5, HR_TRACK_STATUSES, {
        usePrefixRegionFallback: true,
      });
      const overallSummaryQueryObj = buildOverallTrackSummaryQuery();

      // 7. EXECUTE QUERIES
      const [
        [allCustomerResult],
        [formCompletedResult],
        [raTrackRows],
        [hrTrackRows],
        [overallSummaryRows],
      ] = await Promise.all([
        pool.query(allCustomerQuery, allCustomerParams),
        pool.query(formCompletedQuery, formCompletedParams),
        pool.query(raTrackQueryObj.sql, raTrackQueryObj.params),
        pool.query(hrTrackQueryObj.sql, hrTrackQueryObj.params),
        pool.query(overallSummaryQueryObj.sql, overallSummaryQueryObj.params),
      ]);

      const overallSummaryMap = new Map(
        (overallSummaryRows || []).map((row) => [
          row.status_norm,
          {
            total_records: Number(row.total_records || 0),
            total_customers: Number(row.total_customers || 0),
          },
        ]),
      );

      const formatRoleTrackCounts = (rows, statusConfig) => {
        const createEmptyStatusCounts = () => {
          const obj = {};
          for (const item of statusConfig) {
            obj[item.key] = 0;
          }
          return obj;
        };

        const overallCounts = createEmptyStatusCounts();
        const overallCustomers = createEmptyStatusCounts();
        const regionMap = {};

        (rows || []).forEach((item) => {
          const regionKey = item.region_id ?? "no_region";

          if (!regionMap[regionKey]) {
            regionMap[regionKey] = {
              region: item.region_name,
              region_id: item.region_id,
              ...createEmptyStatusCounts(),
              customers: createEmptyStatusCounts(),
              total_records: 0,
              total_customers: 0,
              branches: {},
            };
          }

          const regionData = regionMap[regionKey];
          const branchKey = item.branch_id ?? "no_branch";

          if (!regionData.branches[branchKey]) {
            regionData.branches[branchKey] = {
              branch_id: item.branch_id,
              branch_name: item.branch_name,
              ...createEmptyStatusCounts(),
              customers: createEmptyStatusCounts(),
              total_records: 0,
              total_customers: 0,
              users: [],
            };
          }

          const branchData = regionData.branches[branchKey];
          const userCounts = {};
          const userCustomers = {};
          let userTotalRecords = 0;
          let userTotalCustomers = 0;

          statusConfig.forEach((s) => {
            const custCount = Number(item[s.key] || 0);
            const recCount = Number(item[`${s.key}_records`] || 0);
            userCounts[s.key] = recCount;
            userCustomers[s.key] = custCount;
            userTotalRecords += recCount;
            userTotalCustomers += custCount;

            branchData[s.key] += recCount;
            branchData.customers[s.key] += custCount;
            branchData.total_records += recCount;
            branchData.total_customers += custCount;

            regionData[s.key] += recCount;
            regionData.customers[s.key] += custCount;
            regionData.total_records += recCount;
            regionData.total_customers += custCount;

            overallCounts[s.key] += recCount;
            overallCustomers[s.key] += custCount;
          });

          branchData.users.push({
            user_id: item.user_id,
            view_user_id: item.view_user_id,
            user_name: item.user_name,
            ...userCounts,
            customers: userCustomers,
            total_records: userTotalRecords,
            total_customers: userTotalCustomers,
          });
        });

        let overallTotalRecords = 0;
        let overallTotalCustomers = 0;
        const status_summary = statusConfig.map((s) => {
          const norm = s.status.trim().toLowerCase();
          const exact = overallSummaryMap.get(norm);
          const total_customers = exact
            ? exact.total_customers
            : overallCustomers[s.key];
          const total_records = exact
            ? exact.total_records
            : overallCounts[s.key];
          overallCounts[s.key] = total_records;
          overallCustomers[s.key] = total_customers;
          overallTotalRecords += total_records;
          overallTotalCustomers += total_customers;
          return {
            status: s.status,
            key: s.key,
            total_records,
            total_customers,
          };
        });

        const region_branches_usersCounts = Object.values(regionMap).map(
          (region) => ({
            ...region,
            branches: Object.values(region.branches),
          }),
        );

        return {
          ...overallCounts,
          customers: overallCustomers,
          total_records: overallTotalRecords,
          total_customers: overallTotalCustomers,
          status_summary,
          region_branches_usersCounts,
        };
      };

      const RA_counts = formatRoleTrackCounts(raTrackRows, RA_TRACK_STATUSES);
      const HR_counts = formatRoleTrackCounts(hrTrackRows, HR_TRACK_STATUSES);

      // 8. RESPONSE
      return {
        all_counts: allCustomerResult[0]?.all_customer ?? 0,
        ...formCompletedResult[0],
        RA_counts,
        HR_counts,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getCustomersDetailsReportsCounts: async (
    from_date,
    to_date,
    user_ids,
    date_type = "day",
    region_id,
    branch_id,
    filter_date_type = null,
  ) => {
    try {
      // -----------------------------------------
      // 1. VALIDATION
      // -----------------------------------------
      if (!from_date || !to_date) {
        throw new Error("from_date and to_date are required");
      }

      const startStr = String(from_date).slice(0, 10);
      const endStr = String(to_date).slice(0, 10);

      const requestedStart = new Date(`${startStr}T00:00:00Z`);
      const requestedEnd = new Date(`${endStr}T00:00:00Z`);

      if (
        Number.isNaN(requestedStart.getTime()) ||
        Number.isNaN(requestedEnd.getTime())
      ) {
        throw new Error("Invalid from_date or to_date");
      }

      if (requestedStart > requestedEnd) {
        throw new Error("from_date cannot be greater than to_date");
      }

      const normalizedDateType = String(date_type || "day")
        .trim()
        .toLowerCase();

      let reportType = "day";
      let customerDateType = filter_date_type || null;

      if (["day", "month"].includes(normalizedDateType)) {
        reportType = normalizedDateType;
      } else if (normalizedDateType === "updated") {
        reportType = "day";
        customerDateType = "Updated";
      } else {
        throw new Error("date_type must be day or month");
      }

      if (
        customerDateType &&
        String(customerDateType).trim().toLowerCase() === "updated"
      ) {
        customerDateType = "Updated";
      }

      // -----------------------------------------
      // 2. BUILD PERIOD LIST (DAY OR CUSTOM MONTH 26th-25th)
      // -----------------------------------------
      const periods = [];

      if (reportType === "day") {
        const currentDate = new Date(requestedStart);
        while (currentDate <= requestedEnd) {
          const dStr = currentDate.toISOString().slice(0, 10);
          periods.push({
            key: dStr,
            date: dStr,
            start_date: dStr,
            end_date: dStr,
          });
          currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }
      } else {
        let year = requestedStart.getUTCFullYear();
        let month = requestedStart.getUTCMonth();
        if (requestedStart.getUTCDate() < 26) {
          month -= 1;
        }

        let monthStart = new Date(Date.UTC(year, month, 26));

        while (monthStart <= requestedEnd) {
          const monthEnd = new Date(
            Date.UTC(
              monthStart.getUTCFullYear(),
              monthStart.getUTCMonth() + 1,
              25,
            ),
          );

          const actualStart =
            monthStart < requestedStart ? requestedStart : monthStart;
          const actualEnd = monthEnd > requestedEnd ? requestedEnd : monthEnd;

          const formattedStart = actualStart.toISOString().slice(0, 10);
          const formattedEnd = actualEnd.toISOString().slice(0, 10);
          const monthLabel = monthEnd.toLocaleString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          });
          const monthKey = `${monthEnd.getUTCFullYear()}-${String(
            monthEnd.getUTCMonth() + 1,
          ).padStart(2, "0")}`;

          periods.push({
            key: monthKey,
            month: monthLabel,
            start_date: formattedStart,
            end_date: formattedEnd,
          });

          monthStart = new Date(
            Date.UTC(monthEnd.getUTCFullYear(), monthEnd.getUTCMonth(), 26),
          );
        }
      }

      const overallStart =
        periods.length > 0 ? periods[0].start_date : startStr;
      const overallEnd =
        periods.length > 0 ? periods[periods.length - 1].end_date : endStr;

      const periodKeyExpr = (col) =>
        reportType === "day"
          ? `DATE_FORMAT(${col}, '%Y-%m-%d')`
          : `DATE_FORMAT(
              CASE
                WHEN DAY(${col}) >= 26
                THEN DATE_ADD(DATE_FORMAT(${col}, '%Y-%m-01'), INTERVAL 1 MONTH)
                ELSE DATE_FORMAT(${col}, '%Y-%m-01')
              END,
              '%Y-%m'
            )`;

      const selectedUserIds = Array.isArray(user_ids) ? user_ids : [];
      const hasUserFilter = selectedUserIds.length > 0;
      const userPlaceholders = hasUserFilter
        ? selectedUserIds.map(() => "?").join(", ")
        : "";

      const isDetailsUpdatedDate = customerDateType === "Updated";
      const DETAIL_ALL_TRACK_STATUSES = [
        "Student Verified",
        "Trainer Assigned",
        "Trainer Re-Assigned",
        "Class Scheduled",
        "Class Going",
        "Passedout Process",
        "Certificate Generated",
        "Completed",
        "Escalated",
        "Hold",
        "Discontinued",
        "Partially Closed",
        "Refund",
      ];
      const detailTrackPlaceholders = DETAIL_ALL_TRACK_STATUSES.map(
        () => "?",
      ).join(", ");

      const dateColumn = isDetailsUpdatedDate
        ? "csh.updated_at"
        : "COALESCE(c.date_of_joining, c.created_date)";
      const periodKeySql = periodKeyExpr(dateColumn);

      // -----------------------------------------
      // 3. EXECUTE 5 BATCHED QUERIES ONCE OVER [overallStart, overallEnd]
      // -----------------------------------------

      // 3A. All Customers Query (grouped by exact period_key)
      const allCustomerParams = [];
      let allCustomerQuery = "";
      if (isDetailsUpdatedDate) {
        const ctPeriodKeySql = periodKeyExpr("ct.status_date");
        allCustomerParams.push(...DETAIL_ALL_TRACK_STATUSES);
        allCustomerQuery = `
          SELECT
            ${ctPeriodKeySql} AS period_key,
            COUNT(DISTINCT ct.customer_id) AS all_customer
          FROM customer_track AS ct
          LEFT JOIN users AS su
            ON ct.updated_by = su.user_id
          LEFT JOIN branches AS b
            ON su.branch_id = b.id
          LEFT JOIN region AS re
            ON b.region_id = re.id
          WHERE ct.status IN (${detailTrackPlaceholders})
        `;
      } else {
        allCustomerQuery = `
          SELECT
            ${periodKeySql} AS period_key,
            COUNT(DISTINCT c.id) AS all_customer
          FROM customers AS c
          LEFT JOIN lead_master AS l
            ON c.lead_id = l.id
          LEFT JOIN users AS au
            ON l.assigned_to = au.user_id
          LEFT JOIN branches AS b
            ON au.branch_id = b.id
          LEFT JOIN region AS re
            ON b.region_id = re.id
          LEFT JOIN customer_status_history AS csh
            ON csh.id = c.latest_status_history_id
          WHERE 1 = 1
        `;
      }

      // 3B. Form Completed & Status History Query (grouped by exact period_key)
      const formCompletedParams = [];
      let formCompletedQuery = `
        SELECT
          ${periodKeySql} AS period_key,
          COUNT(DISTINCT CASE WHEN csh.status = 'Awaiting Finance' THEN c.id END) AS form_completed,
          COUNT(DISTINCT CASE WHEN csh.status = 'Awaiting Verify' THEN c.id END) AS payment_verified,
          COUNT(DISTINCT CASE WHEN csh.status = 'Awaiting Trainer' THEN c.id END) AS student_verified,
          COUNT(DISTINCT CASE WHEN csh.status = 'Awaiting Trainer Verify' THEN c.id END) AS trainer_assigned,
          COUNT(DISTINCT CASE WHEN csh.status = 'Trainer Rejected' THEN c.id END) AS trainer_rejected,
          COUNT(DISTINCT CASE WHEN csh.status = 'Trainer Approval' THEN c.id END) AS trainer_verified,
          COUNT(DISTINCT CASE WHEN csh.status = 'Approval Rejected' THEN c.id END) AS trainer_approval_rejected,
          COUNT(DISTINCT CASE WHEN csh.status = 'Awaiting Class' THEN c.id END) AS trainer_approved,
          COUNT(DISTINCT CASE WHEN csh.status = 'Class Going' THEN c.id END) AS class_scheduled,
          COUNT(DISTINCT CASE WHEN csh.status = 'Escalated' THEN c.id END) AS escalated,
          COUNT(DISTINCT CASE WHEN csh.status = 'Hold' THEN c.id END) AS hold,
          COUNT(DISTINCT CASE WHEN csh.status = 'Passedout process' THEN c.id END) AS passedout_processed,
          COUNT(DISTINCT CASE WHEN csh.status = 'Completed' THEN c.id END) AS course_completed,
          COUNT(DISTINCT CASE WHEN csh.status = 'Demo Completed' THEN c.id END) AS demo_completed,
          COUNT(DISTINCT CASE WHEN csh.status = 'Videos Given' THEN c.id END) AS videos_given,
          COUNT(DISTINCT CASE WHEN csh.status IN ('Refund Request', 'Refund Ready to Pay', 'Refunded') THEN c.id END) AS refunded,
          COUNT(DISTINCT CASE WHEN csh.status IN ('Partially Closed', 'Discontinued') THEN c.id END) AS others,
          COUNT(DISTINCT CASE WHEN csh.status = 'Partially Closed' THEN c.id END) AS partially_closed,
          COUNT(DISTINCT CASE WHEN csh.status = 'Discontinued' THEN c.id END) AS discontinued,
          COUNT(DISTINCT CASE WHEN csh.status = 'Part Payment Verified' THEN c.id END) AS part_payment_verified,
          COUNT(DISTINCT CASE WHEN csh.status = 'Part Payment' THEN c.id END) AS part_payment,
          COUNT(DISTINCT CASE WHEN csh.status = 'Payment Rejected' THEN c.id END) AS payment_rejected
        FROM customers AS c
        INNER JOIN customer_status_history AS csh
          ON csh.customer_id = c.id
        LEFT JOIN lead_master AS l
          ON c.lead_id = l.id
        LEFT JOIN users AS au
          ON l.assigned_to = au.user_id
        LEFT JOIN branches AS b
          ON au.branch_id = b.id
        LEFT JOIN region AS re
          ON b.region_id = re.id
        WHERE 1 = 1
      `;

      if (hasUserFilter) {
        if (isDetailsUpdatedDate) {
          allCustomerQuery += ` AND ct.updated_by IN (${userPlaceholders})`;
          allCustomerParams.push(...selectedUserIds);
        } else {
          allCustomerQuery += `
            AND (
              l.assigned_to IN (${userPlaceholders})
              OR l.ra_id IN (${userPlaceholders})
              OR l.hr_id IN (${userPlaceholders})
            )
          `;
          allCustomerParams.push(
            ...selectedUserIds,
            ...selectedUserIds,
            ...selectedUserIds,
          );
        }

        const userFilter = `
          AND (
            l.assigned_to IN (${userPlaceholders})
            OR l.ra_id IN (${userPlaceholders})
            OR l.hr_id IN (${userPlaceholders})
          )
        `;
        formCompletedQuery += userFilter;

        const tripleParams = [
          ...selectedUserIds,
          ...selectedUserIds,
          ...selectedUserIds,
        ];
        formCompletedParams.push(...tripleParams);
      }

      if (region_id) {
        allCustomerQuery += ` AND re.id = ?`;
        formCompletedQuery += ` AND re.id = ?`;
        allCustomerParams.push(region_id);
        formCompletedParams.push(region_id);
      }

      if (branch_id) {
        allCustomerQuery += ` AND b.id = ?`;
        formCompletedQuery += ` AND b.id = ?`;
        allCustomerParams.push(branch_id);
        formCompletedParams.push(branch_id);
      }

      const allCustomerDateCol = isDetailsUpdatedDate
        ? "ct.status_date"
        : dateColumn;
      allCustomerQuery += `
        AND ${allCustomerDateCol} >= ?
        AND ${allCustomerDateCol} < DATE_ADD(?, INTERVAL 1 DAY)
        GROUP BY period_key
      `;
      const overallDateCondition = `
        AND ${dateColumn} >= ?
        AND ${dateColumn} < DATE_ADD(?, INTERVAL 1 DAY)
      `;
      formCompletedQuery += `${overallDateCondition} GROUP BY period_key`;
      allCustomerParams.push(overallStart, overallEnd);
      formCompletedParams.push(overallStart, overallEnd);

      // 3C & 3D. Active RA (role_id: 4) & HR (role_id: 5) Users Directory (runs ONCE)
      const RA_TRACK_STATUSES = [
        { key: "student_verified", status: "Student Verified" },
        { key: "class_scheduled", status: "Class Scheduled" },
        { key: "class_going_updation", status: "Class Going" },
        { key: "passedout_processed", status: "Passedout Process" },
        { key: "certificate_generated", status: "Certificate Generated" },
        { key: "course_completed", status: "Completed" },
        { key: "escalated", status: "Escalated" },
        { key: "hold", status: "Hold" },
        { key: "discontinued", status: "Discontinued" },
        { key: "partially_closed", status: "Partially Closed" },
        { key: "refund", status: "Refund" },
      ];

      const HR_TRACK_STATUSES = [
        { key: "trainer_assigned", status: "Trainer Assigned" },
        { key: "trainer_reAssigned", status: "Trainer Re-Assigned" },
      ];

      const buildRoleUsersQuery = (
        roleId,
        statusConfig,
        { usePrefixRegionFallback = false } = {},
      ) => {
        const params = [];
        const roleStatusList = statusConfig.map((s) => s.status);
        const roleStatusPlaceholders = roleStatusList.map(() => "?").join(", ");
        const exDateExpr = isDetailsUpdatedDate
          ? "ct_ex.status_date"
          : "COALESCE(cust_ex.date_of_joining, cust_ex.created_date)";
        const branchIdExpr = usePrefixRegionFallback
          ? "COALESCE(b.id, rb.id)"
          : "b.id";
        const branchNameExpr = usePrefixRegionFallback
          ? "COALESCE(b.name, rb.name)"
          : "b.name";

        const regionBranchJoinSql = usePrefixRegionFallback
          ? `
          LEFT JOIN region AS r
            ON r.name = (
              CASE
                WHEN su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%' THEN 'Chennai'
                WHEN su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%' THEN 'Bangalore'
                WHEN su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%' THEN 'Hub'
              END
            )
          LEFT JOIN branches AS b
            ON b.id = su.branch_id
            AND b.region_id = r.id
          LEFT JOIN (
            SELECT region_id, MIN(id) AS default_branch_id
            FROM branches
            WHERE is_active = 1
            GROUP BY region_id
          ) AS def_b
            ON def_b.region_id = r.id
          LEFT JOIN branches AS rb
            ON rb.id = def_b.default_branch_id
          `
          : `
          LEFT JOIN branches AS b
            ON b.id = su.branch_id
          LEFT JOIN region AS r
            ON r.id = b.region_id
          `;

        let sql = `
          SELECT
            r.name AS region_name,
            r.id AS region_id,
            ${branchIdExpr} AS branch_id,
            ${branchNameExpr} AS branch_name,
            su.user_id AS user_id,
            su.view_user_id AS view_user_id,
            su.user_name AS user_name
          FROM users AS su
          ${regionBranchJoinSql}
          WHERE (
            (
              JSON_CONTAINS(su.roles, '{"role_id": ${roleId}}', '$') = 1
              AND su.is_active = 1
              AND (
                su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                OR su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                OR su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
              )
            )
            OR EXISTS (
              SELECT 1
              FROM customer_track AS ct_ex
              ${
                isDetailsUpdatedDate
                  ? ""
                  : "INNER JOIN customers AS cust_ex ON cust_ex.id = ct_ex.customer_id"
              }
              WHERE ct_ex.updated_by = su.user_id
                AND ct_ex.status IN (${roleStatusPlaceholders})
                AND ${exDateExpr} >= ?
                AND ${exDateExpr} < DATE_ADD(?, INTERVAL 1 DAY)
            )
          )
        `;
        params.push(...roleStatusList, overallStart, overallEnd);

        if (hasUserFilter) {
          sql += ` AND su.user_id IN (${userPlaceholders})`;
          params.push(...selectedUserIds);
        }

        if (branch_id) {
          sql += ` AND ${branchIdExpr} = ?`;
          params.push(branch_id);
        }

        if (region_id) {
          sql += ` AND r.id = ?`;
          params.push(region_id);
        }

        sql += ` ORDER BY r.id, ${branchIdExpr}, su.user_id`;

        return { sql, params };
      };

      const raUsersQueryObj = buildRoleUsersQuery(4, RA_TRACK_STATUSES, {
        usePrefixRegionFallback: true,
      });
      const hrUsersQueryObj = buildRoleUsersQuery(5, HR_TRACK_STATUSES, {
        usePrefixRegionFallback: true,
      });

      // 3E. Single-Pass Customer Track Query grouped by (period_key, user_id, status)
      const allTrackStatuses = [
        ...RA_TRACK_STATUSES.map((s) => s.status),
        ...HR_TRACK_STATUSES.map((s) => s.status),
      ];
      const allTrackPlaceholders = allTrackStatuses.map(() => "?").join(", ");
      const trackDateExpr = isDetailsUpdatedDate
        ? "ct_all.status_date"
        : "COALESCE(cust_join.date_of_joining, cust_join.created_date)";
      const trackPeriodKeySql = periodKeyExpr(trackDateExpr);

      const trackCountsParams = [...allTrackStatuses, overallStart, overallEnd];
      let trackCountsQuery = `
        SELECT
          ${trackPeriodKeySql} AS period_key,
          ct_all.updated_by AS user_id,
          LOWER(TRIM(ct_all.status)) AS status_norm,
          COUNT(*) AS record_count,
          COUNT(DISTINCT ct_all.customer_id) AS customer_count
        FROM customer_track AS ct_all
        ${
          isDetailsUpdatedDate
            ? ""
            : "INNER JOIN customers AS cust_join ON cust_join.id = ct_all.customer_id"
        }
        WHERE ct_all.status IN (${allTrackPlaceholders})
          AND ${trackDateExpr} >= ?
          AND ${trackDateExpr} < DATE_ADD(?, INTERVAL 1 DAY)
          AND ct_all.updated_by IS NOT NULL
      `;

      if (hasUserFilter) {
        trackCountsQuery += ` AND ct_all.updated_by IN (${userPlaceholders})`;
        trackCountsParams.push(...selectedUserIds);
      }

      trackCountsQuery += `
        GROUP BY period_key, ct_all.updated_by, LOWER(TRIM(ct_all.status))
      `;

      const [
        [allCustomerRows],
        [formCompletedRows],
        [raUsersRows],
        [hrUsersRows],
        [trackCountsRows],
      ] = await Promise.all([
        pool.query(allCustomerQuery, allCustomerParams),
        pool.query(formCompletedQuery, formCompletedParams),
        pool.query(raUsersQueryObj.sql, raUsersQueryObj.params),
        pool.query(hrUsersQueryObj.sql, hrUsersQueryObj.params),
        pool.query(trackCountsQuery, trackCountsParams),
      ]);

      // -----------------------------------------
      // 4. ASSEMBLE PER-PERIOD REPORTS IN MEMORY
      // -----------------------------------------
      const allCustomerMap = new Map(
        (allCustomerRows || []).map((r) => [
          r.period_key,
          Number(r.all_customer || 0),
        ]),
      );

      const FORM_COMPLETED_KEYS = [
        "form_completed",
        "payment_verified",
        "student_verified",
        "trainer_assigned",
        "trainer_rejected",
        "trainer_verified",
        "trainer_approval_rejected",
        "trainer_approved",
        "class_scheduled",
        "escalated",
        "hold",
        "passedout_processed",
        "course_completed",
        "demo_completed",
        "videos_given",
        "refunded",
        "others",
        "partially_closed",
        "discontinued",
        "part_payment_verified",
        "part_payment",
        "payment_rejected",
      ];

      const formCompletedMap = new Map();
      (formCompletedRows || []).forEach((row) => {
        const formatted = {};
        FORM_COMPLETED_KEYS.forEach((k) => {
          formatted[k] = Number(row[k] || 0);
        });
        formCompletedMap.set(row.period_key, formatted);
      });

      const emptyFormCompleted = () => {
        const obj = {};
        FORM_COMPLETED_KEYS.forEach((k) => {
          obj[k] = 0;
        });
        return obj;
      };

      const raStatusLookup = new Map(
        RA_TRACK_STATUSES.map((s) => [s.status.trim().toLowerCase(), s.key]),
      );
      const hrStatusLookup = new Map(
        HR_TRACK_STATUSES.map((s) => [s.status.trim().toLowerCase(), s.key]),
      );

      // Index track counts by period_key -> user_id_norm -> status_key -> count
      const raPeriodCountsMap = new Map();
      const hrPeriodCountsMap = new Map();

      const addPeriodUserCount = (periodMap, periodKey, userNorm, key, cnt) => {
        if (!periodMap.has(periodKey)) {
          periodMap.set(periodKey, new Map());
        }
        const userMap = periodMap.get(periodKey);
        if (!userMap.has(userNorm)) {
          userMap.set(userNorm, {});
        }
        const userCounts = userMap.get(userNorm);
        userCounts[key] = (userCounts[key] || 0) + cnt;
      };

      (trackCountsRows || []).forEach((row) => {
        const periodKey = row.period_key;
        const userNorm = String(row.user_id || "")
          .trim()
          .toLowerCase();
        const statusNorm = String(row.status_norm || "")
          .trim()
          .toLowerCase();
        const count = Number(row.record_count || 0);

        const raKey = raStatusLookup.get(statusNorm);
        if (raKey) {
          addPeriodUserCount(
            raPeriodCountsMap,
            periodKey,
            userNorm,
            raKey,
            count,
          );
        }

        const hrKey = hrStatusLookup.get(statusNorm);
        if (hrKey) {
          addPeriodUserCount(
            hrPeriodCountsMap,
            periodKey,
            userNorm,
            hrKey,
            count,
          );
        }
      });

      const buildPeriodRoleCounts = (usersList, statusConfig, userCountsMap) => {
        const createEmptyStatusCounts = () => {
          const obj = {};
          for (const item of statusConfig) {
            obj[item.key] = 0;
          }
          return obj;
        };

        const overallCounts = createEmptyStatusCounts();
        const regionMap = {};

        (usersList || []).forEach((item) => {
          const regionKey = item.region_id ?? "no_region";

          if (!regionMap[regionKey]) {
            regionMap[regionKey] = {
              region: item.region_name,
              region_id: item.region_id,
              ...createEmptyStatusCounts(),
              branches: {},
            };
          }

          const regionData = regionMap[regionKey];
          const branchKey = item.branch_id ?? "no_branch";

          if (!regionData.branches[branchKey]) {
            regionData.branches[branchKey] = {
              branch_id: item.branch_id,
              branch_name: item.branch_name,
              ...createEmptyStatusCounts(),
              users: [],
            };
          }

          const branchData = regionData.branches[branchKey];
          const userNorm = String(item.user_id || "")
            .trim()
            .toLowerCase();
          const rawUserCounts = userCountsMap?.get(userNorm) || {};
          const userCounts = {};

          statusConfig.forEach((s) => {
            const count = Number(rawUserCounts[s.key] || 0);
            userCounts[s.key] = count;
            branchData[s.key] += count;
            regionData[s.key] += count;
            overallCounts[s.key] += count;
          });

          branchData.users.push({
            user_id: item.user_id,
            view_user_id: item.view_user_id,
            user_name: item.user_name,
            ...userCounts,
          });
        });

        const region_branches_usersCounts = Object.values(regionMap).map(
          (region) => ({
            ...region,
            branches: Object.values(region.branches),
          }),
        );

        return {
          ...overallCounts,
          region_branches_usersCounts,
        };
      };

      const reports = periods.map((period) => {
        const baseReport = {
          all_counts: allCustomerMap.get(period.key) ?? 0,
          ...(formCompletedMap.get(period.key) || emptyFormCompleted()),
          RA_counts: buildPeriodRoleCounts(
            raUsersRows,
            RA_TRACK_STATUSES,
            raPeriodCountsMap.get(period.key),
          ),
          HR_counts: buildPeriodRoleCounts(
            hrUsersRows,
            HR_TRACK_STATUSES,
            hrPeriodCountsMap.get(period.key),
          ),
        };

        if (reportType === "day") {
          return {
            date: period.date,
            ...baseReport,
          };
        }

        return {
          month: period.month,
          start_date: period.start_date,
          end_date: period.end_date,
          ...baseReport,
        };
      });

      // -----------------------------------------
      // 5. RESPONSE
      // -----------------------------------------
      return reportType === "day"
        ? { date_wise_reports: reports }
        : { month_wise_reports: reports };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getAccountsReportsCounts: async (
    user_ids,
    start_date,
    end_date,
    region_id,
    branch_id,
    convenience_fees_type,
  ) => {
    try {
      let saleVolumeQuery = `SELECT IFNULL(SUM(pm.total_amount), 0) AS sale_volume,
      IFNULL(SUM(pm.gst_amount), 0) AS gst_amount
       FROM customers AS c
         INNER JOIN payment_master AS pm ON c.lead_id = pm.lead_id
          INNER JOIN lead_master AS l ON l.id = c.lead_id
          LEFT JOIN users AS au ON
                        l.assigned_to = au.user_id
                        LEFT JOIN branches AS b ON
                        au.branch_id = b.id
                    LEFT JOIN region AS re ON
                        b.region_id = re.id
                         WHERE 1 = 1`;

      // convenience_fee = "yes" or "no"
      console.log("Received:", convenience_fees_type);

      const includeConvenienceFees =
        String(convenience_fees_type || "")
          .trim()
          .toLowerCase() === "yes";
      console.log("Include fees:", includeConvenienceFees);

      let collectionQuery = ` SELECT (IFNULL(SUM(pt.amount), 0) ${includeConvenienceFees ? `+ IFNULL(SUM(pt.convenience_fees), 0)` : ""}) AS collection FROM customers AS c
         INNER JOIN payment_master AS pm ON c.lead_id = pm.lead_id
          INNER JOIN lead_master AS l ON l.id = c.lead_id
          INNER JOIN payment_trans AS pt ON pt.payment_master_id = pm.id
          LEFT JOIN users AS au ON
                        l.assigned_to = au.user_id
                        LEFT JOIN branches AS b ON
                        au.branch_id = b.id
                    LEFT JOIN region AS re ON
                        b.region_id = re.id
           WHERE pt.payment_status <> 'Rejected'`;

      let totalCollectionQuery = `
  SELECT
    (
      IFNULL(SUM(pt.amount), 0)
      ${includeConvenienceFees ? `+ IFNULL(SUM(pt.convenience_fees), 0)` : ""}
    ) AS total_collection
  FROM lead_master AS l
  INNER JOIN customers AS c
    ON c.lead_id = l.id
  INNER JOIN payment_master AS pm
    ON pm.lead_id = c.lead_id
  INNER JOIN payment_trans AS pt
    ON pt.payment_master_id = pm.id
  LEFT JOIN users AS au
    ON l.assigned_to = au.user_id
  LEFT JOIN branches AS b
    ON au.branch_id = b.id
  LEFT JOIN region AS re
    ON b.region_id = re.id
  WHERE pt.payment_status <> 'Rejected'
`;

      let paymentBankQuery = `
  SELECT

     IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 1 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS cash,
 IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 2 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sbi_pos,
  IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 3 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sbi_bank,
  IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 4 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS upi,
  IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 5 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS razorPay,
  IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 6 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS razorPay_upi,
   IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 7 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS axis_bank,
   IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 8 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS hdfc_bank,
   IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 9 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS tds,
   IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 10 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS razorPay_pos,
   IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 11 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS kotak,
   IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 12 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS card_pos,
   IFNULL(
  SUM(
    CASE
      WHEN pt.paymode_id = 13 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS bank,

  IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id in (1,12) THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_cash,
   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id = 2 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_sbi_pos,
   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id in (3,13) THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_razorPay_pos,
   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id in (4,14) THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_sbi_gpay,
   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id in (5,10) THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_hdfc,
   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id in (6,11) THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_bandhan,
 IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id in (7,16) THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_razorPay,
   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id in (8,17) THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_razorPay_upi,
   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id = 9 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_sbi,

   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id in (15,19,21) THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_kotak_blr,
   
   IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id = 18 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_sbi_blr,
    IFNULL(
  SUM(
    CASE
      WHEN pt.bank_id = 20 THEN
        IFNULL(pt.amount, 0)
        ${includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""}
      ELSE 0
    END
  ),
  0
) AS sub_bandhan_blr
    
  FROM lead_master AS l
  INNER JOIN customers AS c
    ON c.lead_id = l.id
  INNER JOIN payment_master AS pm
    ON pm.lead_id = c.lead_id
  INNER JOIN payment_trans AS pt
    ON pt.payment_master_id = pm.id
  LEFT JOIN users AS au
    ON l.assigned_to = au.user_id
  LEFT JOIN branches AS b
    ON au.branch_id = b.id
  LEFT JOIN region AS re
    ON b.region_id = re.id
  WHERE pt.payment_status <> 'Rejected'
`;

      let newPaymentQuery = `
  SELECT
    (
      IFNULL(SUM(pt.amount), 0)
      ${includeConvenienceFees ? `+ IFNULL(SUM(pt.convenience_fees), 0)` : ""}
    ) AS new_payment
  FROM lead_master AS l
  INNER JOIN customers AS c
    ON c.lead_id = l.id
  INNER JOIN payment_master AS pm
    ON pm.lead_id = c.lead_id
    left join(
    select min(id)as min_id, payment_master_id from payment_trans group by payment_master_id
    )as minpm on minpm.payment_master_id= pm.id
  inner join payment_trans pt on pt.id = minpm.min_id
  LEFT JOIN users AS au
    ON l.assigned_to = au.user_id
  LEFT JOIN branches AS b
    ON au.branch_id = b.id
  LEFT JOIN region AS re
    ON b.region_id = re.id
  WHERE pt.payment_status <> 'Rejected'
`;

      let rePaymentQuery = `
  SELECT
    (
      IFNULL(SUM(pt.amount), 0)
      ${includeConvenienceFees ? `+ IFNULL(SUM(pt.convenience_fees), 0)` : ""}
    ) AS re_payment
  FROM lead_master AS l
  INNER JOIN customers AS c
    ON c.lead_id = l.id
  INNER JOIN payment_master AS pm
    ON pm.lead_id = c.lead_id
  INNER JOIN payment_trans AS pt
    ON pt.payment_master_id = pm.id
  INNER JOIN (
    SELECT
      MIN(id) AS min_id,
      payment_master_id
    FROM payment_trans
    GROUP BY payment_master_id
  ) AS minpm
    ON minpm.payment_master_id = pm.id
  LEFT JOIN users AS au
    ON l.assigned_to = au.user_id
  LEFT JOIN branches AS b
    ON au.branch_id = b.id
  LEFT JOIN region AS re
    ON b.region_id = re.id
  WHERE pt.id > minpm.min_id AND pt.payment_status <> 'Rejected'
`;

      let verfiypending = `  SELECT
        IFNULL(SUM(CASE
            WHEN pt.payment_status = 'Verify Pending'
              AND c.status <> 'Form Pending'
            THEN pt.amount ${includeConvenienceFees ? "+ IFNULL(pt.convenience_fees, 0)" : ""}
            ELSE 0
        END), 0) AS verify_pending,

        IFNULL(SUM(CASE
            WHEN pt.payment_status = 'Verified'
            THEN pt.amount ${includeConvenienceFees ? "+ IFNULL(pt.convenience_fees, 0)" : ""}
            ELSE 0
        END), 0) AS verified,

        IFNULL(SUM(CASE
            WHEN pt.payment_status = 'Rejected'
            THEN pt.amount ${includeConvenienceFees ? "+ IFNULL(pt.convenience_fees, 0)" : ""}
            ELSE 0
        END), 0) AS rejected

FROM customers AS c
INNER JOIN payment_master AS pm
    ON c.lead_id = pm.lead_id
INNER JOIN lead_master AS l
    ON l.id = c.lead_id
INNER JOIN payment_trans AS pt
    ON pt.payment_master_id = pm.id
LEFT JOIN users AS au
    ON l.assigned_to = au.user_id
LEFT JOIN branches AS b
    ON au.branch_id = b.id
LEFT JOIN region AS re
    ON b.region_id = re.id 
    where 1 = 1 `;

      let bucketCountQuery = `
    SELECT
        COUNT(DISTINCT c.id) AS admission_total
    FROM lead_master AS l
    JOIN customers AS c
        ON c.lead_id = l.id
    LEFT JOIN users AS au
        ON l.assigned_to = au.user_id
    LEFT JOIN branches AS b
        ON au.branch_id = b.id
    LEFT JOIN region AS re
        ON b.region_id = re.id
    WHERE 1 = 1
`;

      const saleVolumeParams = [];
      const collectionParams = [];
      const totalCollectionParams = [];
      const paymentBankParams = [];
      const verifyPendingParms = [];
      const newPaymentParam = [];
      const rePaymentParam = [];
      const allCustomerParam = [];
      // Handle user_ids parameter for both queries

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");

          saleVolumeQuery += ` AND l.assigned_to IN (${placeholders})`;
          collectionQuery += ` AND l.assigned_to IN (${placeholders})`;

          totalCollectionQuery += ` AND l.assigned_to IN (${placeholders})`;
          paymentBankQuery += ` AND l.assigned_to IN (${placeholders})`;
          verfiypending += ` AND l.assigned_to IN (${placeholders})`;
          newPaymentQuery += ` AND l.assigned_to IN (${placeholders})`;
          rePaymentQuery += ` AND l.assigned_to IN (${placeholders})`;
          bucketCountQuery += ` AND l.assigned_to IN (${placeholders})`;

          saleVolumeParams.push(...user_ids);
          collectionParams.push(...user_ids);

          totalCollectionParams.push(...user_ids);
          paymentBankParams.push(...user_ids);
          verifyPendingParms.push(...user_ids);
          newPaymentParam.push(...user_ids);
          rePaymentParam.push(...user_ids);
          allCustomerParam.push(...user_ids);
        }
      }

      if (start_date && end_date) {
        saleVolumeQuery += ` and
        COALESCE(c.date_of_joining, c.created_date) >= ?
        AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
        collectionQuery += ` and
        COALESCE(c.date_of_joining, c.created_date) >= ?
        AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;

        totalCollectionQuery += ` AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?`;
        paymentBankQuery += ` AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?`;
        verfiypending += ` AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?`;
        newPaymentQuery += ` AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?`;
        rePaymentQuery += ` AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?`;
        bucketCountQuery += ` and
        COALESCE(c.date_of_joining, c.created_date) >= ?
        AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)
      `;

        saleVolumeParams.push(start_date, end_date);
        collectionParams.push(start_date, end_date);

        totalCollectionParams.push(start_date, end_date);
        paymentBankParams.push(start_date, end_date);
        verifyPendingParms.push(start_date, end_date);
        newPaymentParam.push(start_date, end_date);
        rePaymentParam.push(start_date, end_date);
        allCustomerParam.push(start_date, end_date);
      }

      if (region_id) {
        saleVolumeQuery += ` AND re.id = ?`;
        collectionQuery += ` AND re.id = ?`;
        totalCollectionQuery += ` AND re.id = ?`;
        paymentBankQuery += ` AND re.id = ?`;
        verfiypending += ` AND re.id = ?`;
        newPaymentQuery += ` AND re.id = ?`;
        rePaymentQuery += ` AND re.id = ?`;
        bucketCountQuery += ` AND re.id = ?`;

        saleVolumeParams.push(region_id);
        collectionParams.push(region_id);
        totalCollectionParams.push(region_id);
        paymentBankParams.push(region_id);
        verifyPendingParms.push(region_id);
        newPaymentParam.push(region_id);
        rePaymentParam.push(region_id);
        allCustomerParam.push(region_id);
      }

      // 5. BRANCH FILTER
      if (branch_id) {
        saleVolumeQuery += ` AND b.id = ?`;
        collectionQuery += ` AND b.id = ?`;
        totalCollectionQuery += ` AND b.id = ?`;
        paymentBankQuery += ` AND b.id = ?`;
        verfiypending += ` AND b.id = ?`;
        newPaymentQuery += ` AND b.id = ?`;
        rePaymentQuery += ` AND b.id = ?`;
        bucketCountQuery += ` AND b.id = ?`;

        saleVolumeParams.push(branch_id);
        collectionParams.push(branch_id);
        totalCollectionParams.push(branch_id);
        paymentBankParams.push(branch_id);
        verifyPendingParms.push(branch_id);
        newPaymentParam.push(branch_id);
        rePaymentParam.push(branch_id);
        allCustomerParam.push(branch_id);
      }

      // -----------------------------------------
      // COMMON USER WISE QUERY BUILDER
      // -----------------------------------------

      const selectedUserIds = Array.isArray(user_ids) ? user_ids : [];

      const buildUserWiseQuery = (
        fromSql,
        amountSql,
        conditions,
        conditionParams = [],
        userIds = [],
      ) => {
        let query = `
    SELECT
      CASE
        WHEN su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
          THEN 'Chennai'
        WHEN su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
          THEN 'Bangalore'
        WHEN su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
          THEN 'Hub'
      END AS region_name,

      r.id AS region_id,
      b.id AS branch_id,
      b.name AS branch_name,
      su.user_id,
      su.view_user_id,
      su.user_name,
      IFNULL(ua.amount, 0) AS amount,
      IFNULL(ua.customer_count, 0) AS customer_count

    FROM users su

    LEFT JOIN branches b
      ON b.id = su.branch_id

    LEFT JOIN region r
      ON r.id = b.region_id

    LEFT JOIN (
      SELECT
        l.assigned_to,
        ${amountSql} AS amount,
        COUNT(DISTINCT c.id) AS customer_count

      FROM ${fromSql}

      WHERE 1 = 1
      ${conditions.length ? `AND ${conditions.join(" AND ")}` : ""}

      GROUP BY l.assigned_to

    ) ua
      ON ua.assigned_to = su.user_id

    WHERE
      JSON_CONTAINS(
        su.roles,
        '{"role_id": 2}',
        '$'
      ) = 1

      AND su.is_active = 1

      AND (
        su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
        OR su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
        OR su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
      )
  `;

        // 1. First: date and other subquery parameters
        const params = [...conditionParams];

        // 2. Region filter
        if (region_id) {
          query += ` AND r.id = ?`;
          params.push(region_id);
        }

        // 3. Branch filter
        if (branch_id) {
          query += ` AND b.id = ?`;
          params.push(branch_id);
        }

        // 4. Selected user filter
        if (userIds.length) {
          query += ` AND su.user_id IN (${userIds.map(() => "?").join(", ")})`;
          params.push(...userIds);
        }

        query += ` ORDER BY region_name, b.id, su.user_id`;

        return { query, params };
      };

      // -----------------------------------------
      // COMMON HIERARCHY BUILDER
      // -----------------------------------------

      const buildUserCustomerCounts = (rows) => {
        const regionMap = {};

        rows.forEach((item) => {
          const regionKey = item.region_name;

          if (!regionMap[regionKey]) {
            regionMap[regionKey] = {
              region: regionKey,
              region_id: item.region_id,
              total: 0,
              total_customer_count: 0,
              branches: {},
            };
          }

          const regionData = regionMap[regionKey];
          const branchKey = item.branch_id ?? "no_branch";

          if (!regionData.branches[branchKey]) {
            regionData.branches[branchKey] = {
              branch_id: item.branch_id,
              branch_name: item.branch_name,
              total: 0,
              customer_count: 0,
              users: [],
            };
          }

          const branchData = regionData.branches[branchKey];
          const amount = Number(item.amount || 0);

          const customerCount = Number(item.customer_count || 0);

          branchData.customer_count += customerCount;
          regionData.total_customer_count += customerCount;

          branchData.users.push({
            user_id: item.user_id,
            view_user_id: item.view_user_id,
            user_name: item.user_name,
            amount: amount.toFixed(2),
            customer_count: customerCount,
          });

          branchData.total += amount;
          regionData.total += amount;
        });

        return Object.values(regionMap).map((region) => ({
          ...region,
          total: region.total.toFixed(2),

          branches: Object.values(region.branches).map((branch) => ({
            ...branch,
            total: branch.total.toFixed(2),
          })),
        }));
      };

      // -----------------------------------------
      // COMMON SQL BASE
      // -----------------------------------------

      const joiningDateCondition = [];
      const invoiceDateCondition = [];

      const joiningDateParams = [];
      const invoiceDateParams = [];

      if (start_date && end_date) {
        joiningDateCondition.push(`
    COALESCE(c.date_of_joining, c.created_date) >= ?
  `);

        joiningDateCondition.push(`
    COALESCE(c.date_of_joining, c.created_date)
      < DATE_ADD(?, INTERVAL 1 DAY)
  `);

        joiningDateParams.push(start_date, end_date);

        invoiceDateCondition.push(`
    CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?
  `);

        invoiceDateParams.push(start_date, end_date);
      }

      const paymentAmountSql = `
  IFNULL(SUM(pt.amount), 0)
  ${includeConvenienceFees ? `+ IFNULL(SUM(pt.convenience_fees), 0)` : ""}
`;

      // -----------------------------------------
      // 1. SALE VOLUME USER QUERY
      // -----------------------------------------

      const saleUserQuery = buildUserWiseQuery(
        `
    customers c
    INNER JOIN payment_master pm
      ON pm.lead_id = c.lead_id
    INNER JOIN lead_master l
      ON l.id = c.lead_id
  `,
        `IFNULL(SUM(pm.total_amount), 0)`,
        joiningDateCondition,
        joiningDateParams,
        selectedUserIds,
      );

      // -----------------------------------------
      // 2. COLLECTION USER QUERY
      // Customer joining date
      // -----------------------------------------

      const collectionUserQuery = buildUserWiseQuery(
        `
    customers c
    INNER JOIN payment_master pm
      ON pm.lead_id = c.lead_id
    INNER JOIN lead_master l
      ON l.id = c.lead_id
    INNER JOIN payment_trans pt
      ON pt.payment_master_id = pm.id
  `,
        paymentAmountSql,
        [`pt.payment_status <> 'Rejected'`, ...joiningDateCondition],
        joiningDateParams,
        selectedUserIds,
      );

      // -----------------------------------------
      // 3. TOTAL COLLECTION USER QUERY
      // Invoice date
      // -----------------------------------------

      const totalCollectionUserQuery = buildUserWiseQuery(
        `
    customers c
    INNER JOIN payment_master pm
      ON pm.lead_id = c.lead_id
    INNER JOIN lead_master l
      ON l.id = c.lead_id
    INNER JOIN payment_trans pt
      ON pt.payment_master_id = pm.id
  `,
        paymentAmountSql,
        [`pt.payment_status <> 'Rejected'`, ...invoiceDateCondition],
        invoiceDateParams,
        selectedUserIds,
      );

      // -----------------------------------------
      // 4. NEW PAYMENT USER QUERY
      // First payment transaction
      // -----------------------------------------

      const newPaymentUserQuery = buildUserWiseQuery(
        `
    customers c
    INNER JOIN payment_master pm
      ON pm.lead_id = c.lead_id
    INNER JOIN lead_master l
      ON l.id = c.lead_id

    INNER JOIN (
      SELECT
        MIN(id) AS min_id,
        payment_master_id
      FROM payment_trans
      GROUP BY payment_master_id
    ) minpm
      ON minpm.payment_master_id = pm.id

    INNER JOIN payment_trans pt
      ON pt.id = minpm.min_id
  `,
        paymentAmountSql,
        [`pt.payment_status <> 'Rejected'`, ...invoiceDateCondition],
        invoiceDateParams,
        selectedUserIds,
      );

      // -----------------------------------------
      // 5. RE-PAYMENT USER QUERY
      // Subsequent payment transactions
      // -----------------------------------------

      const rePaymentUserQuery = buildUserWiseQuery(
        `
    customers c
    INNER JOIN payment_master pm
      ON pm.lead_id = c.lead_id
    INNER JOIN lead_master l
      ON l.id = c.lead_id

    INNER JOIN payment_trans pt
      ON pt.payment_master_id = pm.id

    INNER JOIN (
      SELECT
        MIN(id) AS min_id,
        payment_master_id
      FROM payment_trans
      GROUP BY payment_master_id
    ) minpm
      ON minpm.payment_master_id = pm.id
  `,
        paymentAmountSql,
        [
          `pt.id > minpm.min_id`,
          `pt.payment_status <> 'Rejected'`,
          ...invoiceDateCondition,
        ],
        invoiceDateParams,
        selectedUserIds,
      );

      const [
        [getSaleVolume],
        [getCollection],
        [getTotalCollection],
        [getPaymentBank],
        [getVerifyPendings],
        [getNewPayment],
        [getRepayment],
        [getAllcustomer],

        [saleVolumeUserRows],
        [collectionUserRows],
        [totalCollectionUserRows],
        [newPaymentUserRows],
        [rePaymentUserRows],
      ] = await Promise.all([
        pool.query(saleVolumeQuery, saleVolumeParams),
        pool.query(collectionQuery, collectionParams),
        pool.query(totalCollectionQuery, totalCollectionParams),
        pool.query(paymentBankQuery, paymentBankParams),
        pool.query(verfiypending, verifyPendingParms),
        pool.query(newPaymentQuery, newPaymentParam),
        pool.query(rePaymentQuery, rePaymentParam),
        pool.query(bucketCountQuery, allCustomerParam),

        pool.query(saleUserQuery.query, saleUserQuery.params),
        pool.query(collectionUserQuery.query, collectionUserQuery.params),
        pool.query(
          totalCollectionUserQuery.query,
          totalCollectionUserQuery.params,
        ),
        pool.query(newPaymentUserQuery.query, newPaymentUserQuery.params),
        pool.query(rePaymentUserQuery.query, rePaymentUserQuery.params),
      ]);

      // -----------------------------------------
      // BUILD ALL 6 USER WISE MODELS
      // -----------------------------------------

      const saleVolumeUserCustomerCounts =
        buildUserCustomerCounts(saleVolumeUserRows);

      const collectionUserCustomerCounts =
        buildUserCustomerCounts(collectionUserRows);

      const totalCollectionUserCustomerCounts = buildUserCustomerCounts(
        totalCollectionUserRows,
      );

      const newPaymentUserCustomerCounts =
        buildUserCustomerCounts(newPaymentUserRows);

      const rePaymentUserCustomerCounts =
        buildUserCustomerCounts(rePaymentUserRows);

      // -----------------------------------------
      // PENDING PAYMENT USER WISE
      // SALE VOLUME - COLLECTION
      // -----------------------------------------

      const collectionAmountMap = new Map(
        collectionUserRows.map((item) => [
          item.user_id,
          Number(item.amount || 0),
        ]),
      );

      const pendingPaymentUserRows = saleVolumeUserRows.map((item) => ({
        ...item,
        amount:
          Number(item.amount || 0) -
          (collectionAmountMap.get(item.user_id) || 0),
      }));

      const pendingPaymentUserCustomerCounts = buildUserCustomerCounts(
        pendingPaymentUserRows,
      );

      return {
        sale_volume: parseFloat(getSaleVolume[0].sale_volume).toFixed(2),
        gst_amount: parseFloat(getSaleVolume[0].gst_amount).toFixed(2),
        course_fees: (
          parseFloat(getSaleVolume[0].sale_volume) -
          parseFloat(getSaleVolume[0].gst_amount)
        ).toFixed(2),

        total_collection: parseFloat(
          getTotalCollection[0].total_collection,
        ).toFixed(2),
        pending_payment: (
          parseFloat(getSaleVolume[0].sale_volume) -
          parseFloat(getCollection[0].collection)
        ).toFixed(2),
        need_to_verify: parseFloat(getVerifyPendings[0].verify_pending).toFixed(
          2,
        ),
        verified: parseFloat(getVerifyPendings[0].verified).toFixed(2),
        rejected: parseFloat(getVerifyPendings[0].rejected).toFixed(2),
        new_payment: parseFloat(getNewPayment[0].new_payment).toFixed(2),
        re_payment: parseFloat(getRepayment[0].re_payment).toFixed(2),
        collection: parseFloat(getCollection[0].collection).toFixed(2),
        admission_total: getAllcustomer[0].admission_total,
        payments: {
          cash: getPaymentBank[0].cash,
          sbi_pos: getPaymentBank[0].sbi_pos,
          sbi_bank: getPaymentBank[0].sbi_bank,
          upi: getPaymentBank[0].upi,
          razorPay: getPaymentBank[0].razorPay,
          razorPay_upi: getPaymentBank[0].razorPay_upi,
          axis_bank: getPaymentBank[0].axis_bank,
          hdfc_bank: getPaymentBank[0].hdfc_bank,
          tds: getPaymentBank[0].tds,
          razorPay_pos: getPaymentBank[0].razorPay_pos,
          kotak: getPaymentBank[0].kotak,
          card_pos: getPaymentBank[0].card_pos,
          bank: getPaymentBank[0].bank,
        },

        subPaymentBanks: {
          cash: getPaymentBank[0].sub_cash,
          sbi_pos: getPaymentBank[0].sub_sbi_pos,
          razorPay_pos: getPaymentBank[0].sub_razorPay_pos,
          sbi_gpay: getPaymentBank[0].sub_sbi_gpay,
          hdfc: getPaymentBank[0].sub_hdfc,
          bandhan: getPaymentBank[0].sub_bandhan,
          razorPay: getPaymentBank[0].sub_razorPay,
          razorPay_upi: getPaymentBank[0].sub_razorPay_upi,
          sbi: getPaymentBank[0].sub_sbi,
          kotak_blr: getPaymentBank[0].sub_kotak_blr,
          sbi_blr: getPaymentBank[0].sub_sbi_blr,
          bandhan_blr: getPaymentBank[0].sub_bandhan_blr,
        },

        sale_volume_new: {
          total: parseFloat(getSaleVolume[0].sale_volume).toFixed(2),
          user_customer_counts: saleVolumeUserCustomerCounts,
        },

        total_collection_new: {
          total: parseFloat(getTotalCollection[0].total_collection).toFixed(2),
          user_customer_counts: totalCollectionUserCustomerCounts,
        },

        pending_payment_new: {
          total: (
            parseFloat(getSaleVolume[0].sale_volume) -
            parseFloat(getCollection[0].collection)
          ).toFixed(2),
          user_customer_counts: pendingPaymentUserCustomerCounts,
        },

        new_payment_new: {
          total: parseFloat(getNewPayment[0].new_payment).toFixed(2),
          user_customer_counts: newPaymentUserCustomerCounts,
        },

        re_payment_new: {
          total: parseFloat(getRepayment[0].re_payment).toFixed(2),
          user_customer_counts: rePaymentUserCustomerCounts,
        },

        collection_new: {
          total: parseFloat(getCollection[0].collection).toFixed(2),
          user_customer_counts: collectionUserCustomerCounts,
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },
  getAccountsDetailsReports: async (
    user_ids,
    start_date,
    end_date,
    region_id,
    branch_id,
    convenience_fees_type,
    date_type,
  ) => {
    try {
      if (!start_date || !end_date) {
        throw new Error("start_date and end_date are required");
      }

      if (String(date_type).trim().toLowerCase() === "month") {
        const startDate = new Date(`${start_date}T00:00:00.000Z`);
        const endDate = new Date(`${end_date}T00:00:00.000Z`);

        if (
          isNaN(startDate.getTime()) ||
          isNaN(endDate.getTime()) ||
          startDate > endDate
        ) {
          throw new Error("Invalid date range");
        }

        const formatDate = (date) => date.toISOString().slice(0, 10);

        // -----------------------------------------
        // CUSTOM MONTH: 26TH TO 25TH
        // -----------------------------------------

        const getMonthPeriod = (date) => {
          const d = new Date(date);

          let periodStart;
          let periodEnd;

          if (d.getUTCDate() >= 26) {
            periodStart = new Date(
              Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 26),
            );

            periodEnd = new Date(
              Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 25),
            );
          } else {
            periodStart = new Date(
              Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 1, 26),
            );

            periodEnd = new Date(
              Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 25),
            );
          }

          return {
            start_date: formatDate(periodStart),
            end_date: formatDate(periodEnd),

            month: periodEnd.toLocaleString("en-US", {
              month: "long",
              timeZone: "UTC",
            }),

            year: periodEnd.getUTCFullYear(),

            startDateObject: periodStart,
          };
        };

        const firstPeriod = getMonthPeriod(startDate);
        const lastPeriod = getMonthPeriod(endDate);

        const monthlyPeriods = [];

        let currentPeriod = new Date(firstPeriod.startDateObject);

        // -----------------------------------------
        // GENERATE MONTH PERIODS
        // -----------------------------------------

        while (currentPeriod <= lastPeriod.startDateObject) {
          const period = getMonthPeriod(currentPeriod);

          monthlyPeriods.push({
            start_date: period.start_date,
            end_date: period.end_date,
            month: period.month,
            year: period.year,
          });

          currentPeriod = new Date(
            Date.UTC(
              currentPeriod.getUTCFullYear(),
              currentPeriod.getUTCMonth() + 1,
              26,
            ),
          );
        }

        // -----------------------------------------
        // CALCULATE EACH MONTH SEPARATELY
        // EXISTING AGGREGATE API LOGIC
        // -----------------------------------------

        const monthlyReports = await Promise.all(
          monthlyPeriods.map(async (period) => {
            const report = await ReportModel.getAccountsReportsCounts(
              user_ids,
              period.start_date,
              period.end_date,
              region_id,
              branch_id,
              convenience_fees_type,
            );

            return {
              month: period.month,
              year: period.year,

              start_date: period.start_date,
              end_date: period.end_date,

              ...report,
            };
          }),
        );

        return {
          month_wise_reports: monthlyReports,
        };
      }

      if (!start_date || !end_date) {
        throw new Error("start_date and end_date are required");
      }

      const startDate = new Date(`${start_date}T00:00:00.000Z`);
      const endDate = new Date(`${end_date}T00:00:00.000Z`);

      if (
        isNaN(startDate.getTime()) ||
        isNaN(endDate.getTime()) ||
        startDate > endDate
      ) {
        throw new Error("Invalid date range");
      }

      const dates = [];
      const currentDate = new Date(startDate);

      while (currentDate <= endDate) {
        dates.push(currentDate.toISOString().slice(0, 10));
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);
      }

      const includeConvenienceFees =
        String(convenience_fees_type || "")
          .trim()
          .toLowerCase() === "yes";

      const paymentAmountSql = `
      IFNULL(SUM(pt.amount), 0)
      ${includeConvenienceFees ? `+ IFNULL(SUM(pt.convenience_fees), 0)` : ""}
    `;

      // -----------------------------------------
      // COMMON FILTER BUILDER
      // -----------------------------------------

      const buildFilters = (dateCondition) => {
        const conditions = [dateCondition];
        const params = [start_date, end_date];

        if (Array.isArray(user_ids) && user_ids.length > 0) {
          conditions.push(
            `l.assigned_to IN (${user_ids.map(() => "?").join(",")})`,
          );
          params.push(...user_ids);
        }

        if (region_id) {
          conditions.push(`re.id = ?`);
          params.push(region_id);
        }

        if (branch_id) {
          conditions.push(`b.id = ?`);
          params.push(branch_id);
        }

        return {
          where: conditions.join(" AND "),
          params,
        };
      };

      const joiningDateFilter = buildFilters(`
      DATE(COALESCE(c.date_of_joining, c.created_date))
      BETWEEN ? AND ?
    `);

      const invoiceDateFilter = buildFilters(`
      CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?
    `);

      // -----------------------------------------
      // 1. SALE VOLUME - DATE WISE
      // -----------------------------------------

      const saleVolumeQuery = `
      SELECT
        DATE(COALESCE(c.date_of_joining, c.created_date)) AS report_date,
        IFNULL(SUM(pm.total_amount), 0) AS sale_volume,
        IFNULL(SUM(pm.gst_amount), 0) AS gst_amount
      FROM customers c
      INNER JOIN payment_master pm
        ON c.lead_id = pm.lead_id
      INNER JOIN lead_master l
        ON l.id = c.lead_id
      LEFT JOIN users au
        ON l.assigned_to = au.user_id
      LEFT JOIN branches b
        ON au.branch_id = b.id
      LEFT JOIN region re
        ON b.region_id = re.id
      WHERE ${joiningDateFilter.where}
      GROUP BY report_date
    `;

      // -----------------------------------------
      // 2. COLLECTION - CUSTOMER JOINING DATE
      // -----------------------------------------

      const collectionQuery = `
      SELECT
        DATE(COALESCE(c.date_of_joining, c.created_date)) AS report_date,
        (${paymentAmountSql}) AS collection
      FROM customers c
      INNER JOIN payment_master pm
        ON c.lead_id = pm.lead_id
      INNER JOIN lead_master l
        ON l.id = c.lead_id
      INNER JOIN payment_trans pt
        ON pt.payment_master_id = pm.id
      LEFT JOIN users au
        ON l.assigned_to = au.user_id
      LEFT JOIN branches b
        ON au.branch_id = b.id
      LEFT JOIN region re
        ON b.region_id = re.id
      WHERE
        pt.payment_status <> 'Rejected'
        AND ${joiningDateFilter.where}
      GROUP BY report_date
    `;

      // -----------------------------------------
      // 3. TOTAL COLLECTION - INVOICE DATE
      // -----------------------------------------

      const totalCollectionQuery = `
      SELECT
        CAST(pt.invoice_date AS DATE) AS report_date,
        (${paymentAmountSql}) AS total_collection
      FROM lead_master l
      INNER JOIN customers c
        ON c.lead_id = l.id
      INNER JOIN payment_master pm
        ON pm.lead_id = c.lead_id
      INNER JOIN payment_trans pt
        ON pt.payment_master_id = pm.id
      LEFT JOIN users au
        ON l.assigned_to = au.user_id
      LEFT JOIN branches b
        ON au.branch_id = b.id
      LEFT JOIN region re
        ON b.region_id = re.id
      WHERE
        pt.payment_status <> 'Rejected'
        AND ${invoiceDateFilter.where}
      GROUP BY report_date
    `;

      // -----------------------------------------
      // 4. PAYMENT BANKS - INVOICE DATE WISE
      // -----------------------------------------

      const paymentBankColumns = [
        // Main payment modes - paymode_id
        { ids: [1], alias: "cash" },
        { ids: [2], alias: "sbi_pos" },
        { ids: [3], alias: "sbi_bank" },
        { ids: [4], alias: "upi" },
        { ids: [5], alias: "razorPay" },
        { ids: [6], alias: "razorPay_upi" },
        { ids: [7], alias: "axis_bank" },
        { ids: [8], alias: "hdfc_bank" },
        { ids: [9], alias: "tds" },
        { ids: [10], alias: "razorPay_pos" },
        { ids: [11], alias: "kotak" },
        { ids: [12], alias: "card_pos" },
        { ids: [13], alias: "bank" },
      ];

      const subPaymentBankColumns = [
        // Sub banks - bank_id
        { ids: [1, 12], alias: "cash" },
        { ids: [2], alias: "sbi_pos" },
        { ids: [3, 13], alias: "razorPay_pos" },
        { ids: [4, 14], alias: "sbi_gpay" },
        { ids: [5, 10], alias: "hdfc" },
        { ids: [6, 11], alias: "bandhan" },
        { ids: [7, 16], alias: "razorPay" },
        { ids: [8, 17], alias: "razorPay_upi" },
        { ids: [9], alias: "sbi" },
        { ids: [15, 19, 21], alias: "kotak_blr" },
        { ids: [18], alias: "sbi_blr" },
        { ids: [20], alias: "bandhan_blr" },
      ];

      const buildPaymentBankFields = (columns, columnName) =>
        columns
          .map(
            ({ ids, alias }) => `
        IFNULL(
          SUM(
            CASE
              WHEN pt.${columnName} IN (${ids.join(",")}) THEN
                IFNULL(pt.amount, 0)
                ${
                  includeConvenienceFees
                    ? `+ IFNULL(pt.convenience_fees, 0)`
                    : ""
                }
              ELSE 0
            END
          ),
          0
        ) AS ${columnName === "bank_id" ? `sub_${alias}` : alias}
      `,
          )
          .join(",");

      const paymentBankQuery = `
  SELECT
    CAST(pt.invoice_date AS DATE) AS report_date,

    ${buildPaymentBankFields(paymentBankColumns, "paymode_id")},

    ${buildPaymentBankFields(subPaymentBankColumns, "bank_id")}

  FROM lead_master l
  INNER JOIN customers c
    ON c.lead_id = l.id
  INNER JOIN payment_master pm
    ON pm.lead_id = c.lead_id
  INNER JOIN payment_trans pt
    ON pt.payment_master_id = pm.id
  LEFT JOIN users au
    ON l.assigned_to = au.user_id
  LEFT JOIN branches b
    ON au.branch_id = b.id
  LEFT JOIN region re
    ON b.region_id = re.id

  WHERE
    pt.payment_status <> 'Rejected'
    AND ${invoiceDateFilter.where}

  GROUP BY report_date
`;

      // -----------------------------------------
      // 4. NEW PAYMENT - FIRST TRANSACTION
      // -----------------------------------------

      const newPaymentQuery = `
      SELECT
        CAST(pt.invoice_date AS DATE) AS report_date,
        (${paymentAmountSql}) AS new_payment
      FROM lead_master l
      INNER JOIN customers c
        ON c.lead_id = l.id
      INNER JOIN payment_master pm
        ON pm.lead_id = c.lead_id
      INNER JOIN (
        SELECT
          MIN(id) AS min_id,
          payment_master_id
        FROM payment_trans
        GROUP BY payment_master_id
      ) minpm
        ON minpm.payment_master_id = pm.id
      INNER JOIN payment_trans pt
        ON pt.id = minpm.min_id
      LEFT JOIN users au
        ON l.assigned_to = au.user_id
      LEFT JOIN branches b
        ON au.branch_id = b.id
      LEFT JOIN region re
        ON b.region_id = re.id
      WHERE
        pt.payment_status <> 'Rejected'
        AND ${invoiceDateFilter.where}
      GROUP BY report_date
    `;

      // -----------------------------------------
      // 5. RE-PAYMENT - SUBSEQUENT TRANSACTIONS
      // -----------------------------------------

      const rePaymentQuery = `
      SELECT
        CAST(pt.invoice_date AS DATE) AS report_date,
        (${paymentAmountSql}) AS re_payment
      FROM lead_master l
      INNER JOIN customers c
        ON c.lead_id = l.id
      INNER JOIN payment_master pm
        ON pm.lead_id = c.lead_id
      INNER JOIN payment_trans pt
        ON pt.payment_master_id = pm.id
      INNER JOIN (
        SELECT
          MIN(id) AS min_id,
          payment_master_id
        FROM payment_trans
        GROUP BY payment_master_id
      ) minpm
        ON minpm.payment_master_id = pm.id
      LEFT JOIN users au
        ON l.assigned_to = au.user_id
      LEFT JOIN branches b
        ON au.branch_id = b.id
      LEFT JOIN region re
        ON b.region_id = re.id
      WHERE
        pt.id > minpm.min_id
        AND pt.payment_status <> 'Rejected'
        AND ${invoiceDateFilter.where}
      GROUP BY report_date
    `;

      // -----------------------------------------
      // 6. VERIFY PENDING / VERIFIED / REJECTED
      // -----------------------------------------

      const verifyQuery = `
      SELECT
        CAST(pt.invoice_date AS DATE) AS report_date,

        IFNULL(SUM(
          CASE
            WHEN pt.payment_status = 'Verify Pending'
              AND c.status <> 'Form Pending'
            THEN pt.amount
              ${
                includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""
              }
            ELSE 0
          END
        ), 0) AS verify_pending,

        IFNULL(SUM(
          CASE
            WHEN pt.payment_status = 'Verified'
            THEN pt.amount
              ${
                includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""
              }
            ELSE 0
          END
        ), 0) AS verified,

        IFNULL(SUM(
          CASE
            WHEN pt.payment_status = 'Rejected'
            THEN pt.amount
              ${
                includeConvenienceFees ? `+ IFNULL(pt.convenience_fees, 0)` : ""
              }
            ELSE 0
          END
        ), 0) AS rejected

      FROM customers c
      INNER JOIN payment_master pm
        ON c.lead_id = pm.lead_id
      INNER JOIN lead_master l
        ON l.id = c.lead_id
      INNER JOIN payment_trans pt
        ON pt.payment_master_id = pm.id
      LEFT JOIN users au
        ON l.assigned_to = au.user_id
      LEFT JOIN branches b
        ON au.branch_id = b.id
      LEFT JOIN region re
        ON b.region_id = re.id
      WHERE ${invoiceDateFilter.where}
      GROUP BY report_date
    `;

      // -----------------------------------------
      // 7. ADMISSION TOTAL - JOINING DATE
      // -----------------------------------------

      const admissionQuery = `
      SELECT
        DATE(COALESCE(c.date_of_joining, c.created_date)) AS report_date,
        COUNT(DISTINCT c.id) AS admission_total
      FROM lead_master l
      INNER JOIN customers c
        ON c.lead_id = l.id
      LEFT JOIN users au
        ON l.assigned_to = au.user_id
      LEFT JOIN branches b
        ON au.branch_id = b.id
      LEFT JOIN region re
        ON b.region_id = re.id
      WHERE ${joiningDateFilter.where}
      GROUP BY report_date
    `;

      // -----------------------------------------
      // COMMON USER WISE QUERY BUILDER
      // -----------------------------------------

      const buildUserWiseQuery = (
        fromSql,
        amountSql,
        conditions,
        conditionParams,
        dateExpression,
        userIds = [],
      ) => {
        let query = `
    SELECT
      DATE(${dateExpression}) AS report_date,
      l.assigned_to AS user_id,
      ${amountSql} AS amount,
      COUNT(DISTINCT c.id) AS customer_count
    FROM ${fromSql}
    WHERE ${conditions.join(" AND ")}
  `;

        const params = [...conditionParams];

        if (userIds.length > 0) {
          query += ` AND l.assigned_to IN (${userIds.map(() => "?").join(",")})`;
          params.push(...userIds);
        }

        query += ` GROUP BY report_date, l.assigned_to`;

        return {
          query,
          params,
        };
      };

      const joiningUserConditions = [
        `DATE(COALESCE(c.date_of_joining, c.created_date)) BETWEEN ? AND ?`,
      ];

      const invoiceUserConditions = [
        `CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?`,
      ];

      const joiningUserParams = [start_date, end_date];
      const invoiceUserParams = [start_date, end_date];

      const saleUserQuery = buildUserWiseQuery(
        `
        customers c
        INNER JOIN payment_master pm
          ON pm.lead_id = c.lead_id
        INNER JOIN lead_master l
          ON l.id = c.lead_id
      `,
        `IFNULL(SUM(pm.total_amount), 0)`,
        joiningUserConditions,
        joiningUserParams,
        `COALESCE(c.date_of_joining, c.created_date)`,
        Array.isArray(user_ids) ? user_ids : [],
      );

      const collectionUserQuery = buildUserWiseQuery(
        `
        customers c
        INNER JOIN payment_master pm
          ON pm.lead_id = c.lead_id
        INNER JOIN lead_master l
          ON l.id = c.lead_id
        INNER JOIN payment_trans pt
          ON pt.payment_master_id = pm.id
      `,
        paymentAmountSql,
        [`pt.payment_status <> 'Rejected'`, ...joiningUserConditions],
        joiningUserParams,
        `COALESCE(c.date_of_joining, c.created_date)`,
        Array.isArray(user_ids) ? user_ids : [],
      );

      const totalCollectionUserQuery = buildUserWiseQuery(
        `
        customers c
        INNER JOIN payment_master pm
          ON pm.lead_id = c.lead_id
        INNER JOIN lead_master l
          ON l.id = c.lead_id
        INNER JOIN payment_trans pt
          ON pt.payment_master_id = pm.id
      `,
        paymentAmountSql,
        [`pt.payment_status <> 'Rejected'`, ...invoiceUserConditions],
        invoiceUserParams,
        `pt.invoice_date`,
        Array.isArray(user_ids) ? user_ids : [],
      );

      const newPaymentUserQuery = buildUserWiseQuery(
        `
        customers c
        INNER JOIN payment_master pm
          ON pm.lead_id = c.lead_id
        INNER JOIN lead_master l
          ON l.id = c.lead_id
        INNER JOIN (
          SELECT
            MIN(id) AS min_id,
            payment_master_id
          FROM payment_trans
          GROUP BY payment_master_id
        ) minpm
          ON minpm.payment_master_id = pm.id
        INNER JOIN payment_trans pt
          ON pt.id = minpm.min_id
      `,
        paymentAmountSql,
        [`pt.payment_status <> 'Rejected'`, ...invoiceUserConditions],
        invoiceUserParams,
        `pt.invoice_date`,
        Array.isArray(user_ids) ? user_ids : [],
      );

      const rePaymentUserQuery = buildUserWiseQuery(
        `
        customers c
        INNER JOIN payment_master pm
          ON pm.lead_id = c.lead_id
        INNER JOIN lead_master l
          ON l.id = c.lead_id
        INNER JOIN payment_trans pt
          ON pt.payment_master_id = pm.id
        INNER JOIN (
          SELECT
            MIN(id) AS min_id,
            payment_master_id
          FROM payment_trans
          GROUP BY payment_master_id
        ) minpm
          ON minpm.payment_master_id = pm.id
      `,
        paymentAmountSql,
        [
          `pt.id > minpm.min_id`,
          `pt.payment_status <> 'Rejected'`,
          ...invoiceUserConditions,
        ],
        invoiceUserParams,
        `pt.invoice_date`,
        Array.isArray(user_ids) ? user_ids : [],
      );

      // -----------------------------------------
      // ACTIVE SALE USERS
      // Same user selection as existing API
      // -----------------------------------------

      let userListQuery = `
      SELECT
        CASE
          WHEN su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
            THEN 'Chennai'
          WHEN su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
            THEN 'Bangalore'
          WHEN su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
            THEN 'Hub'
        END AS region_name,

        r.id AS region_id,
        b.id AS branch_id,
        b.name AS branch_name,
        su.user_id,
        su.view_user_id,
        su.user_name

      FROM users su
      LEFT JOIN branches b
        ON b.id = su.branch_id
      LEFT JOIN region r
        ON r.id = b.region_id

      WHERE
        JSON_CONTAINS(
          su.roles,
          '{"role_id": 2}',
          '$'
        ) = 1
        AND su.is_active = 1
        AND (
          su.user_id LIKE '%${CONSTANT_STATUS.CHENNAI}%'
          OR su.user_id LIKE '%${CONSTANT_STATUS.BANGALORE}%'
          OR su.user_id LIKE '%${CONSTANT_STATUS.ONLINE}%'
        )
    `;

      const userListParams = [];

      if (region_id) {
        userListQuery += ` AND r.id = ?`;
        userListParams.push(region_id);
      }

      if (branch_id) {
        userListQuery += ` AND b.id = ?`;
        userListParams.push(branch_id);
      }

      if (Array.isArray(user_ids) && user_ids.length > 0) {
        userListQuery += ` AND su.user_id IN (${user_ids.map(() => "?").join(",")})`;
        userListParams.push(...user_ids);
      }

      userListQuery += ` ORDER BY region_name, b.id, su.user_id`;

      // -----------------------------------------
      // EXECUTE ALL QUERIES ONCE
      // -----------------------------------------

      const [
        [saleRows],
        [collectionRows],
        [totalCollectionRows],
        [paymentBankRows],
        [newPaymentRows],
        [rePaymentRows],
        [verifyRows],
        [admissionRows],

        [saleUserRows],
        [collectionUserRows],
        [totalCollectionUserRows],
        [newPaymentUserRows],
        [rePaymentUserRows],

        [users],
      ] = await Promise.all([
        pool.query(saleVolumeQuery, joiningDateFilter.params),
        pool.query(collectionQuery, joiningDateFilter.params),
        pool.query(totalCollectionQuery, invoiceDateFilter.params),
        pool.query(paymentBankQuery, invoiceDateFilter.params),
        pool.query(newPaymentQuery, invoiceDateFilter.params),
        pool.query(rePaymentQuery, invoiceDateFilter.params),
        pool.query(verifyQuery, invoiceDateFilter.params),
        pool.query(admissionQuery, joiningDateFilter.params),

        pool.query(saleUserQuery.query, saleUserQuery.params),
        pool.query(collectionUserQuery.query, collectionUserQuery.params),
        pool.query(
          totalCollectionUserQuery.query,
          totalCollectionUserQuery.params,
        ),
        pool.query(newPaymentUserQuery.query, newPaymentUserQuery.params),
        pool.query(rePaymentUserQuery.query, rePaymentUserQuery.params),

        pool.query(userListQuery, userListParams),
      ]);

      // -----------------------------------------
      // COMMON HELPERS
      // -----------------------------------------

      const getDateKey = (value) => (value ? String(value).slice(0, 10) : "");

      const getDailyRow = (rows, date) =>
        rows.find((row) => getDateKey(row.report_date) === date) || {};

      const amountValue = (value) => Number(value || 0);

      const formatAmount = (value) => amountValue(value).toFixed(2);

      // -----------------------------------------
      // BUILD USER CUSTOMER COUNTS
      // -----------------------------------------

      const buildUserCustomerCounts = (date, metricRows, pending = false) => {
        const metricMap = new Map();

        metricRows.forEach((item) => {
          if (getDateKey(item.report_date) === date) {
            metricMap.set(item.user_id, item);
          }
        });

        const regionMap = {};

        users.forEach((user) => {
          const regionKey = user.region_name;

          if (!regionKey) return;

          if (!regionMap[regionKey]) {
            regionMap[regionKey] = {
              region: regionKey,
              region_id: user.region_id,
              total: 0,
              total_customer_count: 0,
              branches: {},
            };
          }

          const regionData = regionMap[regionKey];
          const branchKey = user.branch_id ?? "no_branch";

          if (!regionData.branches[branchKey]) {
            regionData.branches[branchKey] = {
              branch_id: user.branch_id,
              branch_name: user.branch_name,
              total: 0,
              customer_count: 0,
              users: [],
            };
          }

          const branchData = regionData.branches[branchKey];

          const metric = metricMap.get(user.user_id) || {};

          let amount = amountValue(metric.amount);
          let customerCount = Number(metric.customer_count || 0);

          if (pending) {
            const collectionMetric = metricMap.get(user.user_id) || {};
            amount =
              amountValue(metric.sale_amount) -
              amountValue(collectionMetric.collection_amount);
            customerCount = Number(metric.customer_count || 0);
          }

          branchData.users.push({
            user_id: user.user_id,
            view_user_id: user.view_user_id,
            user_name: user.user_name,
            amount: amount.toFixed(2),
            customer_count: customerCount,
          });

          branchData.customer_count += customerCount;
          regionData.total_customer_count += customerCount;

          branchData.total += amount;
          regionData.total += amount;
        });

        return Object.values(regionMap).map((region) => ({
          ...region,
          total: region.total.toFixed(2),

          branches: Object.values(region.branches).map((branch) => ({
            ...branch,
            total: branch.total.toFixed(2),
          })),
        }));
      };

      // -----------------------------------------
      // PENDING PAYMENT USER DATA
      // SALE VOLUME - COLLECTION
      // -----------------------------------------

      const buildPendingUserRows = (date) => {
        const saleMap = new Map();
        const collectionMap = new Map();

        saleUserRows.forEach((item) => {
          if (getDateKey(item.report_date) === date) {
            saleMap.set(item.user_id, item);
          }
        });

        collectionUserRows.forEach((item) => {
          if (getDateKey(item.report_date) === date) {
            collectionMap.set(item.user_id, item);
          }
        });

        return users.map((user) => {
          const sale = saleMap.get(user.user_id) || {};
          const collection = collectionMap.get(user.user_id) || {};

          return {
            ...user,
            amount: amountValue(sale.amount) - amountValue(collection.amount),
            customer_count: Number(sale.customer_count || 0),
            report_date: date,
          };
        });
      };

      // -----------------------------------------
      // DATE WISE RESPONSE
      // -----------------------------------------

      const dateWiseReports = dates.map((date) => {
        const sale = getDailyRow(saleRows, date);
        const collection = getDailyRow(collectionRows, date);
        const totalCollection = getDailyRow(totalCollectionRows, date);
        const paymentBank = getDailyRow(paymentBankRows, date);
        const newPayment = getDailyRow(newPaymentRows, date);
        const rePayment = getDailyRow(rePaymentRows, date);
        const verify = getDailyRow(verifyRows, date);
        const admission = getDailyRow(admissionRows, date);

        const saleVolume = amountValue(sale.sale_volume);
        const gstAmount = amountValue(sale.gst_amount);
        const collectionAmount = amountValue(collection.collection);
        const totalCollectionAmount = amountValue(
          totalCollection.total_collection,
        );

        const pendingPayment = saleVolume - collectionAmount;

        const pendingUserRows = buildPendingUserRows(date);

        const pendingUserCounts = (() => {
          const regionMap = {};

          pendingUserRows.forEach((item) => {
            const regionKey = item.region_name;

            if (!regionKey) return;

            if (!regionMap[regionKey]) {
              regionMap[regionKey] = {
                region: regionKey,
                region_id: item.region_id,
                total: 0,
                total_customer_count: 0,
                branches: {},
              };
            }

            const regionData = regionMap[regionKey];
            const branchKey = item.branch_id ?? "no_branch";

            if (!regionData.branches[branchKey]) {
              regionData.branches[branchKey] = {
                branch_id: item.branch_id,
                branch_name: item.branch_name,
                total: 0,
                customer_count: 0,
                users: [],
              };
            }

            const branchData = regionData.branches[branchKey];
            const amount = amountValue(item.amount);
            const customerCount = Number(item.customer_count || 0);

            branchData.users.push({
              user_id: item.user_id,
              view_user_id: item.view_user_id,
              user_name: item.user_name,
              amount: amount.toFixed(2),
              customer_count: customerCount,
            });

            branchData.customer_count += customerCount;
            regionData.total_customer_count += customerCount;
            branchData.total += amount;
            regionData.total += amount;
          });

          return Object.values(regionMap).map((region) => ({
            ...region,
            total: region.total.toFixed(2),
            branches: Object.values(region.branches).map((branch) => ({
              ...branch,
              total: branch.total.toFixed(2),
            })),
          }));
        })();

        return {
          date,

          sale_volume: formatAmount(saleVolume),
          gst_amount: formatAmount(gstAmount),
          course_fees: formatAmount(saleVolume - gstAmount),

          total_collection: formatAmount(totalCollectionAmount),
          pending_payment: formatAmount(pendingPayment),

          need_to_verify: formatAmount(verify.verify_pending),
          verified: formatAmount(verify.verified),
          rejected: formatAmount(verify.rejected),

          new_payment: formatAmount(newPayment.new_payment),
          re_payment: formatAmount(rePayment.re_payment),
          collection: formatAmount(collectionAmount),

          admission_total: Number(admission.admission_total || 0),
          payments: {
            cash: formatAmount(paymentBank.cash),
            sbi_pos: formatAmount(paymentBank.sbi_pos),
            sbi_bank: formatAmount(paymentBank.sbi_bank),
            upi: formatAmount(paymentBank.upi),
            razorPay: formatAmount(paymentBank.razorPay),
            razorPay_upi: formatAmount(paymentBank.razorPay_upi),
            axis_bank: formatAmount(paymentBank.axis_bank),
            hdfc_bank: formatAmount(paymentBank.hdfc_bank),
            tds: formatAmount(paymentBank.tds),
            razorPay_pos: formatAmount(paymentBank.razorPay_pos),
            kotak: formatAmount(paymentBank.kotak),
            card_pos: formatAmount(paymentBank.card_pos),
            bank: formatAmount(paymentBank.bank),
          },

          subPaymentBanks: {
            cash: formatAmount(paymentBank.sub_cash),
            sbi_pos: formatAmount(paymentBank.sub_sbi_pos),
            razorPay_pos: formatAmount(paymentBank.sub_razorPay_pos),
            sbi_gpay: formatAmount(paymentBank.sub_sbi_gpay),
            hdfc: formatAmount(paymentBank.sub_hdfc),
            bandhan: formatAmount(paymentBank.sub_bandhan),
            razorPay: formatAmount(paymentBank.sub_razorPay),
            razorPay_upi: formatAmount(paymentBank.sub_razorPay_upi),
            sbi: formatAmount(paymentBank.sub_sbi),
            kotak_blr: formatAmount(paymentBank.sub_kotak_blr),
            sbi_blr: formatAmount(paymentBank.sub_sbi_blr),
            bandhan_blr: formatAmount(paymentBank.sub_bandhan_blr),
          },

          sale_volume_new: {
            total: formatAmount(saleVolume),
            user_customer_counts: buildUserCustomerCounts(date, saleUserRows),
          },

          total_collection_new: {
            total: formatAmount(totalCollectionAmount),
            user_customer_counts: buildUserCustomerCounts(
              date,
              totalCollectionUserRows,
            ),
          },

          pending_payment_new: {
            total: formatAmount(pendingPayment),
            user_customer_counts: pendingUserCounts,
          },

          new_payment_new: {
            total: formatAmount(newPayment.new_payment),
            user_customer_counts: buildUserCustomerCounts(
              date,
              newPaymentUserRows,
            ),
          },

          re_payment_new: {
            total: formatAmount(rePayment.re_payment),
            user_customer_counts: buildUserCustomerCounts(
              date,
              rePaymentUserRows,
            ),
          },

          collection_new: {
            total: formatAmount(collectionAmount),
            user_customer_counts: buildUserCustomerCounts(
              date,
              collectionUserRows,
            ),
          },
        };
      });

      return {
        date_wise_reports: dateWiseReports,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTrainerPaymentsReportsCounts: async (
    start_date,
    end_date,
    region_id,
    branch_id,
    includeAllTrainers = false,
  ) => {
    try {
      let trainerPaymentQuery = `
      SELECT
        IFNULL(SUM(tpm.request_amount), 0) AS total_master_amount,

        COUNT(tpm.id) AS total_master_count,
       

        COUNT(CASE
          WHEN tpm.status = 'Link Sent'
          THEN 1
        END) AS link_sent_count,

        IFNULL(SUM(CASE
          WHEN tpm.status = 'Link Sent'
          THEN tpm.request_amount
          ELSE 0
        END), 0) AS link_sent_amount,

        COUNT(CASE
          WHEN tpm.status = 'Requested'
          THEN 1
        END) AS requested_count,

        IFNULL(SUM(CASE
          WHEN tpm.status = 'Requested'
          THEN tpm.request_amount
          ELSE 0
        END), 0) AS requested_amount,

        COUNT(CASE
          WHEN tpm.status = 'Awaiting Finance'
          THEN 1
        END) AS awaiting_finance_count,

        IFNULL(SUM(CASE
          WHEN tpm.status = 'Awaiting Finance'
          THEN tpm.request_amount
          ELSE 0
        END), 0) AS awaiting_finance_amount,

        COUNT(CASE
          WHEN tpm.status = 'Paid'
          THEN 1
        END) AS paid_count,

        IFNULL(SUM(CASE
          WHEN tpm.status = 'Paid'
          THEN tpm.paid_amount
          ELSE 0
        END), 0) AS paid_amount,

        COUNT(CASE
          WHEN tpm.status != 'Paid'
          THEN 1
        END) AS balance_count,

        IFNULL(SUM(CASE
          WHEN tpm.status != 'Paid'
          THEN tpm.request_amount
          ELSE 0
        END), 0) AS balance_amount,
         COUNT(CASE
          WHEN tpm.commercial_type = 'Batch'
          THEN 1
        END) AS batch_count,
          IFNULL(SUM(CASE
          WHEN tpm.commercial_type = 'Batch'
          THEN tpm.request_amount
          ELSE 0
        END), 0) AS batch_amount,
        COUNT(CASE
          WHEN tpm.commercial_type = 'Pay Per Head'
          THEN 1
        END) AS pay_per_head_count,
          IFNULL(SUM(CASE
          WHEN tpm.commercial_type = 'Pay Per Head'
          THEN tpm.request_amount
          ELSE 0
        END), 0) AS pay_per_head_amount,
          COUNT(CASE
          WHEN tpm.status in ('Link Sent', 'Requested', 'Awaiting Finance', 'Paid') 
          THEN 1
        END) AS links_dispatched_count,
         IFNULL(SUM(CASE
          WHEN tpm.status in ('Link Sent', 'Requested', 'Awaiting Finance', 'Paid')
          THEN tpm.request_amount
          ELSE 0
        END), 0) AS links_dispatched_amount,
        COUNT(CASE
          WHEN tpm.status in ('Requested', 'Awaiting Finance', 'Paid') 
          THEN 1
        END) AS claim_submitted_count,
         IFNULL(SUM(CASE
          WHEN tpm.status in ('Requested', 'Awaiting Finance', 'Paid')
          THEN tpm.request_amount
          ELSE 0
        END), 0) AS claim_submitted_amount,
        COUNT(DISTINCT CASE
    WHEN tpm.status = 'Paid'
    THEN tpm.trainer_id
END) AS paid_total_trainer_count,
COUNT(DISTINCT CASE
    WHEN tpm.status != 'Paid'
    THEN tpm.trainer_id
END) AS not_paid_total_trainer_count
        

      FROM trainer_payment_master AS tpm

      WHERE 1 = 1
    `;

      const saleVolumeParams = [];

      // DATE FILTER
      if (start_date && end_date) {
        trainerPaymentQuery += `
        AND tpm.bill_raisedate >= ?
        AND tpm.bill_raisedate < DATE_ADD(?, INTERVAL 1 DAY)
      `;

        saleVolumeParams.push(start_date, end_date);
      }

      // REGION / BRANCH FILTER
      if (region_id || branch_id) {
        trainerPaymentQuery += `
        AND EXISTS (
          SELECT 1
          FROM trainer_payment_trans AS tpt

          INNER JOIN trainer_mapping AS tm
            ON tm.id = tpt.trainer_mapping_id

          INNER JOIN customers AS c
            ON c.id = tm.customer_id

          INNER JOIN lead_master AS l
            ON l.id = c.lead_id

          INNER JOIN users AS se
            ON se.user_id = l.assigned_to

          INNER JOIN branches AS sb
            ON sb.id = se.branch_id

          INNER JOIN region AS sr
            ON sr.id = sb.region_id

          WHERE tpt.payment_master_id = tpm.id
      `;

        if (region_id) {
          trainerPaymentQuery += `
          AND sr.id = ?
        `;

          saleVolumeParams.push(region_id);
        }

        if (branch_id) {
          trainerPaymentQuery += `
          AND sb.id = ?
        `;

          saleVolumeParams.push(branch_id);
        }

        trainerPaymentQuery += `
        )
      `;
      }

      const [getSaleVolume] = await pool.query(
        trainerPaymentQuery,
        saleVolumeParams,
      );

      let customerCountQuery = `
  SELECT
    COUNT(DISTINCT CASE
    WHEN tpm.status = 'Paid'
    THEN tm.customer_id
END) AS paid_total_customer_count,
COUNT(DISTINCT CASE
    WHEN tpm.status != 'Paid'
    THEN tm.customer_id
END) AS not_paid_total_customer_count

  FROM trainer_payment_master AS tpm
  INNER JOIN trainer_payment_trans AS tpt
    ON tpt.payment_master_id = tpm.id
  INNER JOIN trainer_mapping AS tm
    ON tm.id = tpt.trainer_mapping_id
  WHERE 1 = 1
`;

      const customerCountParams = [];

      // DATE FILTER
      if (start_date && end_date) {
        customerCountQuery += `
    AND tpm.bill_raisedate >= ?
    AND tpm.bill_raisedate < DATE_ADD(?, INTERVAL 1 DAY)
  `;

        customerCountParams.push(start_date, end_date);
      }

      // REGION / BRANCH FILTER
      if (region_id || branch_id) {
        customerCountQuery += `
    AND EXISTS (
      SELECT 1
      FROM customers AS c
      INNER JOIN lead_master AS l
        ON l.id = c.lead_id
      INNER JOIN users AS se
        ON se.user_id = l.assigned_to
      INNER JOIN branches AS sb
        ON sb.id = se.branch_id
      INNER JOIN region AS sr
        ON sr.id = sb.region_id
      WHERE c.id = tm.customer_id
  `;

        if (region_id) {
          customerCountQuery += ` AND sr.id = ? `;
          customerCountParams.push(region_id);
        }

        if (branch_id) {
          customerCountQuery += ` AND sb.id = ? `;
          customerCountParams.push(branch_id);
        }

        customerCountQuery += ` ) `;
      }

      const [customerCountResult] = await pool.query(
        customerCountQuery,
        customerCountParams,
      );

      let paidCountQuery = `
  SELECT
    COUNT(DISTINCT tm.customer_id) AS customer_paid_count,

    COUNT(DISTINCT tpm.trainer_id) AS trainer_paid_count,

    IFNULL((
      SELECT SUM(tp2.paid_amount)
      FROM trainer_payment AS tp2

      INNER JOIN trainer_payment_master AS tpm2
        ON tpm2.id = tp2.payment_master_id

      WHERE 1 = 1
`;

      const paidCountParams = [];
      const paidAmountParams = [];

      // DATE FILTER
      if (start_date && end_date) {
        paidCountQuery += `
      AND tp2.paid_date >= ?
      AND tp2.paid_date < DATE_ADD(?, INTERVAL 1 DAY)
  `;

        paidAmountParams.push(start_date, end_date);
      }

      // REGION / BRANCH FILTER - SAME CUSTOMER MAPPING MUST MATCH BOTH
      if (region_id || branch_id) {
        paidCountQuery += `
      AND EXISTS (
        SELECT 1
        FROM trainer_payment_trans AS tpt2
        INNER JOIN trainer_mapping AS tm2
          ON tm2.id = tpt2.trainer_mapping_id
        INNER JOIN customers AS c2
          ON c2.id = tm2.customer_id
        INNER JOIN lead_master AS l2
          ON l2.id = c2.lead_id
        INNER JOIN users AS se2
          ON se2.user_id = l2.assigned_to
        INNER JOIN branches AS sb2
          ON sb2.id = se2.branch_id
        WHERE tpt2.payment_master_id = tpm2.id
`;

        if (region_id) {
          paidCountQuery += ` AND sb2.region_id = ? `;
          paidAmountParams.push(region_id);
        }

        if (branch_id) {
          paidCountQuery += ` AND sb2.id = ? `;
          paidAmountParams.push(branch_id);
        }

        paidCountQuery += ` ) `;
      }

      paidCountQuery += `
    ), 0) AS by_paid_amount

  FROM trainer_payment AS tp

  INNER JOIN trainer_payment_master AS tpm
    ON tpm.id = tp.payment_master_id

  INNER JOIN trainer_payment_trans AS tpt
    ON tpt.payment_master_id = tpm.id

  INNER JOIN trainer_mapping AS tm
    ON tm.id = tpt.trainer_mapping_id

  INNER JOIN customers AS c
    ON c.id = tm.customer_id

  INNER JOIN lead_master AS l
    ON l.id = c.lead_id

  INNER JOIN users AS se
    ON se.user_id = l.assigned_to

  INNER JOIN branches AS sb
    ON sb.id = se.branch_id

  INNER JOIN region AS sr
    ON sr.id = sb.region_id

  WHERE 1 = 1
`;

      // MAIN QUERY DATE FILTER
      if (start_date && end_date) {
        paidCountQuery += `
    AND tp.paid_date >= ?
    AND tp.paid_date < DATE_ADD(?, INTERVAL 1 DAY)
  `;

        paidCountParams.push(start_date, end_date);
      }

      // MAIN QUERY REGION FILTER
      if (region_id) {
        paidCountQuery += `
    AND sr.id = ?
  `;

        paidCountParams.push(region_id);
      }

      // MAIN QUERY BRANCH FILTER
      if (branch_id) {
        paidCountQuery += `
    AND sb.id = ?
  `;

        paidCountParams.push(branch_id);
      }

      const [paidCountResult] = await pool.query(paidCountQuery, [
        ...paidAmountParams,
        ...paidCountParams,
      ]);

      let classModeCountQuery = `
  WITH filtered_data AS (
    SELECT
      tpm.id AS master_id,
      tpm.request_amount,
      c.id AS customer_id,
      cm.name AS class_mode

    FROM trainer_payment_master AS tpm

    INNER JOIN trainer_payment_trans AS tpt
      ON tpt.payment_master_id = tpm.id

    INNER JOIN trainer_mapping AS tm
      ON tm.id = tpt.trainer_mapping_id

    INNER JOIN customers AS c
      ON c.id = tm.customer_id

    INNER JOIN class_mode AS cm
      ON cm.id = c.mode_of_class

    INNER JOIN lead_master AS l
      ON l.id = c.lead_id

    INNER JOIN users AS se
      ON se.user_id = l.assigned_to

    INNER JOIN branches AS sb
      ON sb.id = se.branch_id

    INNER JOIN region AS sr
      ON sr.id = sb.region_id

    WHERE 1 = 1
`;

      const classModeCountParams = [];

      // DATE FILTER
      if (start_date && end_date) {
        classModeCountQuery += `
    AND tpm.bill_raisedate >= ?
    AND tpm.bill_raisedate < DATE_ADD(?, INTERVAL 1 DAY)
  `;

        classModeCountParams.push(start_date, end_date);
      }

      // REGION FILTER
      if (region_id) {
        classModeCountQuery += `
    AND sr.id = ?
  `;

        classModeCountParams.push(region_id);
      }

      // BRANCH FILTER
      if (branch_id) {
        classModeCountQuery += `
    AND sb.id = ?
  `;

        classModeCountParams.push(branch_id);
      }

      classModeCountQuery += `
  ),

  master_mode_counts AS (
    SELECT
      master_id,
      class_mode,
      MAX(request_amount) AS request_amount,
      COUNT(DISTINCT customer_id) AS mode_customer_count
    FROM filtered_data
    GROUP BY master_id, class_mode
  ),

  master_customer_counts AS (
    SELECT
      master_id,
      COUNT(DISTINCT customer_id) AS total_customer_count
    FROM filtered_data
    GROUP BY master_id
  ),

  master_mode AS (
    SELECT
      mm.master_id,
      mm.class_mode,
      (mm.request_amount * mm.mode_customer_count / NULLIF(mc.total_customer_count, 0)) AS allocated_amount
    FROM master_mode_counts AS mm
    INNER JOIN master_customer_counts AS mc
      ON mc.master_id = mm.master_id
  ),

  customer_mode AS (
    SELECT
      class_mode,
      COUNT(DISTINCT customer_id) AS customer_count
    FROM filtered_data
    GROUP BY class_mode
  )

  SELECT

    IFNULL((
      SELECT customer_count
      FROM customer_mode
      WHERE class_mode = 'Online'
    ), 0) AS online_customer_count,

    IFNULL((
      SELECT customer_count
      FROM customer_mode
      WHERE class_mode = 'Classroom'
    ), 0) AS classroom_customer_count,

    IFNULL((
      SELECT SUM(allocated_amount)
      FROM master_mode
      WHERE class_mode = 'Online'
    ), 0) AS online_total_amount,

    IFNULL((
      SELECT SUM(allocated_amount)
      FROM master_mode
      WHERE class_mode = 'Classroom'
    ), 0) AS classroom_total_amount
`;

      const [classModeCountResult] = await pool.query(
        classModeCountQuery,
        classModeCountParams,
      );

      let deadlinePaymentQuery = `
  WITH filtered_payment AS (
    SELECT DISTINCT payment_master_id
    FROM trainer_payment
    WHERE 1 = 1
`;

      const deadlinePaymentParams = [];

      // DATE FILTER - PAYMENT PAID DATE
      if (start_date && end_date) {
        deadlinePaymentQuery += `
      AND paid_date >= ?
      AND paid_date < DATE_ADD(?, INTERVAL 1 DAY)
`;
        deadlinePaymentParams.push(start_date, end_date);
      }

      deadlinePaymentQuery += `
  ),

  filtered_data AS (
    SELECT DISTINCT
      tpm.id AS master_id,
      tpm.request_amount,
      tpm.bill_raisedate,
      c.id AS customer_id,
      cm.name AS class_mode
    FROM trainer_payment_master AS tpm
    INNER JOIN filtered_payment AS fp
      ON fp.payment_master_id = tpm.id
    INNER JOIN trainer_payment_trans AS tpt
      ON tpt.payment_master_id = tpm.id
    INNER JOIN trainer_mapping AS tm
      ON tm.id = tpt.trainer_mapping_id
    INNER JOIN customers AS c
      ON c.id = tm.customer_id
    INNER JOIN class_mode AS cm
      ON cm.id = c.mode_of_class
    INNER JOIN lead_master AS l
      ON l.id = c.lead_id
    INNER JOIN users AS se
      ON se.user_id = l.assigned_to
    INNER JOIN branches AS sb
      ON sb.id = se.branch_id
    INNER JOIN region AS sr
      ON sr.id = sb.region_id
    WHERE 1 = 1
`;

      if (region_id) {
        deadlinePaymentQuery += ` AND sr.id = ? `;
        deadlinePaymentParams.push(region_id);
      }

      if (branch_id) {
        deadlinePaymentQuery += ` AND sb.id = ? `;
        deadlinePaymentParams.push(branch_id);
      }

      deadlinePaymentQuery += `
  ),

  master_summary AS (
    SELECT
      master_id,
      MAX(request_amount) AS request_amount,
      MAX(bill_raisedate) AS bill_raisedate,
      COUNT(DISTINCT customer_id) AS total_customer_count
    FROM filtered_data
    GROUP BY master_id
  ),

  master_mode_counts AS (
    SELECT
      master_id,
      class_mode,
      COUNT(DISTINCT customer_id) AS mode_customer_count
    FROM filtered_data
    GROUP BY master_id, class_mode
  ),

  master_mode AS (
    SELECT
      mm.master_id,
      mm.class_mode,
      ms.request_amount,
      (ms.request_amount * mm.mode_customer_count / NULLIF(ms.total_customer_count, 0)) AS allocated_amount
    FROM master_mode_counts AS mm
    INNER JOIN master_summary AS ms
      ON ms.master_id = mm.master_id
  ),

  master_payment_status AS (
    SELECT
      ms.master_id,
      CASE
        WHEN (
          SELECT COALESCE(SUM(tp.paid_amount), 0)
          FROM trainer_payment AS tp
          WHERE tp.payment_master_id = ms.master_id
            AND tp.paid_date >= DATE(ms.bill_raisedate)
            AND tp.paid_date < DATE_ADD(DATE(ms.bill_raisedate), INTERVAL 15 DAY)
        ) >= ms.request_amount THEN 1 ELSE 0
      END AS online_full_paid,
      CASE
        WHEN (
          SELECT COALESCE(SUM(tp.paid_amount), 0)
          FROM trainer_payment AS tp
          WHERE tp.payment_master_id = ms.master_id
            AND tp.paid_date >= DATE(ms.bill_raisedate)
            AND tp.paid_date < DATE_ADD(DATE(ms.bill_raisedate), INTERVAL 6 DAY)
        ) >= ms.request_amount THEN 1 ELSE 0
      END AS classroom_full_paid
    FROM master_summary AS ms
  )

  SELECT
    IFNULL((
      SELECT COUNT(DISTINCT customer_id)
      FROM filtered_data
      WHERE class_mode = 'Online'
    ), 0) AS online_total_customers,

    IFNULL((
      SELECT COUNT(DISTINCT master_id)
      FROM master_mode
      WHERE class_mode = 'Online'
    ), 0) AS online_total_master_count,

    IFNULL((
      SELECT SUM(allocated_amount)
      FROM master_mode
      WHERE class_mode = 'Online'
    ), 0) AS online_total_amount,

    IFNULL((
      SELECT COUNT(DISTINCT fd.customer_id)
      FROM filtered_data AS fd
      INNER JOIN master_payment_status AS mps
        ON mps.master_id = fd.master_id
      WHERE fd.class_mode = 'Online'
        AND mps.online_full_paid = 1
    ), 0) AS online_paid_customers,

    IFNULL((
      SELECT COUNT(DISTINCT customer_id)
      FROM filtered_data
      WHERE class_mode = 'Classroom'
    ), 0) AS classroom_total_customers,

    IFNULL((
      SELECT SUM(allocated_amount)
      FROM master_mode
      WHERE class_mode = 'Classroom'
    ), 0) AS classroom_total_amount,

    IFNULL((
      SELECT COUNT(DISTINCT fd.customer_id)
      FROM filtered_data AS fd
      INNER JOIN master_payment_status AS mps
        ON mps.master_id = fd.master_id
      WHERE fd.class_mode = 'Classroom'
        AND mps.classroom_full_paid = 1
    ), 0) AS classroom_paid_customers
`;

      const [deadlinePaymentResult] = await pool.query(
        deadlinePaymentQuery,
        deadlinePaymentParams,
      );

      const deadlinePayment = deadlinePaymentResult[0];

      const total_customers =
        Number(deadlinePayment.online_total_customers) +
        Number(deadlinePayment.classroom_total_customers);

      const total_paid_customers =
        Number(deadlinePayment.online_paid_customers) +
        Number(deadlinePayment.classroom_paid_customers);

      const overall_percentage =
        total_customers > 0
          ? ((total_paid_customers / total_customers) * 100).toFixed(2)
          : "0.00";

      let avgDaysQuery = `
  SELECT
    AVG(
      DATEDIFF(
        DATE(tp.paid_date),
        DATE(tpm.bill_raisedate)
      )
    ) AS overall_avg_days
  FROM trainer_payment_master AS tpm
  INNER JOIN trainer_payment AS tp
    ON tp.payment_master_id = tpm.id
  WHERE 1 = 1
`;

      const avgDaysParams = [];

      // DATE FILTER - PAYMENT PAID DATE
      if (start_date && end_date) {
        avgDaysQuery += `
    AND tp.paid_date >= ?
    AND tp.paid_date < DATE_ADD(?, INTERVAL 1 DAY)
`;
        avgDaysParams.push(start_date, end_date);
      }

      // REGION / BRANCH FILTER - FILTER MASTER WITHOUT MULTIPLYING PAYMENT ROW
      if (region_id || branch_id) {
        avgDaysQuery += `
    AND EXISTS (
      SELECT 1
      FROM trainer_payment_trans AS tpt
      INNER JOIN trainer_mapping AS tm
        ON tm.id = tpt.trainer_mapping_id
      INNER JOIN customers AS c
        ON c.id = tm.customer_id
      INNER JOIN lead_master AS l
        ON l.id = c.lead_id
      INNER JOIN users AS se
        ON se.user_id = l.assigned_to
      INNER JOIN branches AS sb
        ON sb.id = se.branch_id
      WHERE tpt.payment_master_id = tpm.id
`;

        if (region_id) {
          avgDaysQuery += ` AND sb.region_id = ? `;
          avgDaysParams.push(region_id);
        }

        if (branch_id) {
          avgDaysQuery += ` AND sb.id = ? `;
          avgDaysParams.push(branch_id);
        }

        avgDaysQuery += ` ) `;
      }

      const [avgDaysResult] = await pool.query(avgDaysQuery, avgDaysParams);

      const overall_avg_days = Number(
        avgDaysResult[0].overall_avg_days || 0,
      ).toFixed(2);

      const courseQueryParam = [];
      let courseQuery = ` select
   t.id AS course_id,
    t.name AS course_name,
    COUNT(DISTINCT tpm.id) AS payment_count,
    COUNT(DISTINCT c.id) AS customer_count
   FROM trainer_payment_master AS tpm

  INNER JOIN trainer_payment_trans AS tpt
    ON tpt.payment_master_id = tpm.id

  INNER JOIN trainer_mapping AS tm
    ON tm.id = tpt.trainer_mapping_id

  INNER JOIN customers AS c
    ON c.id = tm.customer_id

  INNER JOIN technologies AS t
    ON t.id = c.enrolled_course

  INNER JOIN lead_master AS l
    ON l.id = c.lead_id

  left JOIN users AS se
    ON se.user_id = l.assigned_to

  left JOIN branches AS sb
    ON sb.id = se.branch_id

  left JOIN region AS sr
    ON sr.id = sb.region_id

  WHERE 1 = 1`;

      if (start_date && end_date) {
        courseQuery += `
    AND tpm.bill_raisedate >= ?
    AND tpm.bill_raisedate < DATE_ADD(?, INTERVAL 1 DAY)
  `;

        courseQueryParam.push(start_date, end_date);
      }

      if (region_id) {
        courseQuery += `
    AND sr.id = ?
  `;

        courseQueryParam.push(region_id);
      }

      // BRANCH FILTER
      if (branch_id) {
        courseQuery += `
    AND sb.id = ?
  `;

        courseQueryParam.push(branch_id);
      }

      courseQuery += `
    GROUP BY
    t.id,
    t.name
ORDER BY
    payment_count DESC
LIMIT 10`;

      const [course] = await pool.query(courseQuery, courseQueryParam);

      const courseCompanyQueryParam = [];
      let courseCompanyQuery = ` select
   t.id AS course_id,
    t.name AS course_name,
    COUNT(DISTINCT tpm.id) AS payment_count,
    COUNT(DISTINCT c.id) AS customer_count
   FROM trainer_payment_master AS tpm

  INNER JOIN trainer_payment_trans AS tpt
    ON tpt.payment_master_id = tpm.id

  INNER JOIN trainer_mapping AS tm
    ON tm.id = tpt.trainer_mapping_id

  INNER JOIN customers AS c
    ON c.id = tm.customer_id

  INNER JOIN technologies AS t
    ON t.id = c.enrolled_course

  INNER JOIN lead_master AS l
    ON l.id = c.lead_id

  left JOIN users AS se
    ON se.user_id = l.assigned_to

  left JOIN branches AS sb
    ON sb.id = se.branch_id

  left JOIN region AS sr
    ON sr.id = sb.region_id

  WHERE 1 = 1`;

      if (start_date && end_date) {
        courseCompanyQuery += `
    AND tpm.bill_raisedate >= ?
    AND tpm.bill_raisedate < DATE_ADD(?, INTERVAL 1 DAY)
  `;

        courseCompanyQueryParam.push(start_date, end_date);
      }

      courseCompanyQuery += `
    GROUP BY
    t.id,
    t.name
ORDER BY
    payment_count DESC
LIMIT 10`;

      const [courseCompany] = await pool.query(
        courseCompanyQuery,
        courseCompanyQueryParam,
      );

      const topTrainersQueryParam = [];

      let topTrainersQuery = `
  SELECT
    t.id AS trainer_id,
    t.name AS trainer_name,
    teh.id AS course_id,
    teh.name AS course_name,

    COUNT(DISTINCT tpm.id) AS payment_count,

    IFNULL(SUM(tp.paid_amount), 0) AS paid_amount

  FROM trainer_payment_master AS tpm

  INNER JOIN trainer_payment AS tp
    ON tp.payment_master_id = tpm.id

  INNER JOIN trainer AS t
    ON t.id = tpm.trainer_id

  LEFT JOIN technologies AS teh
    ON teh.id = t.technology_id

  WHERE 1 = 1
`;

      if (start_date && end_date) {
        topTrainersQuery += `
    AND tp.paid_date >= ?
    AND tp.paid_date < DATE_ADD(?, INTERVAL 1 DAY)
  `;

        topTrainersQueryParam.push(start_date, end_date);
      }

      topTrainersQuery += `
  GROUP BY
    t.id,
    t.name,
    teh.id,
    teh.name

  ORDER BY
    paid_amount DESC
`;

      if (!includeAllTrainers) {
        topTrainersQuery += ` LIMIT 10 `;
      }

      const [topTrainers] = await pool.query(
        topTrainersQuery,
        topTrainersQueryParam,
      );

      return {
        ...getSaleVolume[0],
        ...customerCountResult[0],
        ...paidCountResult[0],
        ...classModeCountResult[0],
        class_mode_percentage: Number(overall_percentage),

        class_mode_avgDays: Number(overall_avg_days),
        courseResult: course,
        companies_top_10_courses: courseCompany,
        top_10_trainers: topTrainers,
        // online_total_amount: deadlinePayment.online_total_amount,
        // classroom_total_amount: deadlinePayment.classroom_total_amount,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTrainerPaymentsDetailsReportsCounts: async (
    start_date,
    end_date,
    region_id,
    branch_id,
    date_type = "day",
  ) => {
    try {
      // -----------------------------------------
      // 1. VALIDATION
      // -----------------------------------------
      if (!start_date || !end_date) {
        throw new Error("start_date and end_date are required");
      }

      const startDate = new Date(`${start_date}T00:00:00.000Z`);
      const endDate = new Date(`${end_date}T00:00:00.000Z`);

      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime())
      ) {
        throw new Error("Invalid date format. Use YYYY-MM-DD");
      }

      if (startDate > endDate) {
        throw new Error("start_date cannot be greater than end_date");
      }

      const reportType = String(date_type).trim().toLowerCase();

      if (!["day", "month"].includes(reportType)) {
        throw new Error("date_type must be either day or month");
      }

      // -----------------------------------------
      // 2. DATE FORMAT HELPER
      // -----------------------------------------
      const formatDate = (date) => {
        return date.toISOString().split("T")[0];
      };

      // -----------------------------------------
      // 3. CREATE DATE-WISE / MONTH-WISE RANGES
      // -----------------------------------------
      const reportRanges = [];

      if (reportType === "day") {
        const currentDate = new Date(startDate);

        while (currentDate <= endDate) {
          const reportDate = formatDate(currentDate);

          reportRanges.push({
            date: reportDate,
            start_date: reportDate,
            end_date: reportDate,
          });

          currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }
      }

      if (reportType === "month") {
        // Find the custom month start (26th)
        const currentDate = new Date(startDate);

        let periodStart;

        if (currentDate.getUTCDate() >= 26) {
          periodStart = new Date(
            Date.UTC(
              currentDate.getUTCFullYear(),
              currentDate.getUTCMonth(),
              26,
            ),
          );
        } else {
          periodStart = new Date(
            Date.UTC(
              currentDate.getUTCFullYear(),
              currentDate.getUTCMonth() - 1,
              26,
            ),
          );
        }

        while (periodStart <= endDate) {
          // Custom period ends on next month's 25th
          const periodEnd = new Date(
            Date.UTC(
              periodStart.getUTCFullYear(),
              periodStart.getUTCMonth() + 1,
              25,
            ),
          );

          // Clip to requested date range
          const filteredStart =
            periodStart < startDate ? startDate : periodStart;

          const filteredEnd = periodEnd > endDate ? endDate : periodEnd;

          // Month key is the month in which the period ends
          const monthKey = formatDate(periodEnd).slice(0, 7);

          reportRanges.push({
            month: monthKey,
            start_date: formatDate(filteredStart),
            end_date: formatDate(filteredEnd),
          });

          // Next custom month starts on 26th
          periodStart = new Date(
            Date.UTC(
              periodStart.getUTCFullYear(),
              periodStart.getUTCMonth() + 1,
              26,
            ),
          );
        }
      }

      // -----------------------------------------
      // 4. OVERALL REPORT
      // -----------------------------------------
      // Entire requested date range.
      // Do not calculate overall by adding daily/monthly
      // distinct counts or averages.
      const overall_report = await ReportModel.getTrainerPaymentsReportsCounts(
        start_date,
        end_date,
        region_id,
        branch_id,
        true,
      );

      // -----------------------------------------
      // 5. PROCESS REPORTS IN BATCHES
      // -----------------------------------------
      const batchSize = 7;
      const detailedReports = [];

      for (let i = 0; i < reportRanges.length; i += batchSize) {
        const batch = reportRanges.slice(i, i + batchSize);

        const batchResults = await Promise.all(
          batch.map(async (range) => {
            const report = await ReportModel.getTrainerPaymentsReportsCounts(
              range.start_date,
              range.end_date,
              region_id,
              branch_id,
              true,
            );

            if (reportType === "day") {
              return {
                date: range.date,
                ...report,
              };
            }

            return {
              month: range.month,
              start_date: range.start_date,
              end_date: range.end_date,
              ...report,
            };
          }),
        );

        detailedReports.push(...batchResults);
      }

      // -----------------------------------------
      // 6. RESPONSE
      // -----------------------------------------
      if (reportType === "day") {
        return {
          start_date,
          end_date,
          date_type: "day",
          overall_report,
          date_wise_reports: detailedReports,
        };
      }

      return {
        start_date,
        end_date,
        date_type: "month",
        overall_report,
        month_wise_reports: detailedReports,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getServerReportsCounts: async (
    start_date,
    end_date,
    region_id,
    branch_id,
  ) => {
    try {
      const serverMainParm = [];
      const serverPurchasedParam = [];
      const serverIssuedparam = [];

      let serverMain = `SELECT 
          count(st.id) as all_server_trans_counts,
          count(Distinct c.id) as all_customers,
          IFNULL(SUM(CASE
            WHEN st.id
            THEN st.server_cost
            ELSE 0
          END), 0) AS all_server_trans_amount
          from server_trans st
          left join server_master sm on sm.id = st.server_id
          left JOIN customers AS c ON c.id = sm.customer_id 
          left JOIN technologies AS t ON t.id = c.enrolled_course 
          left JOIN lead_master AS l ON l.id = c.lead_id 
          left JOIN users AS u ON u.user_id = l.assigned_to
                               LEFT JOIN branches AS b ON
                            u.branch_id = b.id
                          LEFT JOIN region AS r ON
                              b.region_id = r.id
                               WHERE 1 = 1`;

      let serverPurchased = `SELECT 
          IFNULL(SUM(CASE
            WHEN st.id
            THEN st.server_cost
            ELSE 0
          END), 0) AS purchased_server_trans_amount
          from server_trans st
          left join server_master sm on sm.id = st.server_id
          left JOIN customers AS c ON c.id = sm.customer_id 
          left JOIN technologies AS t ON t.id = c.enrolled_course 
          left JOIN lead_master AS l ON l.id = c.lead_id 
          left JOIN users AS u ON u.user_id = l.assigned_to
                               LEFT JOIN branches AS b ON
                            u.branch_id = b.id
                          LEFT JOIN region AS r ON
                              b.region_id = r.id
                               WHERE 1 = 1`;

      let serverIssued = `SELECT 
          count(st.id) as issude_server_trans_counts
          from server_trans st
          left join server_master sm on sm.id = st.server_id
          left JOIN customers AS c ON c.id = sm.customer_id 
          left JOIN technologies AS t ON t.id = c.enrolled_course 
          left JOIN lead_master AS l ON l.id = c.lead_id 
          left JOIN users AS u ON u.user_id = l.assigned_to
                               LEFT JOIN branches AS b ON
                            u.branch_id = b.id
                          LEFT JOIN region AS r ON
                              b.region_id = r.id
                               WHERE 1 = 1`;

      if (start_date && end_date) {
        serverMain += ` AND CAST(st.created_date AS DATE) BETWEEN ? AND ?`;
        serverPurchased += ` AND CAST(st.paid_date AS DATE) BETWEEN ? AND ?`;
        serverIssued += ` AND CAST(st.issued_date AS DATE) BETWEEN ? AND ?`;

        serverMainParm.push(start_date, end_date);
        serverPurchasedParam.push(start_date, end_date);
        serverIssuedparam.push(start_date, end_date);
      }

      if (region_id) {
        serverMain += `  AND r.id = ?
            `;
        serverPurchased += `  AND r.id = ?
            `;

        serverIssued += `  AND r.id = ?
            `;

        serverMainParm.push(region_id);
        serverPurchasedParam.push(region_id);
        serverIssuedparam.push(region_id);
      }

      if (branch_id) {
        serverMain += `  AND b.id = ?
            `;
        serverPurchased += `  AND b.id = ?
            `;
        serverIssued += `  AND b.id = ?
            `;

        serverMainParm.push(branch_id);
        serverPurchasedParam.push(branch_id);
        serverIssuedparam.push(branch_id);
      }

      const regionBranchParams = [];

      let regionBranchQuery = `
  SELECT
    r.id AS region_id,
    CASE
      WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
        THEN 'Chennai'
      WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
        THEN 'Bangalore'
      WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
        THEN 'Hub'
    END AS region_name,

    b.id AS branch_id,
    b.name as branch_name,

IFNULL(SUM(
  CASE
    WHEN st.id IS NOT NULL
    ${start_date && end_date ? `AND CAST(st.created_date AS DATE) BETWEEN ? AND ?` : ""}
    THEN st.server_cost
    ELSE 0
  END
), 0) AS all_server_trans_amount,
IFNULL(
  COUNT(DISTINCT CASE
    WHEN st.id IS NOT NULL
    ${start_date && end_date ? `AND CAST(st.created_date AS DATE) BETWEEN ? AND ?` : ""}
    THEN st.id
    ELSE NULL
  END),
  0
) AS all_server_trans_counts,

IFNULL(
  COUNT(DISTINCT CASE
    WHEN c.id IS NOT NULL
    ${start_date && end_date ? `AND CAST(st.created_date AS DATE) BETWEEN ? AND ?` : ""}
    THEN c.id
    ELSE NULL
  END),
  0
) AS all_customers,

    IFNULL(SUM(
      CASE
        WHEN st.paid_date IS NOT NULL
        ${start_date && end_date ? `AND CAST(st.paid_date AS DATE) BETWEEN ? AND ?` : ""}
        THEN st.server_cost
        ELSE 0
      END
    ), 0) AS purchased_server_trans_amount,

    COUNT(DISTINCT CASE
      WHEN st.issued_date IS NOT NULL
      ${start_date && end_date ? `AND CAST(st.issued_date AS DATE) BETWEEN ? AND ?` : ""}
      THEN st.id
    END) AS issude_server_trans_counts

  FROM server_trans st
  LEFT JOIN server_master sm ON sm.id = st.server_id
  LEFT JOIN customers c ON c.id = sm.customer_id
  LEFT JOIN lead_master l ON l.id = c.lead_id
  LEFT JOIN users u ON u.user_id = l.assigned_to
  LEFT JOIN branches b ON b.id = u.branch_id
  LEFT JOIN region r ON r.id = b.region_id
  WHERE 1 = 1
`;
      regionBranchQuery += `
  AND r.id IS NOT NULL
  AND b.id IS NOT NULL
`;

      if (start_date && end_date) {
        regionBranchParams.push(
          start_date,
          end_date,
          start_date,
          end_date,
          start_date,
          end_date,
          start_date,
          end_date,
          start_date,
          end_date,
        );
      }

      if (region_id) {
        regionBranchQuery += ` AND r.id = ?`;
        regionBranchParams.push(region_id);
      }

      if (branch_id) {
        regionBranchQuery += ` AND b.id = ?`;
        regionBranchParams.push(branch_id);
      }

      regionBranchQuery += `
  GROUP BY
    r.id,
    region_name,
    b.id
  ORDER BY
    r.id,
    b.id
`;

      const [regionBranchResult] = await pool.query(
        regionBranchQuery,
        regionBranchParams,
      );

      // Build Region -> Branch hierarchy

      const regionMap = new Map();

      for (const row of regionBranchResult) {
        if (!regionMap.has(row.region_id)) {
          regionMap.set(row.region_id, {
            region_id: row.region_id,
            region_name: row.region_name,

            // Region overall totals
            all_server_trans_amount: 0,
            all_customers: 0,
            all_server_trans_counts: 0,
            purchased_server_trans_amount: 0,
            issude_server_trans_counts: 0,

            branches: [],
          });
        }

        const region = regionMap.get(row.region_id);

        if (row.branch_id !== null) {
          const purchasedAmount = Number(
            row.purchased_server_trans_amount || 0,
          );

          const issuedCount = Number(row.issude_server_trans_counts || 0);

          const allServerAmount = Number(row.all_server_trans_amount || 0);
          const allServerCount = Number(row.all_server_trans_counts || 0);
          const allCustomerss = Number(row.all_customers || 0);

          region.all_server_trans_amount += allServerAmount;
          region.all_server_trans_counts += allServerCount;
          region.all_customers += allCustomerss;

          // Add branch values to region totals
          region.purchased_server_trans_amount += purchasedAmount;
          region.issude_server_trans_counts += issuedCount;

          region.branches.push({
            branch_id: row.branch_id,
            branch_name: row.branch_name,
            purchased_server_trans_amount: purchasedAmount,
            issude_server_trans_counts: issuedCount,
            all_server_trans_amount: allServerAmount,
            all_server_trans_counts: allServerCount,
            all_customers: allCustomerss,
          });
        }
      }

      const serverRegionReports = Array.from(regionMap.values());

      const [serverResult] = await pool.query(serverMain, serverMainParm);
      const [serverPurchaseResult] = await pool.query(
        serverPurchased,
        serverPurchasedParam,
      );
      const [serverIssuedResult] = await pool.query(
        serverIssued,
        serverIssuedparam,
      );

      const courseQueryParam = [];

      let courseQuery = `SELECT
    t.id AS course_id,
    t.name AS course_name,
   
     COUNT(DISTINCT CASE
      WHEN st.created_date IS NOT NULL
      ${start_date && end_date ? `AND CAST(st.created_date AS DATE) BETWEEN ? AND ?` : ""}
      THEN st.id
    END) AS serverTrans_counts,

IFNULL(SUM(
  CASE
    WHEN st.id IS NOT NULL
    ${start_date && end_date ? `AND CAST(st.created_date AS DATE) BETWEEN ? AND ?` : ""}
    THEN st.server_cost
    ELSE 0
  END
), 0) AS all_server_trans_amount,

    IFNULL(SUM(
      CASE
        WHEN st.paid_date IS NOT NULL
        ${start_date && end_date ? `AND CAST(st.paid_date AS DATE) BETWEEN ? AND ?` : ""}
        THEN st.server_cost
        ELSE 0
      END
    ), 0) AS purchased_server_trans_amount,

    COUNT(DISTINCT CASE
      WHEN st.issued_date IS NOT NULL
      ${start_date && end_date ? `AND CAST(st.issued_date AS DATE) BETWEEN ? AND ?` : ""}
      THEN st.id
    END) AS issude_server_trans_counts

  FROM server_trans st
  inner JOIN server_master sm ON sm.id = st.server_id
inner join customers AS c on c.id = sm.customer_id
INNER JOIN technologies AS t
    ON t.id = c.enrolled_course
INNER JOIN lead_master AS l on l.id = c.lead_id
  LEFT JOIN users u ON u.user_id = l.assigned_to
  LEFT JOIN branches b ON b.id = u.branch_id
  LEFT JOIN region r ON r.id = b.region_id
  WHERE 1 = 1`;

      if (start_date && end_date) {
        courseQueryParam.push(
          start_date,
          end_date,
          start_date,
          end_date,
          start_date,
          end_date,
          start_date,
          end_date,
        );
      }

      if (region_id) {
        courseQuery += ` AND r.id = ?`;
        courseQueryParam.push(region_id);
      }

      if (branch_id) {
        courseQuery += ` AND b.id = ?`;
        courseQueryParam.push(branch_id);
      }
      courseQuery += `
    GROUP BY
    t.id,
    t.name
ORDER BY
    serverTrans_counts DESC
LIMIT 10`;

      const [courseQueryResult] = await pool.query(
        courseQuery,
        courseQueryParam,
      );
      const courseComapnyParm = [];

      let courseComapny = `SELECT
    t.id AS course_id,
    t.name AS course_name,
   
     COUNT(DISTINCT CASE
      WHEN st.created_date IS NOT NULL
      ${start_date && end_date ? `AND CAST(st.created_date AS DATE) BETWEEN ? AND ?` : ""}
      THEN st.id
    END) AS serverTrans_counts,

IFNULL(SUM(
  CASE
    WHEN st.id IS NOT NULL
    ${start_date && end_date ? `AND CAST(st.created_date AS DATE) BETWEEN ? AND ?` : ""}
    THEN st.server_cost
    ELSE 0
  END
), 0) AS all_server_trans_amount,

    IFNULL(SUM(
      CASE
        WHEN st.paid_date IS NOT NULL
        ${start_date && end_date ? `AND CAST(st.paid_date AS DATE) BETWEEN ? AND ?` : ""}
        THEN st.server_cost
        ELSE 0
      END
    ), 0) AS purchased_server_trans_amount,

    COUNT(DISTINCT CASE
      WHEN st.issued_date IS NOT NULL
      ${start_date && end_date ? `AND CAST(st.issued_date AS DATE) BETWEEN ? AND ?` : ""}
      THEN st.id
    END) AS issude_server_trans_counts

  FROM server_trans st
  inner JOIN server_master sm ON sm.id = st.server_id
inner join customers AS c on c.id = sm.customer_id
INNER JOIN technologies AS t
    ON t.id = c.enrolled_course
INNER JOIN lead_master AS l on l.id = c.lead_id
  LEFT JOIN users u ON u.user_id = l.assigned_to
  LEFT JOIN branches b ON b.id = u.branch_id
  LEFT JOIN region r ON r.id = b.region_id
  WHERE 1 = 1`;

      if (start_date && end_date) {
        courseComapnyParm.push(
          start_date,
          end_date,
          start_date,
          end_date,
          start_date,
          end_date,
          start_date,
          end_date,
        );
      }
      courseComapny += `
    GROUP BY
    t.id,
    t.name
ORDER BY
    serverTrans_counts DESC
LIMIT 10`;
      const [courseComoanyResult] = await pool.query(
        courseComapny,
        courseComapnyParm,
      );

      return {
        server_reports_counts: {
          ...serverResult[0],
          ...serverPurchaseResult[0],
          ...serverIssuedResult[0],
          server_region_reports: serverRegionReports,
          course_reports: courseQueryResult,
          companies_top_10_courses_server: courseComoanyResult,
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getServerDetailsReportsCounts: async (
    start_date,
    end_date,
    region_id,
    branch_id,
    date_type,
  ) => {
    try {
      if (!start_date || !end_date) {
        throw new Error("start_date and end_date are required");
      }

      // Convert dates to UTC to avoid timezone-related date changes
      const parseDate = (date) => {
        const parsedDate = new Date(
          `${String(date).slice(0, 10)}T00:00:00.000Z`,
        );

        if (Number.isNaN(parsedDate.getTime())) {
          throw new Error("Invalid date format");
        }

        return parsedDate;
      };

      const formatDate = (date) => {
        return date.toISOString().slice(0, 10);
      };

      const startDate = parseDate(start_date);
      const endDate = parseDate(end_date);

      if (startDate > endDate) {
        throw new Error("start_date cannot be greater than end_date");
      }

      const dateType = String(date_type || "")
        .trim()
        .toLowerCase();

      let reportPeriods = [];

      // --------------------------------
      // 1. MONTH-WISE REPORT (26 - 25)
      // --------------------------------
      if (dateType === "month") {
        const monthNames = [
          "January",
          "February",
          "March",
          "April",
          "May",
          "June",
          "July",
          "August",
          "September",
          "October",
          "November",
          "December",
        ];

        let currentDate = new Date(startDate);

        while (currentDate <= endDate) {
          let periodEnd;

          if (currentDate.getUTCDate() >= 26) {
            // 26th to next month's 25th
            periodEnd = new Date(
              Date.UTC(
                currentDate.getUTCFullYear(),
                currentDate.getUTCMonth() + 1,
                25,
              ),
            );
          } else {
            // 1st to 25th
            periodEnd = new Date(
              Date.UTC(
                currentDate.getUTCFullYear(),
                currentDate.getUTCMonth(),
                25,
              ),
            );
          }

          if (periodEnd > endDate) {
            periodEnd = new Date(endDate);
          }

          reportPeriods.push({
            month: `${monthNames[periodEnd.getUTCMonth()]} ${periodEnd.getUTCFullYear()}`,
            start_date: formatDate(currentDate),
            end_date: formatDate(periodEnd),
          });

          // Next period starts on the following day
          currentDate = new Date(periodEnd);
          currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }
      }

      // --------------------------------
      // 2. DATE-WISE REPORT
      // --------------------------------
      else {
        let currentDate = new Date(startDate);

        while (currentDate <= endDate) {
          const date = formatDate(currentDate);

          reportPeriods.push({
            date,
            start_date: date,
            end_date: date,
          });

          currentDate.setUTCDate(currentDate.getUTCDate() + 1);
        }
      }

      // --------------------------------
      // 3. FETCH REPORTS IN BATCHES
      // --------------------------------
      const batchSize = 7;
      const reports = [];

      for (let i = 0; i < reportPeriods.length; i += batchSize) {
        const batch = reportPeriods.slice(i, i + batchSize);

        const batchResults = await Promise.all(
          batch.map(async (period) => {
            const result = await ReportModel.getServerReportsCounts(
              period.start_date,
              period.end_date,
              region_id,
              branch_id,
            );

            return {
              ...(period.date ? { date: period.date } : {}),
              ...(period.month ? { month: period.month } : {}),
              ...(period.month
                ? {
                    start_date: period.start_date,
                    end_date: period.end_date,
                  }
                : {}),
              ...(result.server_reports_counts || {}),
            };
          }),
        );

        reports.push(...batchResults);
      }

      // --------------------------------
      // 4. FINAL RESPONSE
      // --------------------------------
      if (dateType === "month") {
        return {
          month_wise_reports: reports,
        };
      }

      return {
        date_wise_reports: reports,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },
  getTicketsReportsCounts: async (start_date, end_date, user_id) => {
    try {
      const queryParams = [];
      const closedQueryParams = [];
      const statusParams = [];
      const categoryCountParams = [];

      // Optimized getQuery: Use a more robust join for latest assigned_to and avoid inefficient subqueries

      let statusQuery = `SELECT
                          COUNT(t.ticket_id) AS total_tickets_counts,
                          SUM(CASE WHEN t.status = 'Awaiting Employee' THEN 1 ELSE 0 END) AS awaiting_employee,
                          SUM(CASE WHEN t.status = 'Hold' THEN 1 ELSE 0 END) AS hold,
                          SUM(CASE WHEN t.status = 'Closed' THEN 1 ELSE 0 END) AS closed,
                          SUM(CASE WHEN t.status = 'Overdue' THEN 1 ELSE 0 END) AS overdue,
                          SUM(CASE WHEN t.status = 'Assigned' THEN 1 ELSE 0 END) AS assigned,
                          SUM(CASE WHEN t.status = 'Close Request' THEN 1 ELSE 0 END) AS close_request,
                             SUM(
        CASE
            WHEN t.raised_by_id IS NOT NULL
             AND t.raised_by_role = 'Student'
            THEN 1 ELSE 0
        END
    ) AS student_counts,

    SUM(
        CASE
            WHEN t.raised_by_id IS NOT NULL
             AND t.raised_by_role = 'Trainer'
            THEN 1 ELSE 0
        END
    ) AS trainer_counts
                        FROM tickets AS t
                        WHERE 1 = 1 `;

      let categoryCount = `SELECT
                              tc.category_id,
                              tc.category_name,
                              COUNT(t.ticket_id) AS ticket_count
                          FROM
                              ticket_categories AS tc
                          LEFT JOIN tickets AS t ON
                              t.category_id = tc.category_id `;

      let closedQuery = `SELECT
                          COUNT(t.ticket_id) AS total_tickets_counts
                        FROM tickets AS t
                        WHERE 1 = 1 `;

      if (user_id) {
        const userFilter = ` AND (t.manager_id = ? OR t.ra_id = ?)`;

        statusQuery += userFilter;
        categoryCount += userFilter;
        closedQuery += userFilter;

        statusParams.push(user_id, user_id);
        categoryCountParams.push(user_id, user_id);
        closedQueryParams.push(user_id, user_id);
      }

      if (start_date && end_date) {
        const dateFilter = ` AND CAST(t.created_at AS DATE) BETWEEN ? AND ?`;
        const closedDate = ` AND CAST(t.closed_at AS DATE) BETWEEN ? AND ?`;

        statusQuery += dateFilter;
        categoryCount += dateFilter;
        closedQuery += closedDate;

        statusParams.push(start_date, end_date);
        categoryCountParams.push(start_date, end_date);
        closedQueryParams.push(start_date, end_date);
      }

      categoryCount += `
                    GROUP BY
                        tc.category_id,
                        tc.category_name
                    ORDER BY
                        tc.category_name ASC`;

      // Execute all 3 primary queries in parallel using Promise.all
      const [[statusResult], [categoryCountResult], [closedResult]] =
        await Promise.all([
          pool.query(statusQuery, statusParams),
          pool.query(categoryCount, categoryCountParams),
          pool.query(closedQuery, closedQueryParams),
        ]);

      return {
        statusCount: statusResult,
        closed_ticket_counts: closedResult,
        categoryCount: categoryCountResult,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTicketsDetailsReportsCounts: async (
    start_date,
    end_date,
    user_id,
    date_type = "day",
  ) => {
    try {
      // -----------------------------------------
      // 1. VALIDATION
      // -----------------------------------------

      if (!start_date || !end_date) {
        throw new Error("start_date and end_date are required");
      }

      const startDate = new Date(`${start_date}T00:00:00.000Z`);
      const endDate = new Date(`${end_date}T00:00:00.000Z`);

      if (
        Number.isNaN(startDate.getTime()) ||
        Number.isNaN(endDate.getTime()) ||
        startDate > endDate
      ) {
        throw new Error("Invalid date range");
      }

      const normalizedDateType = String(date_type || "day")
        .trim()
        .toLowerCase();

      // -----------------------------------------
      // 2. DATE HELPER FUNCTIONS
      // -----------------------------------------

      const formatDate = (date) => {
        return date.toISOString().split("T")[0];
      };

      const addDays = (date, days) => {
        const result = new Date(date);
        result.setUTCDate(result.getUTCDate() + days);
        return result;
      };

      const addMonths = (date, months) => {
        return new Date(
          Date.UTC(
            date.getUTCFullYear(),
            date.getUTCMonth() + months,
            date.getUTCDate(),
          ),
        );
      };

      // -----------------------------------------
      // 3. MONTH WISE REPORT (26 - 25)
      // -----------------------------------------

      if (normalizedDateType === "month") {
        const month_wise_reports = [];

        let currentDate = new Date(startDate);

        while (currentDate <= endDate) {
          let periodStart;
          let periodEnd;

          // If current date is 26 or above
          if (currentDate.getUTCDate() >= 26) {
            periodStart = new Date(
              Date.UTC(
                currentDate.getUTCFullYear(),
                currentDate.getUTCMonth(),
                26,
              ),
            );

            periodEnd = new Date(
              Date.UTC(
                currentDate.getUTCFullYear(),
                currentDate.getUTCMonth() + 1,
                25,
              ),
            );
          } else {
            // If current date is before 26
            periodStart = new Date(
              Date.UTC(
                currentDate.getUTCFullYear(),
                currentDate.getUTCMonth() - 1,
                26,
              ),
            );

            periodEnd = new Date(
              Date.UTC(
                currentDate.getUTCFullYear(),
                currentDate.getUTCMonth(),
                25,
              ),
            );
          }

          // Restrict month period to requested date range
          const actualStart = periodStart < startDate ? startDate : periodStart;

          const actualEnd = periodEnd > endDate ? endDate : periodEnd;

          // Month label is based on period end date
          const monthLabel = actualEnd.toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          });

          // Call existing API
          const report = await ReportModel.getTicketsReportsCounts(
            formatDate(actualStart),
            formatDate(actualEnd),
            user_id,
          );

          month_wise_reports.push({
            month: monthLabel,
            start_date: formatDate(actualStart),
            end_date: formatDate(actualEnd),
            ...report,
          });

          // Move to next custom month
          currentDate = addDays(periodEnd, 1);
        }

        return {
          month_wise_reports,
        };
      }

      // -----------------------------------------
      // 4. DATE WISE REPORT
      // -----------------------------------------

      const date_wise_reports = [];

      const batchSize = 7;

      let currentDate = new Date(startDate);

      while (currentDate <= endDate) {
        const batch = [];

        // Prepare maximum 7 days per batch
        for (let i = 0; i < batchSize && currentDate <= endDate; i++) {
          const reportDate = formatDate(currentDate);

          batch.push({
            date: reportDate,
            promise: ReportModel.getTicketsReportsCounts(
              reportDate,
              reportDate,
              user_id,
            ),
          });

          currentDate = addDays(currentDate, 1);
        }

        // Execute batch in parallel
        const batchResults = await Promise.all(
          batch.map(async (item) => {
            const report = await item.promise;

            return {
              date: item.date,
              ...report,
            };
          }),
        );

        date_wise_reports.push(...batchResults);
      }

      // -----------------------------------------
      // 5. FINAL RESPONSE
      // -----------------------------------------

      return {
        date_wise_reports,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getPreSalesReportsSummaryCounts: async (start_date, end_date, user_ids) => {
    try {
      let dateFilterAll = "1 = 1";
      let dateFilterInterested = "1 = 1";
      let dateTotal = "1 = 1";

      // Separate user filters
      let allLeadsUserFilter = "";
      let admissionUserFilter = "";
      let totalCountsfilter = "";

      const allLeadsParams = [];
      const admissionParams = [];
      const totalCountsParams = [];

      // Date filters
      if (start_date && end_date) {
        dateFilterAll = `
        l.created_date >= ?
        AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
      `;

        dateFilterInterested = `
        COALESCE(c.date_of_joining, c.created_date) >= ?
        AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)
      `;

        dateTotal = `AND CAST(pt.invoice_date AS DATE) BETWEEN ? AND ?`;
      }

      // Separate user filters
      if (Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");

        // All leads user filter
        allLeadsUserFilter = `
        AND l.assigned_to IN (${placeholders})
      `;

        // Admission user filter
        admissionUserFilter = `
        AND l.assigned_to IN (${placeholders})
      `;

        totalCountsfilter = `AND l.assigned_to IN (${placeholders})`;

        allLeadsParams.push(...user_ids);
        admissionParams.push(...user_ids);
      }

      // Main count query
      const bucketCountQuery = `
      SELECT

        IFNULL(
  SUM(
    CASE
      WHEN ${dateFilterAll} ${allLeadsUserFilter}
      THEN 1
      ELSE 0
    END
  ),
  0
) AS all_leads,

        IFNULL(
          COUNT(DISTINCT CASE
            WHEN c.id IS NOT NULL
              AND ${dateFilterInterested} ${admissionUserFilter}
            THEN c.id
          END),
          0
        ) AS admission_total

      FROM lead_master AS l
      LEFT JOIN customers AS c
        ON c.lead_id = l.id
    `;

      let totalCollectionQuery = `
  SELECT (IFNULL(SUM(pt.amount), 0) + IFNULL(SUM(pt.convenience_fees), 0))
   AS total_collection
  FROM lead_master AS l
  INNER JOIN customers AS c
    ON c.lead_id = l.id
  INNER JOIN payment_master AS pm
    ON pm.lead_id = c.lead_id
  INNER JOIN payment_trans AS pt
    ON pt.payment_master_id = pm.id
  LEFT JOIN users AS au
    ON l.assigned_to = au.user_id
  LEFT JOIN branches AS b
    ON au.branch_id = b.id
  LEFT JOIN region AS re
    ON b.region_id = re.id
  WHERE pt.payment_status <> 'Rejected' ${dateTotal} ${totalCountsfilter}
`;

      // Parameters in SQL placeholder order
      const bucketCountQueryParams = [];

      // All leads date parameters
      if (start_date && end_date) {
        bucketCountQueryParams.push(start_date, end_date);
      }

      // All leads user parameters
      bucketCountQueryParams.push(...allLeadsParams);

      // Admission date parameters
      if (start_date && end_date) {
        bucketCountQueryParams.push(start_date, end_date);
      }

      // Admission user parameters
      bucketCountQueryParams.push(...admissionParams);

      if (start_date && end_date) {
        totalCountsParams.push(start_date, end_date);
      }
      if (Array.isArray(user_ids) && user_ids.length > 0) {
        totalCountsParams.push(...user_ids);
      }

      let bucketCountResult;

      const [bucketRes] = await pool.query(
        bucketCountQuery,
        bucketCountQueryParams,
      );

      const [totalCounts] = await pool.query(
        totalCollectionQuery,
        totalCountsParams,
      );

      bucketCountResult = bucketRes;

      let trainerPaymentQuery = `
      SELECT
        COUNT(tpm.id) AS total_master_count
      FROM trainer_payment_master AS tpm
      WHERE 1 = 1
    `;

      const saleVolumeParams = [];

      // DATE FILTER
      if (start_date && end_date) {
        trainerPaymentQuery += `
        AND tpm.bill_raisedate >= ?
        AND tpm.bill_raisedate < DATE_ADD(?, INTERVAL 1 DAY)
      `;

        saleVolumeParams.push(start_date, end_date);
      }
      const [getSaleVolume] = await pool.query(
        trainerPaymentQuery,
        saleVolumeParams,
      );

      const servermaniparam = [];
      let serverMain = `SELECT 
          count(st.id) as all_server_trans_counts
          from server_trans st
           left join server_master sm on sm.id = st.server_id
           left JOIN customers AS c ON c.id = sm.customer_id 
                               WHERE 1 = 1`;

      if (start_date && end_date) {
        serverMain += ` AND CAST(st.created_date AS DATE) BETWEEN ? AND ?`;

        servermaniparam.push(start_date, end_date);
      }
      const [serverResult] = await pool.query(serverMain, servermaniparam);

      const ticketsQueryParams = [];

      let ticketsQuery = `SELECT
                          COUNT(t.ticket_id) AS total_tickets_counts
                        FROM tickets AS t
                        WHERE 1 = 1 `;

      if (start_date && end_date) {
        const dateFilter = ` AND CAST(t.created_at AS DATE) BETWEEN ? AND ?`;

        ticketsQuery += dateFilter;

        ticketsQueryParams.push(start_date, end_date);
      }

      //     if (Array.isArray(user_ids) && user_ids.length > 0) {
      //       const placeholders = user_ids.map(() => "?").join(",");

      //       const userFilter = `
      //   AND (
      //     t.manager_id IN (${placeholders})
      //     OR t.ra_id IN (${placeholders})
      //   )
      // `;

      //       ticketsQuery += userFilter;

      //       ticketsQueryParams.push(...user_ids, ...user_ids);
      //     }
      const [totalTickets] = await pool.query(ticketsQuery, ticketsQueryParams);

      const POST_SALES_TRACK_STATUSES = [
        "Student Verified",
        "Trainer Assigned",
        "Trainer Re-Assigned",
        "Class Scheduled",
        "Class Going",
        "Passedout Process",
        "Certificate Generated",
        "Completed",
        "Escalated",
        "Hold",
        "Discontinued",
        "Partially Closed",
        "Refund",
      ];
      const postSalesStatusPlaceholders = POST_SALES_TRACK_STATUSES.map(
        () => "?",
      ).join(", ");
      const allCustomerParams = [...POST_SALES_TRACK_STATUSES];
      let allCustomerQuery = `
        SELECT
          COUNT(DISTINCT ct.customer_id) AS all_customer
        FROM customer_track AS ct
        WHERE ct.status IN (${postSalesStatusPlaceholders})
      `;

      if (start_date && end_date) {
        allCustomerQuery += `
          AND ct.status_date >= ?
          AND ct.status_date < DATE_ADD(?, INTERVAL 1 DAY)
        `;
        allCustomerParams.push(start_date, end_date);
      }

      const [allCustomerResult] = await pool.query(
        allCustomerQuery,
        allCustomerParams,
      );

      // Response
      return {
        bucket_counts: {
          all_preSales_counts: parseInt(bucketCountResult[0]?.all_leads || 0),
          admission_total: parseInt(bucketCountResult[0]?.admission_total || 0),
          total_collection: parseInt(totalCounts[0]?.total_collection || 0),
          total_trainerPayment_count: parseInt(
            getSaleVolume[0]?.total_master_count || 0,
          ),
          all_server_trans_counts: parseInt(
            serverResult[0]?.all_server_trans_counts || 0,
          ),
          total_tickets_counts: parseInt(
            totalTickets[0]?.total_tickets_counts || 0,
          ),
          all_postSales_counts: parseInt(
            allCustomerResult[0]?.all_customer || 0,
          ),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getServerReport: async (start_date, end_date, type) => {
    try {
      const dateParams = [];
      const courseParams = [];

      let dateQuery = `
      SELECT
        CAST(sm.server_raise_date AS DATE) AS server_date,
        COUNT(DISTINCT sm.id) AS total,
        IFNULL(SUM(st.server_cost), 0) AS total_amount
      FROM server_master AS sm
      LEFT JOIN server_trans AS st 
        ON sm.id = st.server_id
        AND st.status = 'Approved'
      WHERE sm.status = 'Approved'
    `;

      let courseQuery = `
      SELECT
        t.name AS course_name,
        COUNT(DISTINCT sm.id) AS total,
        IFNULL(SUM(st.server_cost), 0) AS total_amount
      FROM server_master AS sm
      INNER JOIN customers AS c 
        ON sm.customer_id = c.id
      INNER JOIN technologies AS t 
        ON t.id = c.enrolled_course
      LEFT JOIN server_trans AS st 
        ON sm.id = st.server_id
        AND st.status = 'Approved'
      WHERE sm.status = 'Approved'
    `;

      // ✅ Date filter
      if (start_date && end_date) {
        dateQuery += ` AND DATE(sm.server_raise_date) BETWEEN ? AND ?`;
        courseQuery += ` AND DATE(sm.server_raise_date) BETWEEN ? AND ?`;

        dateParams.push(start_date, end_date);
        courseParams.push(start_date, end_date);
      }

      // ✅ Fix GROUP BY
      dateQuery += `
      GROUP BY DATE(sm.server_raise_date)
      ORDER BY server_date
    `;

      courseQuery += `
      GROUP BY t.name
      ORDER BY total_amount DESC
    `;

      let result;

      if (type === "Course") {
        result = await pool.query(courseQuery, courseParams);
      } else {
        result = await pool.query(dateQuery, dateParams);
      }

      return result[0];
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTicketReport: async (user_ids, start_date, end_date) => {
    try {
      const queryParams = [];
      let query = `SELECT 
                        u.user_name,
                        u.user_id,
                        u.view_user_id,
                        COUNT(t.ticket_id) AS total_tickets,
                        SUM(CASE WHEN t.status = 'Awaiting Employee' THEN 1 ELSE 0 END) AS open_count,
                        SUM(CASE WHEN t.status = 'Closed' THEN 1 ELSE 0 END) AS closed_count,
                        SUM(CASE WHEN t.status = 'Assigned' THEN 1 ELSE 0 END) AS pending_count,
                        CONCAT(
                            FLOOR(AVG(TIMESTAMPDIFF(MINUTE, t.created_at, t.closed_at)) / 60),
                            'h ',
                            FLOOR(MOD(AVG(TIMESTAMPDIFF(MINUTE, t.created_at, t.closed_at)), 60)),
                            'm'
                        ) AS avg_time,
                        SUM(
                            CASE 
                                WHEN t.status != 'Closed' 
                                AND TIMESTAMPDIFF(HOUR, t.created_at, NOW()) > 24 
                                THEN 1 
                                ELSE 0 
                            END
                        ) AS overdue_count
                    FROM ticket_track AS tt
                    INNER JOIN tickets AS t ON
                      t.ticket_id = tt.ticket_id
                    INNER JOIN users u ON
                      u.user_id = tt.assigned_to
                    WHERE tt.details IS NOT NULL`;

      if (user_ids) {
        const userIdsParam =
          Array.isArray(user_ids) && user_ids.length > 0
            ? user_ids.join(",")
            : null;
        query += ` AND u.user_id IN (${userIdsParam})`;
      }

      if (start_date && end_date) {
        query += ` AND CAST(t.created_at AS DATE) BETWEEN ? AND ?`;
        queryParams.push(start_date, end_date);
      }

      query += ` GROUP BY u.user_id, u.user_name`;

      const [result] = await pool.query(query, queryParams);

      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  candidateFeesHistory: async (start_date, end_date, status, name, phone) => {
    try {
      const queryParams = [];
      let query = `SELECT
                      c.id,
                      c.name,
                      c.phone,
                      c.email,
                      lm.assigned_to AS sale_id,
                      u.user_name AS sale_name,
                      u.view_user_id as sale_view_user_id,
                      t.name AS course_name,
                      lm.primary_fees,
                      pm.gst_amount,
                      pm.total_amount,
                      SUM(IFNULL(pt.amount, 0)) AS paid_amount,
                      SUM(IFNULL(pt.convenience_fees, 0)) AS convenience_fees_amount,
                      SUM(IFNULL(pt.amount, 0) + IFNULL(pt.convenience_fees, 0)) AS total_paid_amount,
                      pm.total_amount - SUM(IFNULL(pt.amount, 0)) AS pending_fees,
                      c.status,
                      pm.id AS payment_master_id,
                      c.created_date
                  FROM
                      lead_master AS lm
                  INNER JOIN customers AS c ON
                      c.lead_id = lm.id
                  INNER JOIN technologies AS t ON
                      c.enrolled_course = t.id
                  INNER JOIN users AS u ON
                    u.user_id = lm.assigned_to
                  LEFT JOIN payment_master AS pm ON
                      pm.lead_id = lm.id
                  LEFT JOIN payment_trans AS pt ON
                    pm.id = pt.payment_master_id
                      AND pt.payment_status <> 'Rejected'
                  WHERE 1 = 1`;

      if (start_date && end_date) {
        query += ` AND CAST(c.created_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(start_date, end_date);
      }

      if (status) {
        query += ` AND c.status = ?`;
        queryParams.push(status);
      }

      if (name) {
        query += ` AND c.name LIKE ?`;
        queryParams.push(`%${name}%`);
      }

      if (phone) {
        query += ` AND c.phone LIKE ?`;
        queryParams.push(`%${phone}%`);
      }

      query += ` GROUP BY
                    c.id,
                    c.name,
                    c.phone,
                    c.email,
                    lm.assigned_to,
                    u.user_name,
                    t.name,
                    lm.primary_fees,
                    pm.gst_amount,
                    pm.total_amount,
                    c.status,
                    pm.id,
                    c.created_date`;

      const [result] = await pool.query(query, queryParams);

      let transMap = new Map();
      const paymentMasterIds = [
        ...new Set(result.map((item) => item.payment_master_id)),
      ];

      if (paymentMasterIds.length > 0) {
        const [transactions] = await pool.query(
          `SELECT
              pt.id,
              pt.amount,
              IFNULL(pt.convenience_fees, 0) as convenience_fees,
              pt.invoice_number,
              pt.invoice_date,
              pt.payment_master_id,
              pm.name AS mode
          FROM
              payment_trans AS pt
          INNER JOIN payment_mode AS pm ON
            pt.paymode_id = pm.id
          WHERE
              pt.payment_master_id IN (?)
              AND pt.payment_status <> 'Rejected'
          ORDER BY
              pt.invoice_date ASC`,
          [paymentMasterIds],
        );

        transactions.forEach((t) =>
          transMap.set(t.payment_master_id, [
            ...(transMap.get(t.payment_master_id) || []),
            t,
          ]),
        );
      }

      const formattedResult = result.map((item) => {
        const trans = transMap.get(item.payment_master_id) || [];

        const formatInstallment = (t) => {
          if (t) {
            return {
              amount: t.amount,
              date: t.invoice_date,
              mode: t.mode,
              convenience_fees: t.convenience_fees,
            };
          }
          return {
            amount: null,
            date: null,
            mode: null,
            convenience_fees: null,
          };
        };

        const { payment_master_id, ...rest } = item;

        return {
          ...rest,
          payment_master_id,
          "1st_installment": formatInstallment(trans[0]),
          "2nd_installment": formatInstallment(trans[1]),
          "3rd_installment": formatInstallment(trans[2]),
          "4th_installment": formatInstallment(trans[3]),
          "5th_installment": formatInstallment(trans[4]),
        };
      });

      return formattedResult;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  regionReportDatewise: async (start_date, end_date, type) => {
    try {
      let query;
      let params;

      if (type === "month") {
        params = [
          start_date,
          end_date, // lead_data
          start_date,
          end_date, // join_data
          start_date,
          end_date, // collection_data
        ];

        query = `
        WITH lead_data AS (
            SELECT
                CASE
                    WHEN DAY(lm.created_date) >= 26
                    THEN STR_TO_DATE(
                            CONCAT(
                                YEAR(DATE_ADD(lm.created_date, INTERVAL 1 MONTH)), '-',
                                LPAD(MONTH(DATE_ADD(lm.created_date, INTERVAL 1 MONTH)), 2, '0'),
                                '-01'
                            ), '%Y-%m-%d'
                         )
                    ELSE STR_TO_DATE(
                            CONCAT(
                                YEAR(lm.created_date), '-',
                                LPAD(MONTH(lm.created_date), 2, '0'),
                                '-01'
                            ), '%Y-%m-%d'
                         )
                END AS billing_month,
                lr.name AS region_name,
                COUNT(*) AS total_leads
            FROM lead_master lm
            INNER JOIN region lr ON lr.id = lm.region_id
            WHERE lm.created_date >= ?
              AND lm.created_date < DATE_ADD(DATE(?), INTERVAL 1 DAY)
            GROUP BY billing_month, lr.name
        ),
        join_data AS (
            SELECT
                CASE
                    WHEN DAY(c.created_date) >= 26
                    THEN STR_TO_DATE(
                            CONCAT(
                                YEAR(DATE_ADD(c.created_date, INTERVAL 1 MONTH)), '-',
                                LPAD(MONTH(DATE_ADD(c.created_date, INTERVAL 1 MONTH)), 2, '0'),
                                '-01'
                            ), '%Y-%m-%d'
                         )
                    ELSE STR_TO_DATE(
                            CONCAT(
                                YEAR(c.created_date), '-',
                                LPAD(MONTH(c.created_date), 2, '0'),
                                '-01'
                            ), '%Y-%m-%d'
                         )
                END AS billing_month,
                cr.name AS region_name,
                COUNT(DISTINCT c.id) AS total_joins
            FROM customers c
            INNER JOIN region cr ON cr.id = c.region_id
            WHERE c.created_date >= ?
              AND c.created_date < DATE_ADD(DATE(?), INTERVAL 1 DAY)
            GROUP BY billing_month, cr.name
        ),
        collection_data AS (
            SELECT
                CASE
                    WHEN DAY(pt.invoice_date) >= 26
                    THEN STR_TO_DATE(
                            CONCAT(
                                YEAR(DATE_ADD(pt.invoice_date, INTERVAL 1 MONTH)), '-',
                                LPAD(MONTH(DATE_ADD(pt.invoice_date, INTERVAL 1 MONTH)), 2, '0'),
                                '-01'
                            ), '%Y-%m-%d'
                         )
                    ELSE STR_TO_DATE(
                            CONCAT(
                                YEAR(pt.invoice_date), '-',
                                LPAD(MONTH(pt.invoice_date), 2, '0'),
                                '-01'
                            ), '%Y-%m-%d'
                         )
                END AS billing_month,
                cr.name AS region_name,
                SUM(pt.amount + pt.convenience_fees) AS total_collection
            FROM payment_trans pt
            INNER JOIN payment_master pm ON pm.id = pt.payment_master_id
            INNER JOIN customers c ON c.lead_id = pm.lead_id
            INNER JOIN region cr ON cr.id = c.region_id
            WHERE pt.invoice_date >= ?
              AND pt.invoice_date < DATE_ADD(DATE(?), INTERVAL 1 DAY)
              AND pt.payment_status <> 'Rejected'
            GROUP BY billing_month, cr.name
        ),
        all_months AS (
            SELECT billing_month FROM lead_data
            UNION
            SELECT billing_month FROM join_data
            UNION
            SELECT billing_month FROM collection_data
        ),
        combined_metrics AS (
            SELECT billing_month, region_name, total_leads, 0 AS total_joins, 0 AS total_collection FROM lead_data
            UNION ALL
            SELECT billing_month, region_name, 0, total_joins, 0 FROM join_data
            UNION ALL
            SELECT billing_month, region_name, 0, 0, total_collection FROM collection_data
        )
        SELECT
            DATE_FORMAT(am.billing_month, '%M %Y') AS date,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Hub'       THEN cm.total_leads      ELSE 0 END), 0) AS hub_leads,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Hub'       THEN cm.total_joins      ELSE 0 END), 0) AS hub_joins,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Hub'       THEN cm.total_collection ELSE 0 END), 0) AS hub_collections,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Chennai'   THEN cm.total_leads      ELSE 0 END), 0) AS chennai_leads,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Chennai'   THEN cm.total_joins      ELSE 0 END), 0) AS chennai_joins,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Chennai'   THEN cm.total_collection ELSE 0 END), 0) AS chennai_collections,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Bangalore' THEN cm.total_leads      ELSE 0 END), 0) AS bangalore_leads,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Bangalore' THEN cm.total_joins      ELSE 0 END), 0) AS bangalore_joins,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Bangalore' THEN cm.total_collection ELSE 0 END), 0) AS bangalore_collections,
            IFNULL(SUM(cm.total_leads),      0) AS overall_leads,
            IFNULL(SUM(cm.total_joins),      0) AS overall_joins,
            IFNULL(SUM(cm.total_collection), 0) AS overall_collections
        FROM all_months am
        LEFT JOIN combined_metrics cm ON cm.billing_month = am.billing_month
        GROUP BY am.billing_month
        ORDER BY am.billing_month ASC`;
      } else {
        // date type
        params = [
          start_date,
          end_date, // date_range
          start_date,
          end_date, // lead_data
          start_date,
          end_date, // join_data
          start_date,
          end_date, // collection_data
        ];

        query = `
        WITH RECURSIVE date_range AS (
            SELECT DATE(?) AS report_date
            UNION ALL
            SELECT DATE_ADD(report_date, INTERVAL 1 DAY)
            FROM date_range
            WHERE report_date < LEAST(DATE(?), CURDATE())
        ),
        lead_data AS (
            SELECT
                DATE(lm.created_date) AS report_date,
                lr.name AS region_name,
                COUNT(*) AS total_leads
            FROM lead_master lm
            INNER JOIN region lr ON lr.id = lm.region_id
            WHERE lm.created_date >= ?
              AND lm.created_date < DATE_ADD(DATE(?), INTERVAL 1 DAY)
            GROUP BY DATE(lm.created_date), lr.name
        ),
        join_data AS (
            SELECT
                DATE(c.created_date) AS report_date,
                cr.name AS region_name,
                COUNT(DISTINCT c.id) AS total_joins
            FROM customers c
            INNER JOIN region cr ON cr.id = c.region_id
            WHERE c.created_date >= ?
              AND c.created_date < DATE_ADD(DATE(?), INTERVAL 1 DAY)
            GROUP BY DATE(c.created_date), cr.name
        ),
        collection_data AS (
            SELECT
                DATE(pt.invoice_date) AS report_date,
                cr.name AS region_name,
                SUM(pt.amount + pt.convenience_fees) AS total_collection
            FROM payment_trans pt
            INNER JOIN payment_master pm ON pm.id = pt.payment_master_id
            INNER JOIN customers c ON c.lead_id = pm.lead_id
            INNER JOIN region cr ON cr.id = c.region_id
            WHERE pt.invoice_date >= ?
              AND pt.invoice_date < DATE_ADD(DATE(?), INTERVAL 1 DAY)
              AND pt.payment_status <> 'Rejected'
            GROUP BY DATE(pt.invoice_date), cr.name
        ),
        combined_metrics AS (
            SELECT report_date, region_name, total_leads, 0 AS total_joins, 0 AS total_collection FROM lead_data
            UNION ALL
            SELECT report_date, region_name, 0, total_joins, 0 FROM join_data
            UNION ALL
            SELECT report_date, region_name, 0, 0, total_collection FROM collection_data
        )
        SELECT
            DATE_FORMAT(dr.report_date, '%Y-%m-%d') AS date,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Hub'       THEN cm.total_leads      ELSE 0 END), 0) AS hub_leads,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Hub'       THEN cm.total_joins      ELSE 0 END), 0) AS hub_joins,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Hub'       THEN cm.total_collection ELSE 0 END), 0) AS hub_collections,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Chennai'   THEN cm.total_leads      ELSE 0 END), 0) AS chennai_leads,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Chennai'   THEN cm.total_joins      ELSE 0 END), 0) AS chennai_joins,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Chennai'   THEN cm.total_collection ELSE 0 END), 0) AS chennai_collections,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Bangalore' THEN cm.total_leads      ELSE 0 END), 0) AS bangalore_leads,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Bangalore' THEN cm.total_joins      ELSE 0 END), 0) AS bangalore_joins,
            IFNULL(SUM(CASE WHEN cm.region_name = 'Bangalore' THEN cm.total_collection ELSE 0 END), 0) AS bangalore_collections,
            IFNULL(SUM(cm.total_leads),      0) AS overall_leads,
            IFNULL(SUM(cm.total_joins),      0) AS overall_joins,
            IFNULL(SUM(cm.total_collection), 0) AS overall_collections
        FROM date_range dr
        LEFT JOIN combined_metrics cm ON cm.report_date = dr.report_date
        WHERE dr.report_date <= CURDATE()
        GROUP BY dr.report_date
        ORDER BY dr.report_date ASC`;
      }

      const [result] = await pool.query(query, params);
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadSourceReport: async (start_date, end_date, user_ids) => {
    try {
      const params = [start_date, end_date, user_ids];
      let query = `CALL sp_lead_source_report(?, ?, ?)`;
      const [result] = await pool.query(query, params);
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  annualReport: async (start_date, end_date) => {
    try {
      const leadQuery = `
      SELECT
        CASE
          WHEN DAY(created_date) >= 26
            THEN MONTH(DATE_ADD(created_date, INTERVAL 1 MONTH))
          ELSE MONTH(created_date)
        END AS report_month,

        CASE
          WHEN DAY(created_date) >= 26
            THEN YEAR(DATE_ADD(created_date, INTERVAL 1 MONTH))
          ELSE YEAR(created_date)
        END AS report_year,

        COUNT(*) AS leads
      FROM lead_master
      WHERE DATE(created_date) BETWEEN ? AND ?
      GROUP BY report_year, report_month
    `;

      const joinQuery = `
      SELECT
        CASE
          WHEN DAY(created_date) >= 26
            THEN MONTH(DATE_ADD(created_date, INTERVAL 1 MONTH))
          ELSE MONTH(created_date)
        END AS report_month,

        CASE
          WHEN DAY(created_date) >= 26
            THEN YEAR(DATE_ADD(created_date, INTERVAL 1 MONTH))
          ELSE YEAR(created_date)
        END AS report_year,

        COUNT(*) AS joints
      FROM customers
      WHERE DATE(created_date) BETWEEN ? AND ?
      GROUP BY report_year, report_month
    `;

      const paymentQuery = `
      SELECT
        CASE
          WHEN DAY(invoice_date) >= 26
            THEN MONTH(DATE_ADD(invoice_date, INTERVAL 1 MONTH))
          ELSE MONTH(invoice_date)
        END AS report_month,

        CASE
          WHEN DAY(invoice_date) >= 26
            THEN YEAR(DATE_ADD(invoice_date, INTERVAL 1 MONTH))
          ELSE YEAR(invoice_date)
        END AS report_year,

        ROUND(
          SUM(
            IFNULL(amount, 0) +
            IFNULL(convenience_fees, 0)
          ),
          2
        ) AS payments

      FROM payment_trans

      WHERE DATE(invoice_date) BETWEEN ? AND ?
        AND payment_status <> 'Rejected'
      GROUP BY report_year, report_month
    `;

      const [[leadRows], [joinRows], [paymentRows]] = await Promise.all([
        pool.query(leadQuery, [start_date, end_date]),
        pool.query(joinQuery, [start_date, end_date]),
        pool.query(paymentQuery, [start_date, end_date]),
      ]);

      const rowsMap = {};

      const getKey = (year, month) => `${year}_${month}`;

      // Leads
      leadRows.forEach((row) => {
        const key = getKey(row.report_year, row.report_month);

        rowsMap[key] = {
          report_year: row.report_year,
          report_month: row.report_month,
          leads: Number(row.leads || 0),
          joints: 0,
          payments: 0,
        };
      });

      // Joins
      joinRows.forEach((row) => {
        const key = getKey(row.report_year, row.report_month);

        if (!rowsMap[key]) {
          rowsMap[key] = {
            report_year: row.report_year,
            report_month: row.report_month,
            leads: 0,
            joints: 0,
            payments: 0,
          };
        }

        rowsMap[key].joints = Number(row.joints || 0);
      });

      // Payments
      paymentRows.forEach((row) => {
        const key = getKey(row.report_year, row.report_month);

        if (!rowsMap[key]) {
          rowsMap[key] = {
            report_year: row.report_year,
            report_month: row.report_month,
            leads: 0,
            joints: 0,
            payments: 0,
          };
        }

        rowsMap[key].payments = Number(row.payments || 0);
      });

      const rows = Object.values(rowsMap);

      rows.forEach((row) => {
        row.quarter_name =
          row.report_month >= 4 && row.report_month <= 6
            ? "Q1"
            : row.report_month >= 7 && row.report_month <= 9
              ? "Q2"
              : row.report_month >= 10 && row.report_month <= 12
                ? "Q3"
                : "Q4";

        row.half_name =
          row.report_month >= 4 && row.report_month <= 9
            ? "FIRST_HALF"
            : "SECOND_HALF";

        row.financial_year = row.report_year;
      });

      rows.sort((a, b) => {
        if (a.financial_year !== b.financial_year) {
          return a.financial_year - b.financial_year;
        }
        return a.report_month - b.report_month;
      });

      const result = {};

      const monthNames = {
        1: "JAN",
        2: "FEB",
        3: "MAR",
        4: "APR",
        5: "MAY",
        6: "JUN",
        7: "JUL",
        8: "AUG",
        9: "SEP",
        10: "OCT",
        11: "NOV",
        12: "DEC",
      };

      rows.forEach((row) => {
        const fy = row.financial_year;

        if (!result[fy]) {
          result[fy] = {
            financial_year: fy,

            total: {
              lead: 0,
              joint: 0,
              payment: 0,
            },

            average_per_month: {
              lead: 0,
              joint: 0,
              payment: 0,
            },

            average_per_day: {
              lead: 0,
              joint: 0,
              payment: 0,
            },

            half_yearly: {
              first_half: {
                lead: 0,
                joint: 0,
                payment: 0,
              },
              second_half: {
                lead: 0,
                joint: 0,
                payment: 0,
              },
            },

            quarterly: {
              Q1: { lead: 0, joint: 0, payment: 0 },
              Q2: { lead: 0, joint: 0, payment: 0 },
              Q3: { lead: 0, joint: 0, payment: 0 },
              Q4: { lead: 0, joint: 0, payment: 0 },
            },

            monthly: {
              JAN: { lead: 0, joint: 0, payment: 0 },
              FEB: { lead: 0, joint: 0, payment: 0 },
              MAR: { lead: 0, joint: 0, payment: 0 },
              APR: { lead: 0, joint: 0, payment: 0 },
              MAY: { lead: 0, joint: 0, payment: 0 },
              JUN: { lead: 0, joint: 0, payment: 0 },
              JUL: { lead: 0, joint: 0, payment: 0 },
              AUG: { lead: 0, joint: 0, payment: 0 },
              SEP: { lead: 0, joint: 0, payment: 0 },
              OCT: { lead: 0, joint: 0, payment: 0 },
              NOV: { lead: 0, joint: 0, payment: 0 },
              DEC: { lead: 0, joint: 0, payment: 0 },
            },
          };
        }

        const lead = Number(row.leads || 0);
        const joint = Number(row.joints || 0);
        const payment = Number(row.payments || 0);

        const monthName = monthNames[row.report_month];

        result[fy].monthly[monthName] = {
          lead,
          joint,
          payment,
        };

        result[fy].total.lead += lead;
        result[fy].total.joint += joint;
        result[fy].total.payment += payment;

        result[fy].quarterly[row.quarter_name].lead += lead;
        result[fy].quarterly[row.quarter_name].joint += joint;
        result[fy].quarterly[row.quarter_name].payment += payment;

        const halfKey =
          row.half_name === "FIRST_HALF" ? "first_half" : "second_half";

        result[fy].half_yearly[halfKey].lead += lead;
        result[fy].half_yearly[halfKey].joint += joint;
        result[fy].half_yearly[halfKey].payment += payment;
      });

      Object.values(result).forEach((fyData) => {
        fyData.average_per_month = {
          lead: Number((fyData.total.lead / 12).toFixed(2)),
          joint: Number((fyData.total.joint / 12).toFixed(2)),
          payment: Number((fyData.total.payment / 12).toFixed(2)),
        };

        fyData.average_per_day = {
          lead: Number((fyData.total.lead / 365).toFixed(2)),
          joint: Number((fyData.total.joint / 365).toFixed(2)),
          payment: Number((fyData.total.payment / 365).toFixed(2)),
        };
      });

      return Object.values(result);
    } catch (error) {
      throw new Error(error.message);
    }
  },

  reportUserWiseScoreBoard: async (
    user_ids,
    start_date,
    end_date,
    boundaryDay = 26,
    type = "month",
  ) => {
    try {
      const userIdsParam =
        Array.isArray(user_ids) && user_ids.length > 0
          ? user_ids.join(",")
          : user_ids || null;

      const params = [];
      params.push(userIdsParam);
      params.push(userIdsParam);
      params.push(start_date);
      params.push(end_date);
      params.push(start_date);
      params.push(end_date);
      params.push(start_date);
      params.push(end_date);
      params.push(start_date);
      params.push(end_date);
      params.push(start_date);
      params.push(end_date);
      params.push(start_date);
      params.push(end_date);
      let query = `WITH RECURSIVE date_series AS (
                        SELECT DATE('${start_date}') AS dt
                        UNION ALL
                        SELECT DATE_ADD(dt, INTERVAL 1 DAY)
                        FROM date_series
                        WHERE dt < DATE('${end_date}')
                    ),
                    labels AS (
                        SELECT DISTINCT
                            CASE
                                WHEN '${type}' = 'date'
                                    THEN DATE_FORMAT(dt, '%Y-%m-%d')
                                ELSE DATE_FORMAT(
                                    CASE
                                        WHEN DAY(dt) >= ${boundaryDay}
                                            THEN DATE_ADD(dt, INTERVAL 1 MONTH)
                                        ELSE dt
                                    END,
                                    '%M %Y'
                                )
                            END AS label,

                            CASE
                                WHEN '${type}' = 'date'
                                    THEN DATE_FORMAT(dt, '%Y-%m-%d')
                                ELSE DATE_FORMAT(
                                    CASE
                                        WHEN DAY(dt) >= ${boundaryDay}
                                            THEN DATE_ADD(dt, INTERVAL 1 MONTH)
                                        ELSE dt
                                    END,
                                    '%b %Y'
                                )
                            END AS month
                        FROM date_series
                    ),
                    sales_users AS (
                        SELECT user_id, user_name, view_user_id
                        FROM users
                        WHERE roles LIKE '%Sale%'
                          AND (
                                ? IS NULL
                                OR FIND_IN_SET(user_id, ?)
                              )
                    ),
                    sale_data AS (
                        SELECT
                            u.user_id,
                            CASE
                                WHEN '${type}' = 'date'
                                    THEN DATE_FORMAT(CAST(pm.created_date AS DATE), '%Y-%m-%d')
                                ELSE DATE_FORMAT(
                                    CASE
                                        WHEN DAY(pm.created_date) >= ${boundaryDay}
                                            THEN DATE_ADD(pm.created_date, INTERVAL 1 MONTH)
                                        ELSE pm.created_date
                                    END,
                                    '%M %Y'
                                )
                            END AS sale_month,
                            IFNULL(SUM(pm.total_amount), 0) AS sale_volume
                        FROM users u
                        JOIN lead_master l ON l.assigned_to = u.user_id
                        JOIN customers c ON c.lead_id = l.id
                        JOIN payment_master pm ON pm.lead_id = c.lead_id
                        WHERE u.user_id IN (SELECT user_id FROM sales_users)
                          AND pm.created_date >= ?
                          AND pm.created_date < DATE_ADD(?, INTERVAL 1 DAY)
                        GROUP BY u.user_id, sale_month
                    ),
                    collection_data AS (
                        SELECT
                            u.user_id,
                            CASE
                                WHEN '${type}' = 'date'
                                    THEN DATE_FORMAT(CAST(c.created_date AS DATE), '%Y-%m-%d')
                                ELSE DATE_FORMAT(
                                    CASE
                                        WHEN DAY(c.created_date) >= ${boundaryDay}
                                            THEN DATE_ADD(c.created_date, INTERVAL 1 MONTH)
                                        ELSE c.created_date
                                    END,
                                    '%M %Y'
                                )
                            END AS sale_month,
                            IFNULL(SUM(pt.amount), 0) +
                            IFNULL(SUM(pt.convenience_fees), 0) AS collection
                        FROM users u
                        JOIN lead_master l ON l.assigned_to = u.user_id
                        JOIN customers c ON c.lead_id = l.id
                        JOIN payment_master pm ON pm.lead_id = c.lead_id
                        JOIN payment_trans pt ON pt.payment_master_id = pm.id
                        WHERE u.user_id IN (SELECT user_id FROM sales_users)
                          AND c.created_date >= ?
                          AND c.created_date < DATE_ADD(?, INTERVAL 1 DAY)
                          AND pt.payment_status <> 'Rejected'
                        GROUP BY u.user_id, sale_month
                    ),
                    total_collection_data AS (
                        SELECT
                            u.user_id,
                            CASE
                                WHEN '${type}' = 'date'
                                    THEN DATE_FORMAT(CAST(pt.invoice_date AS DATE), '%Y-%m-%d')
                                ELSE DATE_FORMAT(
                                    CASE
                                        WHEN DAY(pt.invoice_date) >= ${boundaryDay}
                                            THEN DATE_ADD(pt.invoice_date, INTERVAL 1 MONTH)
                                        ELSE pt.invoice_date
                                    END,
                                    '%M %Y'
                                )
                            END AS sale_month,
                            IFNULL(SUM(pt.amount), 0) +
                            IFNULL(SUM(pt.convenience_fees), 0) AS total_collection
                        FROM users u
                        JOIN lead_master l ON l.assigned_to = u.user_id
                        JOIN customers c ON c.lead_id = l.id
                        JOIN payment_master pm ON pm.lead_id = c.lead_id
                        JOIN payment_trans pt ON pt.payment_master_id = pm.id
                        WHERE u.user_id IN (SELECT user_id FROM sales_users)
                          AND pt.invoice_date >= ?
                          AND pt.invoice_date < DATE_ADD(?, INTERVAL 1 DAY)
                          AND pt.payment_status <> 'Rejected'
                        GROUP BY u.user_id, sale_month
                    ),
                    lead_data AS (
                        SELECT
                            u.user_id,
                            CASE
                                WHEN '${type}' = 'date'
                                    THEN DATE_FORMAT(CAST(l.created_date AS DATE), '%Y-%m-%d')
                                ELSE DATE_FORMAT(
                                    CASE
                                        WHEN DAY(l.created_date) >= ${boundaryDay}
                                            THEN DATE_ADD(l.created_date, INTERVAL 1 MONTH)
                                        ELSE l.created_date
                                    END,
                                    '%M %Y'
                                )
                            END AS sale_month,
                            COUNT(DISTINCT l.id) AS total_leads,
                            COUNT(DISTINCT c.id) AS customer_count
                        FROM users u
                        JOIN lead_master l ON l.assigned_to = u.user_id
                        LEFT JOIN customers c ON c.lead_id = l.id
                        WHERE u.user_id IN (SELECT user_id FROM sales_users)
                          AND l.created_date >= ?
                          AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
                        GROUP BY u.user_id, sale_month
                    ),
                    followup_data AS (
                        SELECT
                            u.user_id,
                            CASE
                                WHEN '${type}' = 'date'
                                    THEN DATE_FORMAT(CAST(lfh.next_follow_up_date AS DATE), '%Y-%m-%d')
                                ELSE DATE_FORMAT(
                                    CASE
                                        WHEN DAY(lfh.next_follow_up_date) >= ${boundaryDay}
                                            THEN DATE_ADD(lfh.next_follow_up_date, INTERVAL 1 MONTH)
                                        ELSE lfh.next_follow_up_date
                                    END,
                                    '%M %Y'
                                )
                            END AS sale_month,
                            COUNT(DISTINCT lfh.id) AS lead_followup_count,
                            COUNT(DISTINCT CASE WHEN lfh.is_updated = 1 THEN lfh.id END) AS followup_handled,
                            COUNT(DISTINCT CASE WHEN lfh.is_updated = 0 THEN lfh.id END) AS followup_unhandled
                        FROM users u
                        JOIN lead_master l ON l.assigned_to = u.user_id
                        JOIN lead_follow_up_history lfh ON lfh.lead_id = l.id
                        LEFT JOIN customers c ON c.lead_id = l.id
                        WHERE c.id IS NULL
                          AND u.user_id IN (SELECT user_id FROM sales_users)
                          AND lfh.next_follow_up_date >= ?
                          AND lfh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)
                        GROUP BY u.user_id, sale_month
                    ),
                    joining_data AS (
                        SELECT
                            u.user_id,

                            CASE
                                WHEN '${type}' = 'date'
                                    THEN DATE_FORMAT(CAST(c.created_date AS DATE), '%Y-%m-%d')
                                ELSE DATE_FORMAT(
                                    CASE
                                        WHEN DAY(c.created_date) >= ${boundaryDay}
                                            THEN DATE_ADD(c.created_date, INTERVAL 1 MONTH)
                                        ELSE c.created_date
                                    END,
                                    '%M %Y'
                                )
                            END AS sale_month,
                            COUNT(DISTINCT c.id) AS joined_customers
                        FROM users u
                        JOIN lead_master l ON l.assigned_to = u.user_id
                        JOIN customers c ON c.lead_id = l.id
                        WHERE u.user_id IN (SELECT user_id FROM sales_users)
                          AND c.created_date >= ?
                          AND c.created_date < DATE_ADD(?, INTERVAL 1 DAY)
                        GROUP BY u.user_id, sale_month
                    ),
                    target_data AS (
                        SELECT t1.*
                        FROM user_target_master t1
                        INNER JOIN (
                            SELECT user_id, MAX(id) AS max_id
                            FROM user_target_master
                            WHERE user_id IN (SELECT user_id FROM sales_users)
                            GROUP BY user_id
                        ) t2
                        ON t1.user_id = t2.user_id
                        AND t1.id = t2.max_id
                    )
                    SELECT
                        su.user_id,
                        su.user_name,
                        su.view_user_id,
                        l.month,
                        l.label,
                        ROUND(IFNULL(sd.sale_volume, 0), 2) AS sale_volume,
                        ROUND(IFNULL(cd.collection, 0), 2) AS collection,
                        ROUND(IFNULL(td2.total_collection, 0), 2) AS total_collection,
                        ROUND(
                            GREATEST(
                                0,
                                IFNULL(sd.sale_volume, 0) -
                                IFNULL(cd.collection, 0)
                            ),
                            2
                        ) AS pending,
                        IFNULL(tg.target_month, '') AS target_month,
                        IFNULL(tg.target_value, 0) AS target_value,
                        CASE
                            WHEN IFNULL(tg.target_value, 0) > 0
                                THEN ROUND(
                                    (IFNULL(td2.total_collection, 0) / tg.target_value) * 100,
                                    2
                                )
                            ELSE 0
                        END AS percentage,
                        IFNULL(ld.total_leads, 0) AS total_leads,
                        IFNULL(ld.customer_count, 0) AS customer_count,
                        CASE
                            WHEN IFNULL(ld.total_leads, 0) > 0
                                THEN ROUND(
                                    (IFNULL(ld.customer_count, 0) / ld.total_leads) * 100,
                                    2
                                )
                            ELSE 0
                        END AS lead_to_customer_percentage,
                        IFNULL(fd.lead_followup_count, 0) AS lead_followup_count,
                        IFNULL(fd.followup_handled, 0) AS followup_handled,
                        IFNULL(fd.followup_unhandled, 0) AS followup_unhandled,
                        CASE
                            WHEN IFNULL(fd.lead_followup_count, 0) > 0
                                THEN ROUND(
                                    (IFNULL(fd.followup_handled, 0) / fd.lead_followup_count) * 100,
                                    2
                                )
                            ELSE 0
                        END AS followup_handled_percentage,
                        IFNULL(jd.joined_customers, 0) AS joined_customers
                    FROM sales_users su
                    CROSS JOIN labels l
                    LEFT JOIN sale_data sd
                        ON sd.user_id = su.user_id
                      AND sd.sale_month = l.label
                    LEFT JOIN collection_data cd
                        ON cd.user_id = su.user_id
                      AND cd.sale_month = l.label
                    LEFT JOIN total_collection_data td2
                        ON td2.user_id = su.user_id
                      AND td2.sale_month = l.label
                    LEFT JOIN lead_data ld
                        ON ld.user_id = su.user_id
                      AND ld.sale_month = l.label
                    LEFT JOIN followup_data fd
                        ON fd.user_id = su.user_id
                      AND fd.sale_month = l.label
                    LEFT JOIN joining_data jd
                        ON jd.user_id = su.user_id
                      AND jd.sale_month = l.label
                    LEFT JOIN target_data tg
                        ON tg.user_id = su.user_id
                    ORDER BY su.user_id, l.label;`;

      const [result] = await pool.query(query, params);
      return result;
    } catch (err) {
      throw new Error(err.message || String(err));
    }
  },
};

module.exports = ReportModel;
