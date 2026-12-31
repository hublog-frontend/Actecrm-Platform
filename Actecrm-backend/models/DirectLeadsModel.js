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
          dl.created_date
        FROM direct_leads AS dl
        LEFT JOIN class_mode AS cm ON cm.id = dl.mode_of_class
        LEFT JOIN branches AS b ON b.id = dl.branch_id
        LEFT JOIN branches AS pb ON pb.id = dl.preferred_branch_id
        LEFT JOIN region AS r ON r.id = dl.region_id
        LEFT JOIN batch_track AS bt ON bt.id = dl.batch_type
        LEFT JOIN batches AS bs ON bs.id = dl.batch_timing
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

        const matchedEmails = new Set();
        const matchedPhones = new Set();
        const lookupPromises = [];

        if (emails.length > 0) {
          const ph = emails.map(() => "?").join(", ");
          lookupPromises.push(
            pool
              .query(
                `SELECT DISTINCT email FROM lead_master WHERE email IN (${ph})`,
                emails,
              )
              .then(([res]) => {
                (res || []).forEach((r) => {
                  if (r.email) {
                    matchedEmails.add(String(r.email).trim().toLowerCase());
                  }
                });
              }),
          );
        }

        if (phones.length > 0) {
          const ph = phones.map(() => "?").join(", ");
          lookupPromises.push(
            pool
              .query(
                `SELECT DISTINCT phone FROM lead_master WHERE phone IN (${ph})`,
                phones,
              )
              .then(([res]) => {
                (res || []).forEach((r) => {
                  if (r.phone) {
                    matchedPhones.add(String(r.phone).trim());
                  }
                });
              }),
          );
        }

        if (lookupPromises.length > 0) {
          await Promise.all(lookupPromises);
        }

        rows.forEach((r) => {
          const e = r.email ? String(r.email).trim().toLowerCase() : "";
          const p = r.phone ? String(r.phone).trim() : "";
          const exists =
            (e && matchedEmails.has(e)) || (p && matchedPhones.has(p));
          r.is_lead_alreadyExists = exists ? "Yes" : "No";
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
};

module.exports = DirectLeadsModel;
