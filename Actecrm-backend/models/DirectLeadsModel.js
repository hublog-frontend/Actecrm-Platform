const pool = require("../config/dbconfig");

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

function formatToBackendIST(date) {
  const istDate = new Date(
    date.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }),
  );
  const pad = (n) => String(n).padStart(2, "0");

  const year = istDate.getFullYear();
  const month = pad(istDate.getMonth() + 1);
  const day = pad(istDate.getDate());
  const hours = pad(istDate.getHours());
  const minutes = pad(istDate.getMinutes());
  const seconds = pad(istDate.getSeconds());

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

const DirectLeadsModel = {
  insertDirectLead: async ({
    name = null,
    email = null,
    phone = null,
    course = null,
    with_ai = 0,
    mode_of_class = null,
    branch_id = null,
    preferred_branch_id = null,
    region_id = null,
    how_do_you_know_acte = null,
    batch_type = null,
    batch_timing = null,
    enquiry_type = null,
    prupose_of_doing_course = null,
  }) => {
    try {
      const toNullableInt = (val) =>
        val === "" || val === undefined || val === null ? null : Number(val);

      const trimmedEmail =
        email !== undefined && email !== null ? String(email).trim() : "";
      const trimmedPhone =
        phone !== undefined && phone !== null ? String(phone).trim() : "";

      if (trimmedEmail || trimmedPhone) {
        const dupClauses = [];
        const dupParams = [];

        if (trimmedEmail) {
          dupClauses.push(`LOWER(TRIM(email)) = LOWER(?)`);
          dupParams.push(trimmedEmail);
        }
        if (trimmedPhone) {
          dupClauses.push(`TRIM(phone) = ?`);
          dupParams.push(trimmedPhone);
        }

        const [existing] = await pool.query(
          `SELECT id, email, phone
           FROM direct_leads
           WHERE ${dupClauses.join(" OR ")}
           LIMIT 1`,
          dupParams,
        );

        if (existing.length > 0) {
          const matchedEmail =
            trimmedEmail &&
            existing[0].email &&
            String(existing[0].email).trim().toLowerCase() ===
              trimmedEmail.toLowerCase();
          const matchedPhone =
            trimmedPhone &&
            existing[0].phone &&
            String(existing[0].phone).trim() === trimmedPhone;

          let msg = "Email or phone already exists";
          if (matchedEmail && matchedPhone) {
            msg = "Email and phone already exists";
          } else if (matchedEmail) {
            msg = "Email already exists";
          } else if (matchedPhone) {
            msg = "Phone already exists";
          }

          const dupError = new Error(msg);
          dupError.statusCode = 409;
          throw dupError;
        }
      }

      const createdDate = formatToBackendIST(new Date());

      const insertQuery = `
        INSERT INTO direct_leads (
          name,
          email,
          phone,
          course,
          with_ai,
          mode_of_class,
          branch_id,
          preferred_branch_id,
          region_id,
          how_do_you_know_acte,
          batch_type,
          batch_timing,
          enquiry_type,
          prupose_of_doing_course,
          created_date
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const values = [
        name ?? null,
        trimmedEmail || null,
        trimmedPhone || null,
        course ?? null,
        Number(with_ai) === 1 || with_ai === true ? 1 : 0,
        toNullableInt(mode_of_class),
        toNullableInt(branch_id),
        toNullableInt(preferred_branch_id),
        toNullableInt(region_id),
        how_do_you_know_acte ?? null,
        toNullableInt(batch_type),
        toNullableInt(batch_timing),
        enquiry_type ?? null,
        prupose_of_doing_course ?? null,
        createdDate,
      ];

      const [result] = await pool.query(insertQuery, values);
      return {
        id: result.insertId,
        affectedRows: result.affectedRows,
      };
    } catch (error) {
      if (error.statusCode) throw error;
      throw new Error(error.message);
    }
  },

  getDirectLeads: async ({
    start_date = null,
    end_date = null,
    region_id = null,
    branch_id = null,
    mode_of_class = null,
    batch_type = null,
    search = "",
    page = 1,
    limit = 10,
  }) => {
    try {
      const baseWhereClauses = [];
      const baseParams = [];

      if (start_date && end_date) {
        baseWhereClauses.push(
          `dl.created_date >= ? AND dl.created_date < DATE_ADD(?, INTERVAL 1 DAY)`,
        );
        baseParams.push(start_date, end_date);
      }

      if (mode_of_class) {
        baseWhereClauses.push(`dl.mode_of_class = ?`);
        baseParams.push(mode_of_class);
      }

      if (batch_type) {
        baseWhereClauses.push(`dl.batch_type = ?`);
        baseParams.push(batch_type);
      }

      if (search && String(search).trim() !== "") {
        const term = `%${String(search).trim()}%`;
        baseWhereClauses.push(
          `(dl.name LIKE ? OR dl.email LIKE ? OR dl.phone LIKE ? OR dl.course LIKE ?)`,
        );
        baseParams.push(term, term, term, term);
      }

      const whereClauses = [...baseWhereClauses];
      const params = [...baseParams];

      if (region_id) {
        whereClauses.push(`dl.region_id = ?`);
        params.push(region_id);
      }

      if (branch_id) {
        whereClauses.push(`dl.branch_id = ?`);
        params.push(branch_id);
      }

      const baseWhereSql =
        baseWhereClauses.length > 0
          ? `WHERE ${baseWhereClauses.join(" AND ")}`
          : "";

      const whereSql =
        whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

      const pageNumber = Math.max(1, parseInt(page, 10) || 1);
      const limitNumber = Math.max(1, parseInt(limit, 10) || 10);
      const offset = (pageNumber - 1) * limitNumber;

      // Single-pass count grouped by branch & region so branch_counts always shows all regions/branches while total respects region_id/branch_id
      const countQuery = `
        SELECT
          dl.branch_id AS user_branch_id,
          dl.region_id AS user_region_id,
          COUNT(dl.id) AS total
        FROM direct_leads AS dl
        ${baseWhereSql}
        GROUP BY dl.branch_id, dl.region_id
      `;

      const getQuery = `
        SELECT
          dl.id,
          dl.name,
          dl.email,
          dl.phone,
          dl.course,
          dl.with_ai,
          dl.mode_of_class,
          cm.name AS mode_of_class_name,
          dl.branch_id,
          b.name AS branch_name,
          dl.preferred_branch_id,
          pb.name AS preferred_branch_name,
          dl.region_id,
          r.name AS region_name,
          dl.how_do_you_know_acte,
          dl.batch_type,
          bt.name AS batch_type_name,
          dl.batch_timing,
          bs.name AS batch_timing_name,
          dl.enquiry_type,
          dl.prupose_of_doing_course,
          dl.created_date,
          dl.assigned_to,
          au.user_name AS assigned_to_name,
          dl.assigned_at,
          dl.last_activity_at,
          dl.is_converted,
          dl.counselling_comments,
          dl.counselling_by,
          cu.user_name AS counselling_by_name,
          dl.counselling_at,
          CASE
            WHEN dl.assigned_to IS NOT NULL
              AND dl.last_activity_at IS NOT NULL
              AND CONVERT_TZ(dl.last_activity_at, '+05:30', '+00:00')
                  < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 MINUTE)
            THEN 1
            ELSE 0
          END AS is_pick_expired
        FROM direct_leads AS dl
        LEFT JOIN class_mode AS cm ON cm.id = dl.mode_of_class
        LEFT JOIN branches AS b ON b.id = dl.branch_id
        LEFT JOIN branches AS pb ON pb.id = dl.preferred_branch_id
        LEFT JOIN region AS r ON r.id = dl.region_id
        LEFT JOIN batch_track AS bt ON bt.id = dl.batch_type
        LEFT JOIN batches AS bs ON bs.id = dl.batch_timing
        LEFT JOIN users AS au ON au.user_id = dl.assigned_to
        LEFT JOIN users AS cu ON cu.user_id = dl.counselling_by
        ${whereSql}
        ORDER BY dl.id DESC
        LIMIT ? OFFSET ?
      `;

      const [[countRows], [rows], branchCatalog] = await Promise.all([
        pool.query(countQuery, baseParams),
        pool.query(getQuery, [...params, limitNumber, offset]),
        getBranchCatalog(),
      ]);

      const branchCountMap = new Map();
      let total = 0;
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;

      (countRows || []).forEach((row) => {
        const cnt = Number(row.total || 0);
        if (row.user_branch_id != null) {
          const bId = Number(row.user_branch_id);
          branchCountMap.set(bId, (branchCountMap.get(bId) || 0) + cnt);
        }

        const matchesRegion =
          filterRegionId === null ||
          (row.user_region_id != null &&
            Number(row.user_region_id) === filterRegionId);
        const matchesBranch =
          filterBranchId === null ||
          (row.user_branch_id != null &&
            Number(row.user_branch_id) === filterBranchId);

        if (matchesRegion && matchesBranch) {
          total += cnt;
        }
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      if (rows.length > 0) {
        const emails = [
          ...new Set(
            rows
              .map((r) => (r.email ? String(r.email).trim() : ""))
              .filter(Boolean),
          ),
        ];
        const phones = [
          ...new Set(
            rows
              .map((r) => (r.phone ? String(r.phone).trim() : ""))
              .filter(Boolean),
          ),
        ];

        const leadEmailMap = new Map();
        const leadPhoneMap = new Map();
        const customerEmailMap = new Map();
        const customerPhoneMap = new Map();
        const leadWhereParts = [];
        const leadQueryParams = [];
        const custWhereParts = [];
        const custQueryParams = [];

        if (emails.length > 0) {
          const ph = emails.map(() => "?").join(", ");
          const lowerEmails = emails.map((e) => e.toLowerCase());
          leadWhereParts.push(`LOWER(TRIM(lm.email)) IN (${ph})`);
          leadQueryParams.push(...lowerEmails);
          custWhereParts.push(`LOWER(TRIM(email)) IN (${ph})`);
          custQueryParams.push(...lowerEmails);
        }

        if (phones.length > 0) {
          const ph = phones.map(() => "?").join(", ");
          leadWhereParts.push(`TRIM(lm.phone) IN (${ph})`);
          leadQueryParams.push(...phones);
          custWhereParts.push(`TRIM(phone) IN (${ph})`);
          custQueryParams.push(...phones);
        }

        if (leadWhereParts.length > 0) {
          const [[leadRows], [custRows]] = await Promise.all([
            pool.query(
              `SELECT
                 lm.id,
                 LOWER(TRIM(lm.email)) AS email_key,
                 TRIM(lm.phone) AS phone_key,
                 lm.assigned_to,
                 u.view_user_id AS assigned_to_view_id,
                 u.user_name AS assigned_to_name
               FROM lead_master AS lm
               LEFT JOIN users AS u ON u.user_id = lm.assigned_to
               WHERE ${leadWhereParts.join(" OR ")}
               ORDER BY lm.id DESC`,
              leadQueryParams,
            ),
            pool.query(
              `SELECT
                 id,
                 LOWER(TRIM(email)) AS email_key,
                 TRIM(phone) AS phone_key,
                 date_of_joining
               FROM customers
               WHERE ${custWhereParts.join(" OR ")}
               ORDER BY id DESC`,
              custQueryParams,
            ),
          ]);

          (leadRows || []).forEach((lr) => {
            if (lr.email_key && !leadEmailMap.has(lr.email_key)) {
              leadEmailMap.set(lr.email_key, lr);
            }
            if (lr.phone_key && !leadPhoneMap.has(lr.phone_key)) {
              leadPhoneMap.set(lr.phone_key, lr);
            }
          });

          (custRows || []).forEach((cr) => {
            if (cr.email_key && !customerEmailMap.has(cr.email_key)) {
              customerEmailMap.set(cr.email_key, cr);
            }
            if (cr.phone_key && !customerPhoneMap.has(cr.phone_key)) {
              customerPhoneMap.set(cr.phone_key, cr);
            }
          });
        }

        rows.forEach((r) => {
          const e = r.email ? String(r.email).trim().toLowerCase() : "";
          const p = r.phone ? String(r.phone).trim() : "";
          const leadMatch =
            (e && leadEmailMap.get(e)) ||
            (p && leadPhoneMap.get(p)) ||
            null;
          const customerMatch =
            (e && customerEmailMap.get(e)) ||
            (p && customerPhoneMap.get(p)) ||
            null;
          const isConvertedFromDirect = Number(r.is_converted) === 1;
          r.is_lead_alreadyExists =
            !isConvertedFromDirect && (leadMatch || customerMatch)
              ? "Yes"
              : "No";
          r.existing_assigned_to =
            !isConvertedFromDirect && leadMatch
              ? leadMatch.assigned_to || null
              : null;
          r.existing_assigned_to_view_id =
            !isConvertedFromDirect && leadMatch
              ? leadMatch.assigned_to_view_id || null
              : null;
          r.existing_assigned_to_name =
            !isConvertedFromDirect && leadMatch
              ? leadMatch.assigned_to_name || null
              : null;
          r.is_customer = customerMatch ? 1 : 0;
          r.customer_date_of_joining = customerMatch?.date_of_joining || null;
        });
      }

      return {
        branch_counts,
        data: rows,
        pagination: {
          total,
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  assignDirectLead: async ({
    user_id,
    lead_id,
    is_assigned,
    assigned_at,
    last_activity_at,
    is_converted = false,
  }) => {
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      const [rows] = await conn.query(
        `SELECT
          assigned_to,
          assigned_at,
          last_activity_at,
          is_converted,
          CASE
            WHEN assigned_to IS NOT NULL
              AND last_activity_at IS NOT NULL
              AND CONVERT_TZ(last_activity_at, '+05:30', '+00:00')
                  < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 MINUTE)
            THEN 1
            ELSE 0
          END AS is_expired
         FROM direct_leads
         WHERE id = ?
         FOR UPDATE`,
        [lead_id],
      );

      if (rows.length === 0) {
        const err = new Error("Invalid lead id");
        err.statusCode = 404;
        throw err;
      }

      const {
        assigned_to: currentAssigned,
        is_converted: currentIsConverted,
        is_expired: isExpired,
      } = rows[0];

      if (is_converted === true) {
        if (Number(currentIsConverted) === 1) {
          const err = new Error("Lead is already converted.");
          err.statusCode = 409;
          throw err;
        }

        if (currentAssigned !== user_id) {
          const err = new Error("Lead is not assigned to you.");
          err.statusCode = 403;
          throw err;
        }

        const nowIst = formatToBackendIST(new Date());
        const [result] = await conn.query(
          `UPDATE direct_leads
           SET
             is_converted = 1,
             assigned_at = COALESCE(assigned_at, ?),
             last_activity_at = NULL
           WHERE id = ?
             AND assigned_to = ?
             AND is_converted = 0`,
          [nowIst, lead_id, user_id],
        );

        if (result.affectedRows === 0) {
          throw new Error("Failed to convert lead.");
        }
      } else if (is_assigned === true) {
        if (Number(currentIsConverted) === 1) {
          const err = new Error("This lead has already been converted.");
          err.statusCode = 409;
          throw err;
        }

        if (currentAssigned && !isExpired) {
          const err = new Error("The lead has already been chosen by someone.");
          err.statusCode = 409;
          throw err;
        }

        const nowIst = formatToBackendIST(new Date());
        const [result] = await conn.query(
          `UPDATE direct_leads
           SET
             assigned_to = ?,
             assigned_at = ?,
             last_activity_at = ?
           WHERE id = ?
             AND is_converted = 0`,
          [user_id, assigned_at || nowIst, last_activity_at || nowIst, lead_id],
        );

        if (result.affectedRows === 0) {
          throw new Error("Failed to assign lead.");
        }
      } else if (is_assigned === false) {
        if (Number(currentIsConverted) === 1) {
          const err = new Error("Converted lead cannot be released.");
          err.statusCode = 409;
          throw err;
        }

        const [result] = await conn.query(
          `UPDATE direct_leads
           SET
             assigned_to = NULL,
             assigned_at = NULL,
             last_activity_at = NULL
           WHERE id = ?
             AND assigned_to = ?
             AND is_converted = 0`,
          [lead_id, user_id],
        );

        if (result.affectedRows === 0) {
          const err = new Error("Lead is not assigned to you.");
          err.statusCode = 403;
          throw err;
        }
      } else {
        const err = new Error("Invalid lead action.");
        err.statusCode = 400;
        throw err;
      }

      await conn.commit();

      return {
        success: true,
        is_converted: is_converted === true,
      };
    } catch (error) {
      await conn.rollback();
      if (error.statusCode) throw error;
      throw new Error(error.message);
    } finally {
      conn.release();
    }
  },

  updateDirectLeadActivity: async ({ user_id, lead_id, last_activity_at }) => {
    try {
      const [result] = await pool.query(
        `UPDATE direct_leads
         SET last_activity_at = ?
         WHERE id = ?
           AND assigned_to = ?`,
        [last_activity_at, lead_id, user_id],
      );

      if (result.affectedRows === 0) {
        const err = new Error("Lead is no longer assigned to you.");
        err.statusCode = 403;
        throw err;
      }

      return {
        success: true,
        message: "Lead activity updated successfully",
      };
    } catch (error) {
      if (error.statusCode) throw error;
      throw new Error(error.message);
    }
  },

  updateDirectLeadCounselling: async ({
    id,
    counselling_comments,
    user_id,
  }) => {
    try {
      const updatedAt = formatToBackendIST(new Date());
      const [result] = await pool.query(
        `UPDATE direct_leads
         SET
           counselling_comments = ?,
           counselling_by = ?,
           counselling_at = ?
         WHERE id = ?`,
        [
          counselling_comments ? String(counselling_comments).trim() : null,
          user_id || null,
          updatedAt,
          id,
        ],
      );

      if (result.affectedRows === 0) {
        const err = new Error("Direct lead not found");
        err.statusCode = 404;
        throw err;
      }

      return {
        success: true,
        counselling_comments: counselling_comments
          ? String(counselling_comments).trim()
          : null,
        counselling_by: user_id || null,
        counselling_at: updatedAt,
      };
    } catch (error) {
      if (error.statusCode) throw error;
      throw new Error(error.message);
    }
  },
};

module.exports = DirectLeadsModel;
