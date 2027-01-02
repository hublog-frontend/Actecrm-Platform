const pool = require("../config/dbconfig");
const moment = require("moment");
const { CONSTANT_STATUS } = require("../constants/constant");

const leadBucketCountsCache = new Map();
const openLeadsCountsCache = new Map();
const leadBranchCountsCache = new Map();
const LEAD_COUNTS_CACHE_TTL_MS = 30 * 1000;

const getCachedLeadEntry = (cacheMap, key) => {
  const entry = cacheMap.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    cacheMap.delete(key);
    return null;
  }
  return entry.data;
};

const setCachedLeadEntry = (cacheMap, key, data) => {
  cacheMap.set(key, {
    data,
    expiresAt: Date.now() + LEAD_COUNTS_CACHE_TTL_MS,
  });
};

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

const LeadModel = {
  clearLeadCache: () => {
    leadBucketCountsCache.clear();
    openLeadsCountsCache.clear();
    leadBranchCountsCache.clear();
  },

  getLeadType: async () => {
    try {
      const [result] = await pool.query(
        `SELECT
           lt.id,
           lt.name,
           COALESCE(lm_counts.lead_count, 0) AS lead_count
         FROM lead_type AS lt
         LEFT JOIN (
           SELECT lead_type_id, COUNT(id) AS lead_count
           FROM lead_master
           WHERE lead_type_id IS NOT NULL
           GROUP BY lead_type_id
         ) AS lm_counts ON lm_counts.lead_type_id = lt.id
         WHERE lt.is_active = 1
         ORDER BY lead_count DESC, lt.id ASC`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getStatus: async () => {
    try {
      const [result] = await pool.query(
        `SELECT id, name FROM lead_status WHERE is_active = 1`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadAction: async () => {
    try {
      const [result] = await pool.query(
        `SELECT id, name FROM lead_action WHERE is_active = 1`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getResponseStatus: async () => {
    try {
      const [result] = await pool.query(
        `SELECT id, name FROM response_status WHERE is_active = 1`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getBranches: async (region_id) => {
    try {
      let sql;
      const [getRegion] = await pool.query(
        `SELECT id, name FROM region WHERE id = ?`,
        [region_id],
      );
      if (getRegion[0].name === "Hub") {
        sql = `SELECT id, name FROM branches WHERE region_id = ? AND is_active = 1`;
      } else {
        sql = `SELECT id, name FROM branches WHERE is_active = 1 AND region_id = ? AND name <> 'Online' ORDER BY name ASC`;
      }
      const [result] = await pool.query(sql, [region_id]);
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getBatchTrack: async () => {
    try {
      const [result] = await pool.query(
        `SELECT id, name FROM batch_track WHERE is_active = 1`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  insertLead: async (
    user_id,
    name,
    phone_code,
    phone,
    whatsapp_phone_code,
    whatsapp,
    email,
    country,
    state,
    district,
    primary_course_id,
    primary_fees,
    price_category,
    secondary_course_id,
    secondary_fees,
    lead_type_id,
    lead_status_id,
    next_follow_up_date,
    expected_join_date,
    branch_id,
    batch_track_id,
    comments,
    created_date,
    region_id,
    is_manager,
    is_reentry,
    lead_action_id,
    domain_origin,
    communication_status,
    contact_mode,
    interest_rate,
    assigned_manager_id,
    branch_manager_id,
    lead_sub_source,
    referral_name,
    preferred_mode,
    preferred_batch,
    counsel,
    next_follow_up_time,
    lead_score,
    today_followup_date,
    response_status,
    consigned_id,
    assigned_to,
    assigned_branch_id,
    is_shared = false,
    preferred_branch_id = null,
    counsel_type = null,
    direct_lead_id = null,
  ) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      if (is_reentry === false) {
        if (is_manager === true) {
          const [isLeadExists] = await connection.query(
            `SELECT id FROM lead_master WHERE (phone = ? AND primary_course_id = ?) OR (email = ? AND primary_course_id = ?)`,
            [phone, primary_course_id, email, primary_course_id],
          );
          if (isLeadExists.length > 0)
            throw new Error(
              "The customer has already been registered with this email and mobile number.",
            );
        } else {
          const [isLeadExists] = await connection.query(
            `SELECT id FROM lead_master WHERE phone = ? OR email = ?`,
            [phone, email],
          );
          if (isLeadExists.length > 0)
            throw new Error("The phone or email is already exists");
        }
      }

      let affectedRows = 0;

      // let leadStatusId = lead_status_id;
      // let leadStatusName;
      // let leadTemperatureDate;

      // if (!lead_status_id) {
      //   const getLeadStatus = await getLeadTemperature(created_date);
      //   leadStatusId = getLeadStatus.id;
      //   leadStatusName = getLeadStatus.name;
      // } else {
      //   const [getLeadStatus] = await pool.query(
      //     `SELECT id, name FROM lead_status WHERE id = ?`,
      //     [lead_status_id],
      //   );
      //   leadStatusName = getLeadStatus[0].name;
      // }

      // if (communication_status) {
      //   leadTemperatureDate = getNextFollowUpDate(leadStatusName, created_date);
      // }

      const insertQuery = `INSERT INTO lead_master(
                            user_id,
                            assigned_to,
                            name,
                            phone_code,
                            phone,
                            whatsapp_phone_code,
                            whatsapp,
                            email,
                            country,
                            state,
                            district,
                            primary_course_id,
                            primary_fees,
                            price_category,
                            secondary_course_id,
                            secondary_fees,
                            lead_type_id,
                            lead_status_id,
                            next_follow_up_date,
                            expected_join_date,
                            branch_id,
                            batch_track_id,
                            comments,
                            created_date,
                            region_id,
                            domain_origin,
                            assigned_manager,
                            branch_manager_id,
                            lead_sub_source,
                            referral_name,
                            preferred_mode,
                            preferred_batch,
                            counsel,
                            lead_score,
                            consigned_id,
                            is_reassigned,
                            re_assigned_date,
                            assigned_branch_id,
                            assigned_count,
                            preferred_branch_id,
                            counsel_type,
                            direct_lead_id
                        )
                        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`;
      const isSharedLead = Boolean(is_shared) || consigned_id != null;

      const values = [
        user_id,
        assigned_to,
        name,
        phone_code,
        phone,
        whatsapp_phone_code,
        whatsapp,
        email,
        country,
        state,
        district,
        primary_course_id,
        primary_fees,
        price_category,
        secondary_course_id,
        secondary_fees,
        lead_type_id,
        lead_status_id,
        next_follow_up_date,
        expected_join_date,
        branch_id,
        batch_track_id,
        comments,
        created_date,
        region_id,
        domain_origin,
        assigned_manager_id,
        branch_manager_id,
        lead_sub_source,
        referral_name,
        preferred_mode,
        preferred_batch,
        counsel,
        lead_score,
        null,
        isSharedLead ? 1 : 0,
        isSharedLead ? created_date : null,
        assigned_branch_id,
        isSharedLead ? 1 : 0,
        preferred_branch_id || null,
        counsel_type || null,
        direct_lead_id || null,
      ];

      // Insert into lead master table
      const [result] = await connection.query(insertQuery, values);

      affectedRows += result.affectedRows;

      if (result.affectedRows <= 0)
        throw new Error("Error while inserting lead");

      const trackQuery = `INSERT INTO lead_track(lead_id, lead_status, status_date, updated_by) VALUES(?,?,?,?)`;

      await connection.query(trackQuery, [
        result.insertId,
        "Lead Created",
        created_date,
        user_id,
      ]);

      if (isSharedLead) {
        const targetTrackUserId = assigned_to || assigned_manager_id;
        if (targetTrackUserId) {
          const [assignedUser] = await connection.query(
            `SELECT user_id, user_name FROM users WHERE user_id = ?`,
            [targetTrackUserId],
          );
          if (assignedUser.length > 0) {
            await connection.query(trackQuery, [
              result.insertId,
              assigned_to
                ? `Assigned to ${assignedUser[0].user_name} - ${assignedUser[0].user_id}`
                : `Shared as Open lead (${assignedUser[0].user_name} - ${assignedUser[0].user_id})`,
              created_date,
              user_id,
            ]);
          }
        } else {
          await connection.query(trackQuery, [
            result.insertId,
            "Shared as Open lead",
            created_date,
            user_id,
          ]);
        }
      }

      if (communication_status) {
        // Insert lead follow up history (is_updated = 1) even when no next_follow_up_date (e.g., Data Incorrect / Not Interested)
        const [history] = await connection.query(
          `INSERT INTO lead_follow_up_history(
          lead_id,
          lead_action_id,
          lead_status_id,
          comments,
          updated_by,
          updated_date,
          is_updated,
          communication_status,
          contact_mode,
          interest_rate,
          response_status,
          lead_score
      )
      VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            result.insertId,
            lead_action_id,
            lead_status_id || null,
            comments,
            user_id,
            created_date,
            1,
            communication_status,
            contact_mode,
            interest_rate,
            response_status,
            lead_score !== null && lead_score !== undefined ? lead_score : null,
          ],
        );

        affectedRows += history.affectedRows;

        await connection.query(trackQuery, [
          result.insertId,
          `Initial follow up completed`,
          created_date,
          user_id,
        ]);

        if (next_follow_up_date) {
          const [next_follow_up] = await connection.query(
            `INSERT INTO lead_follow_up_history(
            lead_id,
            next_follow_up_date,
            next_followup_time,
            today_followup_date
        )
        VALUES(?, ?, ?, ?)`,
            [
              result.insertId,
              next_follow_up_date,
              next_follow_up_time,
              today_followup_date,
            ],
          );

          affectedRows += next_follow_up.affectedRows;

          await connection.query(trackQuery, [
            result.insertId,
            `Next follow up scheduled on ${next_follow_up_date}`,
            created_date,
            user_id,
          ]);
        }
      }

      await connection.commit();
      return result.insertId;
    } catch (error) {
      await connection.rollback();
      throw new Error(error.message);
    } finally {
      connection.release();
    }
  },

  getLeads: async (
    name,
    email,
    phone,
    start_date,
    end_date,
    lead_status_id,
    user_ids,
    page,
    limit,
    course,
    lead_type,
  ) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT
                        l.id,
                        l.user_id,
                        u.user_name,
                        l.assigned_to AS lead_assigned_to_id,
                        au.user_name AS lead_assigned_to_name,
                        l.name,
                        l.phone_code,
                        l.phone,
                        l.whatsapp_phone_code,
                        l.whatsapp,
                        l.email,
                        l.country,
                        l.state,
                        l.domain_origin,
                        l.district AS area_id,
                        a.name AS district,
                        l.primary_course_id,
                        pt.name AS primary_course,
                        l.primary_fees,
                        l.price_category,
                        l.secondary_course_id,
                        st.name AS secondary_course,
                        l.secondary_fees,
                        l.lead_type_id,
                        lt.name AS lead_type,
                        l.lead_status_id,
                        ls.name AS lead_status,
                        l.next_follow_up_date,
                        l.expected_join_date,
                        l.branch_id,
                        b.name AS branch_name,
                        l.batch_track_id,
                        bt.name AS batch_track,
                        l.comments,
                        l.created_date,
                        CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END AS is_customer_reg,
                        c.id AS customer_id,
                        r.name AS region_name,
                        r.id AS region_id,
                        lh.id AS lead_history_id,
                        lh.lead_action_id,
                        la.name AS lead_action_name,
                        l.re_assigned_date,
                        l.is_reassigned,
                        l.lead_score
                    FROM
                        lead_master AS l
                    LEFT JOIN users AS u ON u.user_id = l.user_id
                    LEFT JOIN users AS au ON au.user_id = l.assigned_to
                    LEFT JOIN technologies AS pt ON pt.id = l.primary_course_id
                    LEFT JOIN technologies AS st ON st.id = l.secondary_course_id
                    LEFT JOIN lead_type AS lt ON lt.id = l.lead_type_id
                    LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
                    LEFT JOIN region AS r ON r.id = l.region_id
                    LEFT JOIN branches AS b ON b.id = l.branch_id
                    LEFT JOIN batch_track AS bt ON bt.id = l.batch_track_id
                    LEFT JOIN customers AS c ON c.lead_id = l.id
                    LEFT JOIN areas AS a ON a.id = l.district
                    LEFT JOIN (
                    	SELECT MAX(id) AS lead_history_id, lead_id FROM lead_follow_up_history
                        GROUP BY lead_id
                    ) AS latest ON latest.lead_id = l.id
                    LEFT JOIN lead_follow_up_history AS lh ON
                    	latest.lead_history_id = lh.id
                    LEFT JOIN lead_action AS la ON
                    	la.id = lh.lead_action_id
                    WHERE 1 = 1`;

      const countQueryParams = [];
      let countQuery = `SELECT COUNT(*) as total FROM lead_master AS l INNER JOIN technologies AS pt ON pt.id = l.primary_course_id WHERE 1 = 1`;

      const statusParams = [];
      let statusQuery = `SELECT ls.id, ls.name AS status_name, COUNT(l.id) AS total_count
                        FROM lead_master AS l
                        INNER JOIN technologies AS t ON
                          l.primary_course_id = t.id
                        INNER JOIN lead_status AS ls ON
                          ls.id = l.lead_status_id
                        WHERE 1 = 1`;

      // Handle user_ids parameter for both queries
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND l.assigned_to IN (${placeholders})`;
          countQuery += ` AND l.assigned_to IN (${placeholders})`;
          statusQuery += ` AND l.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
          countQueryParams.push(...user_ids);
          statusParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` AND l.assigned_to = ?`;
          countQuery += ` AND l.assigned_to = ?`;
          statusQuery += ` AND l.assigned_to = ?`;
          queryParams.push(user_ids);
          countQueryParams.push(user_ids);
          statusParams.push(user_ids);
        }
      }

      if (name) {
        getQuery += ` AND l.name LIKE '%${name}%'`;
        countQuery += ` AND l.name LIKE '%${name}%'`;
      }

      if (email) {
        getQuery += ` AND l.email LIKE '%${email}%'`;
        countQuery += ` AND l.email LIKE '%${email}%'`;
      }

      if (phone) {
        getQuery += ` AND l.phone LIKE '%${phone}%'`;
        countQuery += ` AND l.phone LIKE '%${phone}%'`;
      }

      if (course) {
        getQuery += ` AND pt.name LIKE '%${course}%'`;
        countQuery += ` AND pt.name LIKE '%${course}%'`;
      }

      if (lead_type) {
        getQuery += ` AND l.lead_type_id = ?`;
        countQuery += ` AND l.lead_type_id = ?`;
        queryParams.push(lead_type);
        countQueryParams.push(lead_type);
      }

      if (lead_status_id) {
        getQuery += ` AND l.lead_status_id = ?`;
        countQuery += ` AND l.lead_status_id = ?`;
        queryParams.push(lead_status_id);
        countQueryParams.push(lead_status_id);
      }

      if (start_date && end_date) {
        getQuery += ` AND CAST(l.created_date AS DATE) BETWEEN ? AND ?`;
        countQuery += ` AND CAST(l.created_date AS DATE) BETWEEN ? AND ?`;
        statusQuery += ` AND CAST(l.created_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(start_date, end_date);
        countQueryParams.push(start_date, end_date);
        statusParams.push(start_date, end_date);
      }

      statusQuery += ` GROUP BY ls.name, ls.id`;

      // Apply pagination to main query
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      getQuery += ` ORDER BY l.created_date DESC LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      const [[countResult], [result], [statusResult]] = await Promise.all([
        pool.query(countQuery, countQueryParams),
        pool.query(getQuery, queryParams),
        pool.query(statusQuery, statusParams),
      ]);

      const [getLeadStatus] = await pool.query(
        `SELECT id, name FROM lead_status`,
      );
      const status = [];
      let totalStatusCount = 0;

      for (const leadStatus of getLeadStatus) {
        const statusData = statusResult.find((s) => s.id === leadStatus.id);
        status.push({
          name: leadStatus.name,
          total_count: statusData ? statusData.total_count : 0,
        });
        totalStatusCount += statusData ? statusData.total_count : 0;
      }

      status.push({
        name: "total",
        total_count: totalStatusCount,
      });

      const total = countResult[0]?.total || 0;

      return {
        data: result,
        status: status,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadFollowUps: async (
    user_ids,
    from_date,
    to_date,
    name,
    email,
    phone,
    page,
    limit,
    course,
    lead_action_id,
  ) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT
                    l.id,
                    lf.id AS lead_history_id,
                    l.user_id,
                    u.user_name,
                    l.assigned_to AS lead_assigned_to_id,
                    au.user_name AS lead_assigned_to_name,
                    l.name AS candidate_name,
                    l.phone_code,
                    l.phone,
                    l.whatsapp_phone_code,
                    l.whatsapp,
                    l.email,
                    l.country,
                    l.state,
                    l.district AS area_id,
                    a.name AS district,
                    l.primary_course_id,
                    pt.name AS primary_course,
                    l.primary_fees,
                    l.price_category,
                    l.secondary_course_id,
                    st.name AS secondary_course,
                    l.secondary_fees,
                    l.lead_type_id,
                    lt.name AS lead_type,
                    l.lead_status_id,
                    ls.name lead_status,
                    l.next_follow_up_date,
                    l.expected_join_date,
                    l.branch_id,
                    b.name AS branche_name,
                    l.batch_track_id,
                    bt.name AS batch_track,
                    l.comments,
                    l.created_date,
                    r.name AS region_name,
                    r.id AS region_id,
                    c.id AS customer_id,
                    la.name AS action_name,
                    la.id AS action_id,
                    l.domain_origin
                FROM
                    lead_master AS l
                INNER JOIN (
                    SELECT MAX(id) AS id, lead_id FROM lead_follow_up_history
                    WHERE is_updated = 0
                    GROUP BY lead_id
                ) AS lf_max ON lf_max.lead_id = l.id
                INNER JOIN lead_follow_up_history AS lf ON
                  lf.id = lf_max.id
                LEFT JOIN lead_action AS la ON
                  la.id = lf.lead_action_id
                LEFT JOIN users AS u ON
                    u.user_id = l.user_id
                LEFT JOIN users AS au ON
                    au.user_id = l.assigned_to
                LEFT JOIN technologies AS pt ON
                    pt.id = l.primary_course_id
                LEFT JOIN technologies AS st ON
                    st.id = l.secondary_course_id
                LEFT JOIN lead_type AS lt ON
                    lt.id = l.lead_type_id
                LEFT JOIN lead_status AS ls ON
                    ls.id = l.lead_status_id
                LEFT JOIN region AS r ON
                  r.id = l.region_id
                LEFT JOIN branches AS b ON
                    b.id = l.branch_id
                LEFT JOIN batch_track AS bt ON
                    bt.id = l.batch_track_id
                LEFT JOIN areas AS a ON
                    a.id = l.district
                LEFT JOIN customers AS c ON
                    c.lead_id = l.id
                WHERE
                    c.id IS NULL `;

      const countQueryParams = [];
      let countQuery = `SELECT
                    COUNT(l.id) AS total
                FROM
                    lead_master AS l
                INNER JOIN (
                    SELECT MAX(id) AS id, lead_id FROM lead_follow_up_history
                    WHERE is_updated = 0
                    GROUP BY lead_id
                ) AS lf_max ON lf_max.lead_id = l.id
                INNER JOIN lead_follow_up_history AS lf ON
                  lf.id = lf_max.id
                LEFT JOIN lead_action AS la ON
                  la.id = lf.lead_action_id
                LEFT JOIN technologies AS pt ON
                    pt.id = l.primary_course_id
                LEFT JOIN customers AS c ON
                    c.lead_id = l.id
                WHERE c.id IS NULL`;

      const statusCountQueryParams = [];
      const commonFilters = {
        clauses: [], // WHERE clause snippets
        params: [], // bound values in order
      };

      // if (from_date && to_date) {
      //   getQuery += ` AND DATE(lf.next_follow_up_date) BETWEEN ? AND ?`;
      //   countQuery += ` AND DATE(lf.next_follow_up_date) BETWEEN ? AND ?`;
      //   queryParams.push(from_date, to_date);
      //   countQueryParams.push(from_date, to_date);
      //   commonFilters.clauses.push(
      //     `DATE(lf.next_follow_up_date) BETWEEN ? AND ?`,
      //   );
      //   commonFilters.params.push(from_date, to_date);
      // }

      if (from_date && to_date) {
        getQuery += `
                    AND (
                      DATE(lf.next_follow_up_date) BETWEEN ? AND ?
                      OR DATE(lf.today_followup_date) BETWEEN ? AND ?
                    )`;

        countQuery += `
                    AND (
                      DATE(lf.next_follow_up_date) BETWEEN ? AND ?
                      OR DATE(lf.today_followup_date) BETWEEN ? AND ?
                    )`;

        queryParams.push(from_date, to_date, from_date, to_date);
        countQueryParams.push(from_date, to_date, from_date, to_date);

        commonFilters.clauses.push(
          `(DATE(lf.next_follow_up_date) BETWEEN ? AND ? 
      OR DATE(lf.today_followup_date) BETWEEN ? AND ?)`,
        );

        commonFilters.params.push(from_date, to_date, from_date, to_date);
      }

      if (name) {
        getQuery += ` AND l.name LIKE ?`;
        countQuery += ` AND l.name LIKE ?`;
        queryParams.push(`%${name}%`);
        countQueryParams.push(`%${name}%`);
        commonFilters.clauses.push(`l.name LIKE ?`);
        commonFilters.params.push(`%${name}%`);
      }

      if (course) {
        getQuery += ` AND pt.name LIKE ?`;
        countQuery += ` AND pt.name LIKE ?`;
        queryParams.push(`%${course}%`);
        countQueryParams.push(`%${course}%`);
        commonFilters.clauses.push(`pt.name LIKE ?`);
        commonFilters.params.push(`%${course}%`);
      }

      if (email) {
        getQuery += ` AND l.email LIKE ?`;
        countQuery += ` AND l.email LIKE ?`;
        queryParams.push(`%${email}%`);
        countQueryParams.push(`%${email}%`);
        commonFilters.clauses.push(`l.email LIKE ?`);
        commonFilters.params.push(`%${email}%`);
      }

      if (phone) {
        getQuery += ` AND l.phone LIKE ?`;
        countQuery += ` AND l.phone LIKE ?`;
        queryParams.push(`%${phone}%`);
        countQueryParams.push(`%${phone}%`);
        commonFilters.clauses.push(`l.phone LIKE ?`);
        commonFilters.params.push(`%${phone}%`);
      }

      // Handle user_ids parameter for both queries
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND l.assigned_to IN (${placeholders})`;
          countQuery += ` AND l.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
          countQueryParams.push(...user_ids);
          commonFilters.clauses.push(`l.assigned_to IN (${placeholders})`);
          commonFilters.params.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` AND l.assigned_to = ?`;
          countQuery += ` AND l.assigned_to = ?`;
          queryParams.push(user_ids);
          countQueryParams.push(user_ids);
          commonFilters.clauses.push(`l.assigned_to = ?`);
          commonFilters.params.push(user_ids);
        }
      }

      if (lead_action_id) {
        getQuery += ` AND lf.lead_action_id = ?`;
        countQuery += ` AND lf.lead_action_id = ?`;
        queryParams.push(lead_action_id);
        countQueryParams.push(lead_action_id);
      }

      const commonWhere =
        commonFilters.clauses.length > 0
          ? `AND ${commonFilters.clauses.join(" AND ")}`
          : "";

      let statusCountQuery = `
        SELECT
            o.status_name,
            o.overall,
            IFNULL(p.pending, 0) AS pending,
            (o.overall - IFNULL(p.pending, 0)) AS completed,
            CONCAT(
                o.overall - IFNULL(p.pending, 0), '/', o.overall
            ) AS count
        FROM (
            SELECT
                la.id AS action_id,
                IFNULL(la.name, 'No Status') AS status_name,
                COUNT(lf.id) AS overall
            FROM lead_follow_up_history lf
            INNER JOIN lead_master l ON l.id = lf.lead_id
            LEFT JOIN lead_action la ON la.id = lf.lead_action_id
            LEFT JOIN technologies pt ON pt.id = l.primary_course_id
            WHERE 1=1
            ${commonWhere}
            GROUP BY la.id, la.name
        ) o
        LEFT JOIN (
            SELECT
                la.id AS action_id,
                COUNT(l.id) AS pending
            FROM lead_master l
            INNER JOIN
            (
                SELECT
                    MAX(id) AS id,
                    lead_id
                FROM lead_follow_up_history
                WHERE is_updated = 0
                GROUP BY lead_id
            ) lf_max
                ON lf_max.lead_id = l.id
            INNER JOIN lead_follow_up_history lf
                ON lf.id = lf_max.id
            LEFT JOIN lead_action la
                ON la.id = lf.lead_action_id
            LEFT JOIN technologies pt ON pt.id = l.primary_course_id
            LEFT JOIN customers c
                ON c.lead_id = l.id
            WHERE c.id IS NULL
            ${commonWhere}
            GROUP BY la.id
        ) p ON o.action_id = p.action_id
        ORDER BY o.status_name
      `;

      statusCountQueryParams.push(...commonFilters.params);
      statusCountQueryParams.push(...commonFilters.params);

      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      getQuery += ` ORDER BY l.next_follow_up_date ASC`;

      getQuery += ` LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      const [[countResult], [statusCountResult], [follow_ups], [allStatuses]] =
        await Promise.all([
          pool.query(countQuery, countQueryParams),
          pool.query(statusCountQuery, statusCountQueryParams),
          pool.query(getQuery, queryParams),
          pool.query(`SELECT name FROM lead_action WHERE is_active = 1`),
        ]);

      const total = countResult[0]?.total || 0;

      const statusCounts = {};
      allStatuses.forEach((s) => {
        statusCounts[s.name] = "0/0";
      });

      let overallCompleted = 0;
      let overallTotal = 0;

      statusCountResult.forEach((item) => {
        if (item.status_name) {
          statusCounts[item.status_name] = item.count
            ? item.count.toString()
            : "0/0";
        }

        overallCompleted += Number(item.completed || 0);
        overallTotal += Number(item.overall || 0);
      });

      statusCounts["Overall"] = `${overallCompleted}/${overallTotal}`;

      const leadIds = [...new Set(follow_ups.map((item) => item.id))];

      let history = new Map();

      if (leadIds.length > 0) {
        const [historyResult] = await pool.query(
          `SELECT lh.id, lh.lead_id, lh.comments, lh.updated_by, u.user_name, lh.updated_date, lh.lead_action_id, la.name AS lead_action_name, lh.lead_status_id, ls.name AS lead_status_name, lh.communication_status, cm.name AS communication_status_name, lh.contact_mode, cm1.name AS contact_mode_name, lh.interest_rate, lh.lead_score
           FROM lead_follow_up_history AS lh
           LEFT JOIN users AS u ON lh.updated_by = u.user_id
           LEFT JOIN lead_action AS la ON lh.lead_action_id = la.id
           LEFT JOIN lead_status AS ls ON lh.lead_status_id = ls.id
           LEFT JOIN communication_master AS cm ON
              lh.communication_status = cm.id
           LEFT JOIN contact_mode AS cm1 ON
              lh.contact_mode = cm1.id
           WHERE lh.is_updated = 1 AND lh.lead_id IN (?)
           ORDER BY lh.id ASC`,
          [leadIds],
        );
        historyResult.forEach((h) =>
          history.set(h.lead_id, [...(history.get(h.lead_id) || []), h]),
        );
      }

      const formattedResult = follow_ups.map((item) => {
        return {
          ...item,
          histories: history.get(item.id) || [],
        };
      });

      return {
        data: formattedResult,
        statusCounts: statusCounts,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadFollowUpsV1: async (
    user_ids,
    from_date,
    to_date,
    name,
    email,
    phone,
    page,
    limit,
    course,
    lead_action_id,
  ) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT
                    l.id,
                    lf.id AS lead_history_id,
                    l.user_id,
                    u.user_name,
                    l.assigned_to AS lead_assigned_to_id,
                    au.user_name AS lead_assigned_to_name,
                    l.name AS candidate_name,
                    l.phone_code,
                    l.phone,
                    l.whatsapp_phone_code,
                    l.whatsapp,
                    l.email,
                    l.country,
                    l.state,
                    l.district AS area_id,
                    a.name AS district,
                    l.primary_course_id,
                    pt.name AS primary_course,
                    l.primary_fees,
                    l.price_category,
                    l.secondary_course_id,
                    st.name AS secondary_course,
                    l.secondary_fees,
                    l.lead_type_id,
                    lt.name AS lead_type,
                    l.lead_status_id,
                    ls.name lead_status,
                    l.next_follow_up_date,
                    l.expected_join_date,
                    l.branch_id,
                    b.name AS branche_name,
                    l.batch_track_id,
                    bt.name AS batch_track,
                    l.comments,
                    l.created_date,
                    r.name AS region_name,
                    r.id AS region_id,
                    c.id AS customer_id,
                    la.name AS action_name,
                    la.id AS action_id,
                    l.domain_origin
                FROM
                    lead_master AS l
                INNER JOIN (
                    SELECT MAX(id) AS id, lead_id FROM lead_follow_up_history 
                    WHERE is_updated = 0
                    GROUP BY lead_id
                ) AS lf_max ON lf_max.lead_id = l.id
                INNER JOIN lead_follow_up_history AS lf ON
                  lf.id = lf_max.id
                LEFT JOIN lead_action AS la ON
                  la.id = lf.lead_action_id
                LEFT JOIN users AS u ON
                    u.user_id = l.user_id
                LEFT JOIN users AS au ON
                    au.user_id = l.assigned_to
                LEFT JOIN technologies AS pt ON
                    pt.id = l.primary_course_id
                LEFT JOIN technologies AS st ON
                    st.id = l.secondary_course_id
                LEFT JOIN lead_type AS lt ON
                    lt.id = l.lead_type_id
                LEFT JOIN lead_status AS ls ON
                    ls.id = l.lead_status_id
                LEFT JOIN region AS r ON
                  r.id = l.region_id
                LEFT JOIN branches AS b ON
                    b.id = l.branch_id
                LEFT JOIN batch_track AS bt ON
                    bt.id = l.batch_track_id
                LEFT JOIN areas AS a ON
                    a.id = l.district
                LEFT JOIN customers AS c ON
                    c.lead_id = l.id
                WHERE
                    c.id IS NULL `;

      const countQueryParams = [];
      let countQuery = `SELECT
                    COUNT(l.id) AS total
                FROM
                    lead_master AS l
                INNER JOIN (
                    SELECT MAX(id) AS id, lead_id FROM lead_follow_up_history 
                    WHERE is_updated = 0
                    GROUP BY lead_id
                ) AS lf_max ON lf_max.lead_id = l.id
                INNER JOIN lead_follow_up_history AS lf ON
                  lf.id = lf_max.id
                LEFT JOIN technologies AS pt ON
                    pt.id = l.primary_course_id
                LEFT JOIN customers AS c ON
                    c.lead_id = l.id
                WHERE c.id IS NULL`;

      // ─── OPTIMIZED statusCountQuery ───────────────────────────────────────────
      const statusCountQueryParams = [];

      // Build shared filter fragments (same conditions applied to both subqueries)
      const commonFilters = {
        clauses: [], // WHERE clause snippets
        params: [], // bound values in order
      };

      // ── date range ──────────────────────────────────────────────────────────
      if (from_date && to_date) {
        commonFilters.clauses.push(
          `DATE(lf.next_follow_up_date) BETWEEN ? AND ?`,
        );
        commonFilters.params.push(from_date, to_date);
      }

      // ── name ────────────────────────────────────────────────────────────────
      if (name) {
        commonFilters.clauses.push(`l.name LIKE ?`);
        commonFilters.params.push(`%${name}%`);
      }

      // ── course ──────────────────────────────────────────────────────────────
      if (course) {
        commonFilters.clauses.push(`pt.name LIKE ?`);
        commonFilters.params.push(`%${course}%`);
      }

      // ── email ───────────────────────────────────────────────────────────────
      if (email) {
        commonFilters.clauses.push(`l.email LIKE ?`);
        commonFilters.params.push(`%${email}%`);
      }

      // ── phone ───────────────────────────────────────────────────────────────
      if (phone) {
        commonFilters.clauses.push(`l.phone LIKE ?`);
        commonFilters.params.push(`%${phone}%`);
      }

      // ── assigned user(s) ────────────────────────────────────────────────────
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          commonFilters.clauses.push(`l.assigned_to IN (${placeholders})`);
          commonFilters.params.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          commonFilters.clauses.push(`l.assigned_to = ?`);
          commonFilters.params.push(user_ids);
        }
      }

      const commonWhere =
        commonFilters.clauses.length > 0
          ? `AND ${commonFilters.clauses.join(" AND ")}`
          : "";

      let statusCountQuery = `
        SELECT
            o.status_name,
            o.overall,
            IFNULL(p.pending, 0) AS pending,
            (o.overall - IFNULL(p.pending, 0)) AS completed,
            CONCAT(
                o.overall - IFNULL(p.pending, 0), '/', o.overall
            ) AS count
        FROM (
            SELECT
                la.id AS action_id,
                IFNULL(la.name, 'No Status') AS status_name,
                COUNT(lf.id) AS overall
            FROM lead_follow_up_history lf
            INNER JOIN lead_master l ON l.id = lf.lead_id
            INNER JOIN lead_action la ON la.id = lf.lead_action_id
            LEFT JOIN technologies pt ON pt.id = l.primary_course_id
            WHERE 1=1
            ${commonWhere}
            GROUP BY la.id, la.name
        ) o
        LEFT JOIN (
            SELECT
                la.id AS action_id,
                COUNT(l.id) AS pending
            FROM lead_master l
            INNER JOIN
            (
                SELECT
                    MAX(id) AS id,
                    lead_id
                FROM lead_follow_up_history
                WHERE is_updated = 0
                GROUP BY lead_id
            ) lf_max
                ON lf_max.lead_id = l.id
            INNER JOIN lead_follow_up_history lf
                ON lf.id = lf_max.id
            INNER JOIN lead_action la
                ON la.id = lf.lead_action_id
            LEFT JOIN customers c
                ON c.lead_id = l.id
            WHERE c.id IS NULL
            ${commonWhere}
            GROUP BY la.id
        ) p ON o.action_id = p.action_id
        ORDER BY o.status_name
      `;

      // ── Bind params for statusCountQuery ─────────────────────────────────────
      // outer (o) subquery
      statusCountQueryParams.push(...commonFilters.params);

      // pending (p) subquery
      statusCountQueryParams.push(...commonFilters.params);
      // ─────────────────────────────────────────────────────────────────────────

      if (from_date && to_date) {
        getQuery += ` AND DATE(lf.next_follow_up_date) BETWEEN ? AND ?`;
        countQuery += ` AND DATE(lf.next_follow_up_date) BETWEEN ? AND ?`;
        queryParams.push(from_date, to_date);
        countQueryParams.push(from_date, to_date);
      }

      if (name) {
        getQuery += ` AND l.name LIKE ?`;
        countQuery += ` AND l.name LIKE ?`;
        queryParams.push(`%${name}%`);
        countQueryParams.push(`%${name}%`);
      }

      if (course) {
        getQuery += ` AND pt.name LIKE ?`;
        countQuery += ` AND pt.name LIKE ?`;
        queryParams.push(`%${course}%`);
        countQueryParams.push(`%${course}%`);
      }

      if (email) {
        getQuery += ` AND l.email LIKE ?`;
        countQuery += ` AND l.email LIKE ?`;
        queryParams.push(`%${email}%`);
        countQueryParams.push(`%${email}%`);
      }

      if (phone) {
        getQuery += ` AND l.phone LIKE ?`;
        countQuery += ` AND l.phone LIKE ?`;
        queryParams.push(`%${phone}%`);
        countQueryParams.push(`%${phone}%`);
      }

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND l.assigned_to IN (${placeholders})`;
          countQuery += ` AND l.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
          countQueryParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` AND l.assigned_to = ?`;
          countQuery += ` AND l.assigned_to = ?`;
          queryParams.push(user_ids);
          countQueryParams.push(user_ids);
        }
      }

      if (lead_action_id) {
        getQuery += ` AND lf.lead_action_id = ?`;
        countQuery += ` AND lf.lead_action_id = ?`;
        queryParams.push(lead_action_id);
        countQueryParams.push(lead_action_id);
      }

      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      getQuery += ` ORDER BY l.next_follow_up_date ASC, lf.interest_rate DESC LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      const [[countResult], [statusCountResult], [follow_ups], [allStatuses]] =
        await Promise.all([
          pool.query(countQuery, countQueryParams),
          pool.query(statusCountQuery, statusCountQueryParams),
          pool.query(getQuery, queryParams),
          pool.query(`SELECT name FROM lead_action WHERE is_active = 1`),
        ]);

      const total = countResult[0]?.total || 0;

      const statusCounts = {};
      allStatuses.forEach((s) => {
        statusCounts[s.name] = "0/0";
      });

      let overallCompleted = 0;
      let overallTotal = 0;

      statusCountResult.forEach((item) => {
        if (item.status_name) {
          statusCounts[item.status_name] = item.count
            ? item.count.toString()
            : "0/0";
        }
        overallCompleted += Number(item.completed || 0);
        overallTotal += Number(item.overall || 0);
      });

      statusCounts["Overall"] = `${overallCompleted}/${overallTotal}`;

      const leadIds = [...new Set(follow_ups.map((item) => item.id))];
      let history = new Map();

      if (leadIds.length > 0) {
        const [historyResult] = await pool.query(
          `SELECT lh.id, lh.lead_id, lh.comments, lh.updated_by, u.user_name, lh.updated_date, lh.lead_action_id, la.name AS lead_action_name 
           FROM lead_follow_up_history AS lh 
           LEFT JOIN users AS u ON lh.updated_by = u.user_id 
           LEFT JOIN lead_action AS la ON lh.lead_action_id = la.id 
           WHERE lh.is_updated = 1 AND lh.lead_id IN (?) 
           ORDER BY lh.id ASC`,
          [leadIds],
        );
        historyResult.forEach((h) =>
          history.set(h.lead_id, [...(history.get(h.lead_id) || []), h]),
        );
      }

      const formattedResult = follow_ups.map((item) => ({
        ...item,
        histories: history.get(item.id) || [],
      }));

      return {
        data: formattedResult,
        statusCounts,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadFollowUpsHistory: async (lead_id) => {
    try {
      const [historyResult] = await pool.query(
        `SELECT lh.id, lh.lead_id, lh.comments, lh.updated_by, u.user_name, lh.updated_date, lh.lead_action_id, la.name AS lead_action_name 
           FROM lead_follow_up_history AS lh 
           LEFT JOIN users AS u ON lh.updated_by = u.user_id 
           LEFT JOIN lead_action AS la ON lh.lead_action_id = la.id 
           WHERE lh.is_updated = 1 AND lh.lead_id = ?
           ORDER BY lh.id ASC`,
        [lead_id],
      );

      return historyResult;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateFollowUp: async (
    lead_history_id,
    comments,
    lead_action_id,
    lead_id,
    updated_by,
    updated_date,
    interest_rate,
    today_followup_date,
    communication_status,
    contact_mode,
    next_follow_up_date,
    next_follow_up_time,
    response_status,
    counsel = null,
    counsel_type = null,
    lead_temperature_id = null,
    lead_score = null,
  ) => {
    try {
      let affectedRows = 0;

      const updateQuery = `UPDATE lead_follow_up_history SET comments = ?, updated_by = ?, updated_date = ?, is_updated = 1, interest_rate = ?, communication_status = ?, contact_mode = ?, lead_action_id = ?, lead_status_id = ?, lead_score = ?, response_status = ? WHERE id = ?`;
      const values = [
        comments,
        updated_by,
        updated_date,
        interest_rate,
        communication_status,
        contact_mode,
        lead_action_id,
        lead_temperature_id || null,
        lead_score !== null && lead_score !== undefined ? lead_score : null,
        response_status,
        lead_history_id,
      ];
      const [update_lead] = await pool.query(updateQuery, values);

      affectedRows += update_lead.affectedRows;

      if (counsel) {
        const [update_counsel] = await pool.query(
          `UPDATE lead_master SET counsel = ?, counsel_type = ? WHERE id = ?`,
          [
            counsel,
            counsel === "Given" || counsel === "Demo Scheduled"
              ? counsel_type || null
              : null,
            lead_id,
          ],
        );
        affectedRows += update_counsel.affectedRows;
      }

      const trackQuery = `INSERT INTO lead_track(lead_id, lead_status, status_date, updated_by) VALUES(?, ?, ?, ?)`;

      if (lead_action_id) {
        const [getAction] = await pool.query(
          `SELECT id, name FROM lead_action WHERE id = ?`,
          [lead_action_id],
        );

        if (getAction.length > 0) {
          await pool.query(trackQuery, [
            lead_id,
            `Lead moved to ${getAction[0].name}`,
            updated_date,
            updated_by,
          ]);
        }
      }

      if (next_follow_up_date) {
        const insertQuery = `INSERT INTO lead_follow_up_history (lead_id, next_follow_up_date, today_followup_date, next_followup_time) VALUES (?, ?, ?, ?)`;
        const [insert_follow_up] = await pool.query(insertQuery, [
          lead_id,
          next_follow_up_date,
          today_followup_date,
          next_follow_up_time,
        ]);
        affectedRows += insert_follow_up.affectedRows;

        const [update_lead_master] = await pool.query(
          `UPDATE lead_master SET next_follow_up_date = ?, comments = ?, lead_status_id = COALESCE(?, lead_status_id), lead_score = COALESCE(?, lead_score) WHERE id = ?`,
          [
            next_follow_up_date,
            comments,
            lead_temperature_id || null,
            lead_score !== null && lead_score !== undefined ? lead_score : null,
            lead_id,
          ],
        );

        affectedRows += update_lead_master.affectedRows;

        await pool.query(trackQuery, [
          lead_id,
          `Next follow scheduled on ${next_follow_up_date}`,
          updated_date,
          updated_by,
        ]);
      } else {
        const [get_lead_status] = await pool.query(
          `SELECT id, name FROM lead_status WHERE name = 'Not Interested'`,
        );

        // const [updateFollowUp] = await pool.query(
        //   `INSERT INTO lead_follow_up_history (lead_id, lead_action_id, comments, updated_by, updated_date, is_updated, interest_rate, communication_status, contact_mode) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        //   [
        //     lead_id,
        //     lead_action_id,
        //     comments,
        //     updated_by,
        //     updated_date,
        //     1,
        //     interest_rate,
        //     communication_status,
        //     contact_mode,
        //   ],
        // );

        // affectedRows += updateFollowUp.affectedRows;

        const targetTempId =
          lead_temperature_id || get_lead_status[0]?.id || null;

        const [update_lead_master] = await pool.query(
          `UPDATE lead_master SET lead_status_id = ?, comments = ?, lead_score = COALESCE(?, lead_score) WHERE id = ?`,
          [
            targetTempId,
            comments,
            lead_score !== null && lead_score !== undefined ? lead_score : null,
            lead_id,
          ],
        );

        affectedRows += update_lead_master.affectedRows;

        await pool.query(trackQuery, [
          lead_id,
          `Lead moved to Not Interested`,
          updated_date,
          updated_by,
        ]);
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateLead: async (
    name,
    phone_code,
    phone,
    whatsapp_phone_code,
    whatsapp,
    email,
    country,
    state,
    district,
    primary_course_id,
    primary_fees,
    price_category,
    secondary_course_id,
    secondary_fees,
    lead_type_id,
    lead_status_id,
    next_follow_up_date,
    expected_join_date,
    branch_id,
    batch_track_id,
    comments,
    lead_id,
    region_id,
    is_previous_junk,
    lead_action_id,
    domain_origin,
    communication_status,
    contact_mode,
    assigned_manager_id,
    branch_manager_id,
    assigned_executive_id,
    lead_sub_source,
    referral_name,
    preferred_mode,
    preferred_batch,
    counsel,
    updated_date,
    next_follow_up_time,
    today_followup_date,
    updated_by,
    interest_rate,
    response_status,
    preferred_branch_id = null,
    counsel_type = null,
    lead_score = 0,
  ) => {
    try {
      let affectedRows = 0;
      const [isLeadExists] = await pool.query(
        `SELECT id FROM lead_master WHERE id = ?`,
        [lead_id],
      );
      if (isLeadExists.length <= 0) throw new Error("Invalid lead Id");
      const updateQuery = `UPDATE
                              lead_master
                          SET
                              name = ?,
                              phone_code = ?,
                              phone = ?,
                              whatsapp_phone_code = ?,
                              whatsapp = ?,
                              email = ?,
                              country = ?,
                              state = ?,
                              district = ?,
                              primary_course_id = ?,
                              primary_fees = ?,
                              price_category = ?,
                              secondary_course_id = ?,
                              secondary_fees = ?,
                              lead_type_id = ?,
                              lead_status_id = ?,
                              next_follow_up_date = ?,
                              expected_join_date = ?,
                              branch_id = ?,
                              batch_track_id = ?,
                              comments = ?,
                              region_id = ?,
                              domain_origin = ?,
                              assigned_manager = ?,
                              branch_manager_id = ?,
                              assigned_to = ?,
                              lead_sub_source = ?,
                              referral_name = ?,
                              preferred_mode = ?,
                              preferred_batch = ?,
                              counsel = ?,
                              preferred_branch_id = ?,
                              counsel_type = ?,
                              lead_score = ?
                          WHERE
                              id = ?`;
      const values = [
        name,
        phone_code,
        phone,
        whatsapp_phone_code,
        whatsapp,
        email,
        country,
        state,
        district,
        primary_course_id,
        primary_fees,
        price_category,
        secondary_course_id,
        secondary_fees,
        lead_type_id,
        lead_status_id,
        next_follow_up_date,
        expected_join_date,
        branch_id,
        batch_track_id,
        comments,
        region_id,
        domain_origin,
        assigned_manager_id,
        branch_manager_id,
        assigned_executive_id,
        lead_sub_source,
        referral_name,
        preferred_mode,
        preferred_batch,
        counsel,
        preferred_branch_id || null,
        counsel_type || null,
        lead_score ?? 0,
        lead_id,
      ];

      // Update lead
      const [updateLead] = await pool.query(updateQuery, values);
      if (updateLead.affectedRows <= 0)
        throw new Error("Error while updating lead");
      affectedRows += updateLead.affectedRows;

      const trackQuery = `INSERT INTO lead_track(lead_id, lead_status, status_date, updated_by) VALUES(?, ?, ?, ?)`;

      await pool.query(trackQuery, [
        lead_id,
        `Lead updated by ${updated_by}`,
        updated_date,
        updated_by,
      ]);

      const [followupCount] = await pool.query(
        `SELECT COUNT(*) as count FROM lead_follow_up_history WHERE lead_id = ?`,
        [lead_id],
      );

      if (followupCount[0].count <= 0 && communication_status != null) {
        if (next_follow_up_date) {
          // Insert lead follow up history
          const [history] = await pool.query(
            `INSERT INTO lead_follow_up_history(
            lead_id,
            lead_action_id,
            lead_status_id,
            comments,
            updated_by,
            updated_date,
            is_updated,
            communication_status,
            contact_mode,
            interest_rate,
            response_status
        )
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              lead_id,
              lead_action_id,
              lead_status_id || null,
              comments,
              updated_by,
              updated_date,
              1,
              communication_status,
              contact_mode,
              interest_rate,
              response_status,
            ],
          );

          affectedRows += history.affectedRows;

          await pool.query(trackQuery, [
            lead_id,
            `Initial follow up completed`,
            updated_date,
            updated_by,
          ]);

          const [next_follow_up] = await pool.query(
            `INSERT INTO lead_follow_up_history(
            lead_id,
            next_follow_up_date,
            next_followup_time,
            today_followup_date
        )
        VALUES(?, ?, ?, ?)`,
            [
              lead_id,
              next_follow_up_date,
              next_follow_up_time,
              today_followup_date,
            ],
          );

          affectedRows += next_follow_up.affectedRows;

          await pool.query(trackQuery, [
            lead_id,
            `Next follow scheduled on ${next_follow_up_date}`,
            updated_date,
            updated_by,
          ]);
        }
      } else if (followupCount[0].count > 0) {
        // const [getAction] = await pool.query(
        //   `SELECT id, name FROM lead_action WHERE id = ?`,
        //   [lead_action_id],
        // );

        let actionName = null;

        if (lead_action_id != null) {
          const [getAction] = await pool.query(
            `SELECT id, name FROM lead_action WHERE id = ?`,
            [lead_action_id],
          );

          actionName = getAction.length > 0 ? getAction[0].name : null;
        }
        // Get first lead history Id
        const [lead_history_id] = await pool.query(
          `SELECT id AS lead_history_id FROM lead_follow_up_history WHERE lead_id = ? ORDER BY id ASC LIMIT 1`,
          [lead_id],
        );

        // Update lead history
        const [update_lead_history] = await pool.query(
          `UPDATE lead_follow_up_history SET comments = ?, lead_action_id = ? WHERE id = ?`,
          [comments, lead_action_id, lead_history_id[0].lead_history_id],
        );
        affectedRows += update_lead_history.affectedRows;

        // await pool.query(trackQuery, [
        //   lead_id,
        //   `Lead action updated to ${getAction[0].name}`,
        //   updated_date,
        //   updated_by,
        // ]);

        await pool.query(trackQuery, [
          lead_id,
          actionName
            ? `Lead action updated to ${actionName}`
            : `Lead action updated`,
          updated_date,
          updated_by,
        ]);

        // Get latest lead history Id
        const [latest_history_id] = await pool.query(
          `SELECT id AS lead_history_id FROM lead_follow_up_history WHERE lead_id = ? ORDER BY id DESC LIMIT 1`,
          [lead_id],
        );

        // Update lead history
        const [update_latest] = await pool.query(
          `UPDATE lead_follow_up_history SET lead_action_id = ?, next_follow_up_date = ?, is_updated = 0 WHERE id = ?`,
          [
            lead_action_id,
            next_follow_up_date,
            latest_history_id[0].lead_history_id,
          ],
        );
        affectedRows += update_latest.affectedRows;

        if (is_previous_junk) {
          const [update_lead_master] = await pool.query(
            `UPDATE lead_master SET next_follow_up_date = ?, lead_status_id = ? WHERE id = ?`,
            [next_follow_up_date, lead_status_id, lead_id],
          );
          affectedRows += update_lead_master.affectedRows;

          await pool.query(
            `INSERT INTO lead_follow_up_history(
              lead_id,
              next_follow_up_date,
              lead_action_id
          )
          VALUES(?, ?, ?)`,
            [lead_id, next_follow_up_date, lead_action_id],
          );

          await pool.query(trackQuery, [
            lead_id,
            `Next follow scheduled on ${next_follow_up_date}`,
            updated_date,
            updated_by,
          ]);
        }
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadCount: async () => {
    try {
      let webLeadsCount = `
  SELECT COUNT(*) AS web_lead_count
  FROM website_leads
  WHERE is_junk = 0
    AND is_deleted = 0
    AND is_converted = 0
    AND (
      assigned_to IS NULL
      OR assigned_to = ''
      OR (
        assigned_to IS NOT NULL
        AND last_activity_at IS NOT NULL
        AND last_activity_at < DATE_SUB(
          CONVERT_TZ(NOW(), '+00:00', '+05:30'),
          INTERVAL 5 MINUTE
        )
      )
    )
`;
      const [webResult] = await pool.query(webLeadsCount);
      return {
        web_lead_count: webResult[0].web_lead_count,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getRegion: async () => {
    try {
      const [region] = await pool.query(
        `SELECT id, name FROM region WHERE is_active = 1`,
      );
      return region;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getAreas: async (search = "") => {
    try {
      const trimmed = String(search || "").trim();
      if (trimmed) {
        const [areas] = await pool.query(
          `SELECT id, name FROM areas WHERE is_active = 1 AND name LIKE ? ORDER BY name ASC LIMIT 50`,
          [`%${trimmed}%`],
        );
        return areas;
      }
      const [areas] = await pool.query(
        `SELECT id, name FROM areas WHERE is_active = 1`,
      );
      return areas;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  insertArea: async (area_name) => {
    try {
      const [isExists] = await pool.query(
        `SELECT id FROM areas WHERE name = ? AND is_active = 1`,
        [area_name],
      );

      if (isExists.length > 0) throw new Error("Area already exists.");

      const [result] = await pool.query(`INSERT INTO areas(name) VALUES (?)`, [
        area_name,
      ]);
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  assignLead: async (leads) => {
    try {
      let affectedRows = 0;
      for (const lead of leads) {
        const [result] = await pool.query(
          "UPDATE lead_master SET assigned_to = ? WHERE id = ?",
          [lead.assigned_to, lead.id],
        );

        affectedRows += result.affectedRows;
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  checkEmailMblExists: async (email, mobile) => {
    try {
      if (email) {
        const [isEmailExists] = await pool.query(
          `SELECT id FROM lead_master WHERE email = ?`,
          [email],
        );
        return isEmailExists.length > 0 ? true : false;
      }

      if (mobile) {
        const [isPhoneExists] = await pool.query(
          `SELECT id FROM lead_master WHERE phone = ?`,
          [mobile],
        );
        return isPhoneExists.length > 0 ? true : false;
      }
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadCountByUser: async (user_ids, start_date, end_date, lead_type_id) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT u.user_id, u.user_name, COUNT(lm.id) AS lead_count FROM users AS u LEFT JOIN lead_master AS lm ON lm.assigned_to = u.user_id`;

      if (start_date && end_date) {
        getQuery += ` AND CAST(lm.created_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(start_date, end_date);
      }

      if (lead_type_id) {
        getQuery += ` AND lm.lead_type_id = ?`;
        queryParams.push(lead_type_id);
      }

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` WHERE u.user_id IN (${placeholders})`;
          queryParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` WHERE u.user_id = ?`;
          queryParams.push(user_ids);
        }
      }

      getQuery += ` GROUP BY u.user_id, u.user_name ORDER BY u.user_name`;

      const [result] = await pool.query(getQuery, queryParams);
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getFollowupCountByUser: async (user_ids, start_date, end_date) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT COUNT(lf.id) AS follow_up_count, u.user_id, u.user_name FROM users AS u LEFT JOIN lead_master AS lm ON lm.assigned_to = u.user_id LEFT JOIN lead_follow_up_history AS lf ON lf.lead_id = lm.id AND lf.is_updated = 0`;

      if (start_date && end_date) {
        getQuery += ` AND CAST(lf.next_follow_up_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(start_date, end_date);
      }

      getQuery += ` LEFT JOIN customers AS c ON c.lead_id = lm.id WHERE c.id IS NULL`;

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND u.user_id IN (${placeholders})`;
          queryParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` AND u.user_id = ?`;
          queryParams.push(user_ids);
        }
      }

      getQuery += ` GROUP BY u.user_id, u.user_name ORDER BY u.user_name`;

      const [result] = await pool.query(getQuery, queryParams);
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  insertWebsiteLeadRecord: async (
    name,
    phone,
    email,
    course,
    comments,
    location,
    training,
    domain_origin,
    corporate_training,
    enrollment_timeline,
    is_google_add,
    defaultTrainingMode = "Classroom Training",
    forceTrainingMode = null,
  ) => {
    try {
      const cleanEmail = email ? String(email).trim() : "";
      const rawPhone = phone ? String(phone).trim() : "";
      const phoneDigits = rawPhone.replace(/\D/g, "");
      const phoneCandidatesSet = new Set();
      if (rawPhone) phoneCandidatesSet.add(rawPhone);
      if (phoneDigits) {
        phoneCandidatesSet.add(phoneDigits);
        const last10 =
          phoneDigits.length >= 10 ? phoneDigits.slice(-10) : phoneDigits;
        if (last10) {
          phoneCandidatesSet.add(last10);
          phoneCandidatesSet.add(`91${last10}`);
          phoneCandidatesSet.add(`+91${last10}`);
          phoneCandidatesSet.add(`+91 ${last10}`);
          phoneCandidatesSet.add(`0${last10}`);
        }
      }
      const phoneCandidates = [...phoneCandidatesSet];

      const checkExistsInTable = async (tableName) => {
        const unionParts = [];
        const params = [];
        if (cleanEmail) {
          unionParts.push(
            `(SELECT 1 FROM ${tableName} WHERE email = ? LIMIT 1)`,
          );
          params.push(cleanEmail);
        }
        if (phoneCandidates.length > 0) {
          const placeholders = phoneCandidates.map(() => "?").join(", ");
          unionParts.push(
            `(SELECT 1 FROM ${tableName} WHERE phone IN (${placeholders}) LIMIT 1)`,
          );
          params.push(...phoneCandidates);
        }
        if (unionParts.length === 0) return false;
        const sql =
          unionParts.length === 1
            ? `${unionParts[0].slice(1, -1)}`
            : `${unionParts.join(" UNION ALL ")} LIMIT 1`;
        const [rows] = await pool.query(sql, params);
        return rows.length > 0;
      };

      const [isWebExists, isMasterExists] = await Promise.all([
        checkExistsInTable("website_leads"),
        checkExistsInTable("lead_master"),
      ]);

      const leadType = isWebExists || isMasterExists ? "Existing" : "New";

      const trainingStr = String(training || "");
      let trainingMode = defaultTrainingMode;
      if (forceTrainingMode) {
        trainingMode = forceTrainingMode;
      } else if (trainingStr.includes("Online")) {
        trainingMode = "Online Training";
      } else if (trainingStr.includes("Corporate")) {
        trainingMode = "Corporate Training";
      } else if (trainingStr.includes("Classroom")) {
        trainingMode = "Classroom Training";
      }

      const insertQuery = `INSERT INTO website_leads(
                              name,
                              phone,
                              email,
                              course,
                              comments,
                              location,
                              training,
                              corporate_training,
                              enrollment_timeline,
                              status,
                              domain_origin,
                              lead_type,
                              is_google_add
                          )
                          VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

      const values = [
        name,
        phone,
        email,
        course,
        comments,
        location,
        trainingMode,
        corporate_training,
        enrollment_timeline,
        "Pending",
        domain_origin,
        leadType,
        is_google_add,
      ];

      const [result] = await pool.query(insertQuery, values);
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  websiteLead: async (
    name,
    phone,
    email,
    course,
    comments,
    location,
    training,
    domain_origin,
    corporate_training,
    enrollment_timeline,
    is_google_add,
  ) => {
    return LeadModel.insertWebsiteLeadRecord(
      name,
      phone,
      email,
      course,
      comments,
      location,
      training,
      domain_origin,
      corporate_training,
      enrollment_timeline,
      is_google_add,
      "Classroom Training",
    );
  },

  websiteLeadForClassroom: async (
    name,
    phone,
    email,
    course,
    comments,
    location,
    training,
    domain_origin,
    corporate_training,
    enrollment_timeline,
    is_google_add,
  ) => {
    return LeadModel.insertWebsiteLeadRecord(
      name,
      phone,
      email,
      course,
      comments,
      location,
      training,
      domain_origin,
      corporate_training,
      enrollment_timeline,
      is_google_add,
      "Classroom Training",
      "Classroom Training",
    );
  },

  getAllBranches: async () => {
    try {
      const getQuery = `SELECT id, name, region_id FROM branches WHERE name <> 'Online' AND is_active = 1
                        UNION
                        SELECT b.id, b.name, b.region_id FROM branches AS b INNER JOIN region AS r ON b.region_id = r.id WHERE r.name = 'Hub' AND b.is_active = 1 ORDER BY region_id, name ASC;`;
      const [result] = await pool.query(getQuery);
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  downloadLeads: async (
    name,
    email,
    phone,
    start_date,
    end_date,
    lead_status_id,
    user_ids,
    course,
  ) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT
                        l.id,
                        l.user_id,
                        u.user_name,
                        u.view_user_id AS view_user_id,
                        l.assigned_to AS lead_assigned_to_id,
                        au.user_name AS lead_assigned_to_name,
                        au.view_user_id AS lead_assigned_to_view_user_id,
                        l.name,
                        l.phone_code,
                        l.phone,
                        l.whatsapp_phone_code,
                        l.whatsapp,
                        l.email,
                        l.country,
                        l.state,
                        l.district AS area_id,
                        a.name AS district,
                        l.primary_course_id,
                        pt.name AS primary_course,
                        l.primary_fees,
                        l.price_category,
                        l.secondary_course_id,
                        st.name AS secondary_course,
                        l.secondary_fees,
                        l.lead_type_id,
                        lt.name AS lead_type,
                        l.lead_status_id,
                        ls.name AS lead_status,
                        l.next_follow_up_date,
                        l.expected_join_date,
                        l.branch_id,
                        b.name AS branch_name,
                        l.batch_track_id,
                        bt.name AS batch_track,
                        l.comments,
                        l.created_date,
                        CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END AS is_customer_reg,
                        c.id AS customer_id,
                        r.name AS region_name,
                        r.id AS region_id,
                        lh.lead_history_id,
                        lh.lead_action_id,
                        lh.lead_action_name,
                        l.domain_origin
                    FROM
                        lead_master AS l
                    LEFT JOIN users AS u ON u.user_id = l.user_id
                    LEFT JOIN users AS au ON au.user_id = l.assigned_to
                    LEFT JOIN technologies AS pt ON pt.id = l.primary_course_id
                    LEFT JOIN technologies AS st ON st.id = l.secondary_course_id
                    LEFT JOIN lead_type AS lt ON lt.id = l.lead_type_id
                    LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
                    LEFT JOIN region AS r ON r.id = l.region_id
                    LEFT JOIN branches AS b ON b.id = l.branch_id
                    LEFT JOIN batch_track AS bt ON bt.id = l.batch_track_id
                    LEFT JOIN customers AS c ON c.lead_id = l.id
                    LEFT JOIN areas AS a ON a.id = l.district
                    LEFT JOIN (
                        SELECT 
                            lh1.lead_id,
                            lh1.id AS lead_history_id, 
                            lh1.lead_action_id, 
                            la.name AS lead_action_name 
                        FROM lead_follow_up_history AS lh1 
                        INNER JOIN (
                            SELECT lead_id, MAX(id) AS max_id
                            FROM lead_follow_up_history
                            GROUP BY lead_id
                        ) AS latest ON lh1.id = latest.max_id
                        LEFT JOIN lead_action AS la ON lh1.lead_action_id = la.id
                    ) AS lh ON lh.lead_id = l.id
                    WHERE 1 = 1`;

      // Handle user_ids parameter for both queries
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND l.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` AND l.assigned_to = ?`;
          queryParams.push(user_ids);
        }
      }

      if (name) {
        getQuery += ` AND l.name LIKE '%${name}%'`;
      }

      if (course) {
        getQuery += ` AND pt.name LIKE '%${course}%'`;
      }

      if (email) {
        getQuery += ` AND l.email LIKE '%${email}%'`;
      }

      if (phone) {
        getQuery += ` AND l.phone LIKE '%${phone}%'`;
      }

      if (lead_status_id) {
        getQuery += ` AND l.lead_status_id = ?`;
        queryParams.push(lead_status_id);
      }

      if (start_date && end_date) {
        getQuery += ` AND CAST(l.created_date AS DATE) BETWEEN CAST(? AS DATE) AND CAST(? AS DATE)`;
        queryParams.push(start_date, end_date);
      }

      getQuery += ` ORDER BY l.created_date DESC`;

      const [result] = await pool.query(getQuery, queryParams);

      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  downloadLeadFollowUps: async (
    user_ids,
    from_date,
    to_date,
    name,
    email,
    phone,
    course,
  ) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT
                    l.id,
                    lf.id AS lead_history_id,
                    l.user_id,
                    u.user_name,
                    l.assigned_to AS lead_assigned_to_id,
                    au.user_name AS lead_assigned_to_name,
                    l.name AS candidate_name,
                    l.phone_code,
                    l.phone,
                    l.whatsapp_phone_code,
                    l.whatsapp,
                    l.email,
                    l.country,
                    l.state,
                    l.district AS area_id,
                    a.name AS district,
                    l.primary_course_id,
                    pt.name AS primary_course,
                    l.primary_fees,
                    l.price_category,
                    l.secondary_course_id,
                    st.name AS secondary_course,
                    l.secondary_fees,
                    l.lead_type_id,
                    lt.name AS lead_type,
                    l.lead_status_id,
                    ls.name lead_status,
                    l.next_follow_up_date,
                    l.expected_join_date,
                    l.branch_id,
                    b.name AS branche_name,
                    l.batch_track_id,
                    bt.name AS batch_track,
                    l.comments,
                    l.created_date,
                    r.name AS region_name,
                    r.id AS region_id,
                    c.id AS customer_id
                FROM
                    lead_master AS l
                INNER JOIN lead_follow_up_history AS lf ON
                  l.id = lf.lead_id
                LEFT JOIN users AS u ON
                    u.user_id = l.user_id
                LEFT JOIN users AS au ON
                    au.user_id = l.assigned_to
                LEFT JOIN technologies AS pt ON
                    pt.id = l.primary_course_id
                LEFT JOIN technologies AS st ON
                    st.id = l.secondary_course_id
                LEFT JOIN lead_type AS lt ON
                    lt.id = l.lead_type_id
                LEFT JOIN lead_status AS ls ON
                    ls.id = l.lead_status_id
                LEFT JOIN region AS r ON
                  r.id = l.region_id
                LEFT JOIN branches AS b ON
                    b.id = l.branch_id
                LEFT JOIN batch_track AS bt ON
                    bt.id = l.batch_track_id
                LEFT JOIN areas AS a ON
                    a.id = l.district
                LEFT JOIN customers AS c ON
                    c.lead_id = l.id
                WHERE
                    lf.is_updated = 0 AND c.id IS NULL `;

      if (from_date && to_date) {
        getQuery += ` AND DATE(lf.next_follow_up_date) BETWEEN ? AND ?`;
        queryParams.push(from_date, to_date);
      }

      // FIXED: Use parameterized queries for LIKE conditions in both queries
      if (name) {
        getQuery += ` AND l.name LIKE ?`;
        queryParams.push(`%${name}%`);
      }

      if (course) {
        getQuery += ` AND pt.name LIKE ?`;
        queryParams.push(`%${course}%`);
      }

      if (email) {
        getQuery += ` AND l.email LIKE ?`;
        queryParams.push(`%${email}%`);
      }

      if (phone) {
        getQuery += ` AND l.phone LIKE ?`;
        queryParams.push(`%${phone}%`);
      }

      // Handle user_ids parameter for both queries
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND l.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` AND l.assigned_to = ?`;
          queryParams.push(user_ids);
        }
      }

      getQuery += ` ORDER BY lf.next_follow_up_date ASC`;

      const [follow_ups] = await pool.query(getQuery, queryParams);

      // Use Promise.all to wait for all async operations in the map
      const formattedResult = await Promise.all(
        follow_ups.map(async (item) => {
          const [history] = await pool.query(
            `SELECT lh.id, lh.lead_id, lh.comments, lh.updated_by, u.user_name, lh.updated_date, lh.lead_action_id, la.name AS lead_action_name 
           FROM lead_follow_up_history AS lh 
           LEFT JOIN users AS u ON lh.updated_by = u.user_id 
           LEFT JOIN lead_action AS la ON lh.lead_action_id = la.id 
           WHERE lh.is_updated = 1 AND lh.lead_id = ? 
           ORDER BY lh.id ASC`,
            [item.id],
          );
          return {
            ...item,
            histories: history,
          };
        }),
      );

      return formattedResult;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  globalFilter: async (filter) => {
    try {
      const trimmedFilter = filter ? filter.trim() : "";
      const selectColumns = `SELECT
                        l.id,
                        l.user_id,
                        u.user_name,
                        l.assigned_to AS lead_assigned_to_id,
                        au.user_name AS lead_assigned_to_name,
                        l.name,
                        l.phone_code,
                        l.phone,
                        l.whatsapp_phone_code,
                        l.whatsapp,
                        l.email,
                        l.country,
                        l.state,
                        l.district AS area_id,
                        a.name AS district,
                        l.primary_course_id,
                        pt.name AS primary_course,
                        l.primary_fees,
                        l.price_category,
                        l.secondary_course_id,
                        st.name AS secondary_course,
                        l.secondary_fees,
                        l.lead_type_id,
                        lt.name AS lead_type,
                        l.lead_status_id,
                        ls.name AS lead_status,
                        l.next_follow_up_date,
                        l.expected_join_date,
                        l.branch_id,
                        b.name AS branch_name,
                        l.batch_track_id,
                        bt.name AS batch_track,
                        l.comments,
                        l.created_date,
                        CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END AS is_customer_reg,
                        c.id AS customer_id,
                        r.name AS region_name,
                        r.id AS region_id,
                        lh.lead_history_id,
                        lh.lead_action_id,
                        lh.lead_action_name,
                        l.is_reassigned,
                        l.re_assigned_date`;

      const joinTables = `
                    FROM
                        lead_master AS l
                    LEFT JOIN users AS u ON u.user_id = l.user_id
                    LEFT JOIN users AS au ON au.user_id = l.assigned_to
                    LEFT JOIN technologies AS pt ON pt.id = l.primary_course_id
                    LEFT JOIN technologies AS st ON st.id = l.secondary_course_id
                    LEFT JOIN lead_type AS lt ON lt.id = l.lead_type_id
                    LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
                    LEFT JOIN region AS r ON r.id = l.region_id
                    LEFT JOIN branches AS b ON b.id = l.branch_id
                    LEFT JOIN batch_track AS bt ON bt.id = l.batch_track_id
                    LEFT JOIN customers AS c ON c.lead_id = l.id
                    LEFT JOIN areas AS a ON a.id = l.district`;

      if (trimmedFilter !== "") {
        const [leadMatches, customerMatches] = await Promise.all([
          pool.query(
            `SELECT l.id
             FROM lead_master AS l
             WHERE (
                   l.name COLLATE utf8mb4_unicode_ci LIKE CONCAT('%', ?, '%')
                OR l.phone COLLATE utf8mb4_unicode_ci LIKE CONCAT('%', ?, '%')
                OR l.email COLLATE utf8mb4_unicode_ci LIKE CONCAT('%', ?, '%')
                OR l.whatsapp COLLATE utf8mb4_unicode_ci LIKE CONCAT('%', ?, '%')
             )`,
            [filter, filter, filter, filter],
          ),
          pool.query(
            `SELECT c.lead_id AS id
             FROM customers AS c
             WHERE c.lead_id IS NOT NULL
               AND c.student_id COLLATE utf8mb4_unicode_ci LIKE CONCAT('%', ?, '%')`,
            [filter],
          ),
        ]);

        const matchedIdSet = new Set();
        leadMatches[0].forEach((row) => matchedIdSet.add(row.id));
        customerMatches[0].forEach((row) => matchedIdSet.add(row.id));

        if (matchedIdSet.size === 0) {
          return [];
        }

        const matchedIds = Array.from(matchedIdSet);
        const scopedQuery = `
          ${selectColumns}
          ${joinTables}
          LEFT JOIN (
              SELECT
                  lh1.lead_id,
                  lh1.id AS lead_history_id,
                  lh1.lead_action_id,
                  la.name AS lead_action_name
              FROM lead_follow_up_history AS lh1
              INNER JOIN (
                  SELECT lead_id, MAX(id) AS max_id
                  FROM lead_follow_up_history
                  WHERE lead_id IN (?)
                  GROUP BY lead_id
              ) AS latest ON lh1.id = latest.max_id
              LEFT JOIN lead_action AS la ON lh1.lead_action_id = la.id
          ) AS lh ON lh.lead_id = l.id
          WHERE l.id IN (?)`;

        const [result] = await pool.query(scopedQuery, [
          matchedIds,
          matchedIds,
        ]);
        return result;
      }

      const fullQuery = `
        ${selectColumns}
        ${joinTables}
        LEFT JOIN (
            SELECT
                lh1.lead_id,
                lh1.id AS lead_history_id,
                lh1.lead_action_id,
                la.name AS lead_action_name
            FROM lead_follow_up_history AS lh1
            INNER JOIN (
                SELECT lead_id, MAX(id) AS max_id
                FROM lead_follow_up_history
                GROUP BY lead_id
            ) AS latest ON lh1.id = latest.max_id
            LEFT JOIN lead_action AS la ON lh1.lead_action_id = la.id
        ) AS lh ON lh.lead_id = l.id
        WHERE 1 = 1`;

      const [result] = await pool.query(fullQuery);
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateQuality: async (
    id,
    lead_id,
    comments,
    status,
    cna_date,
    updated_by,
    updated_date,
  ) => {
    try {
      let affectedRows = 0;
      if (id) {
        const [updateComment] = await pool.query(
          `UPDATE quality_master SET comments = ?, status = ?, updated_by = ?, updated_date = ?, is_updated = 1 WHERE id = ?`,
          [comments, status, updated_by, updated_date, id],
        );

        affectedRows += updateComment.affectedRows;

        if (cna_date) {
          const [insertComment] = await pool.query(
            `INSERT INTO quality_master(lead_id, cna_date, updated_by) VALUES(?, ?, ?)`,
            [lead_id, cna_date, updated_by],
          );

          affectedRows += insertComment.affectedRows;
        }
      } else {
        const [insertComment] = await pool.query(
          `INSERT INTO quality_master(lead_id, comments, status, updated_by, updated_date, is_updated) VALUES(?, ?, ?, ?, ?, 1)`,
          [lead_id, comments, status, updated_by],
        );

        affectedRows += insertComment.affectedRows;

        if (cna_date) {
          const [insertNextFollowup] = await pool.query(
            `INSERT INTO quality_master(lead_id, cna_date, updated_by) VALUES(?, ?, ?)`,
            [lead_id, cna_date, updated_by],
          );

          affectedRows += insertNextFollowup.affectedRows;
        }
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  qualityLeadFollowUps: async (
    user_ids,
    from_date,
    to_date,
    name,
    email,
    phone,
    page,
    limit,
    course,
  ) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT
                          l.id,
                          qm.id AS quality_id,
                          l.user_id,
                          u.user_name,
                          l.assigned_to AS lead_assigned_to_id,
                          au.user_name AS lead_assigned_to_name,
                          l.name AS candidate_name,
                          l.phone_code,
                          l.phone,
                          l.whatsapp_phone_code,
                          l.whatsapp,
                          l.email,
                          l.country,
                          l.state,
                          l.district AS area_id,
                          a.name AS district,
                          l.primary_course_id,
                          pt.name AS primary_course,
                          l.primary_fees,
                          l.price_category,
                          l.secondary_course_id,
                          st.name AS secondary_course,
                          l.secondary_fees,
                          l.lead_type_id,
                          lt.name AS lead_type,
                          l.lead_status_id,
                          ls.name lead_status,
                          qm.cna_date,
                          l.next_follow_up_date,
                          l.expected_join_date,
                          l.branch_id,
                          b.name AS branche_name,
                          l.batch_track_id,
                          bt.name AS batch_track,
                          latest1.comments,
                          l.created_date,
                          r.name AS region_name,
                          r.id AS region_id,
                          c.id AS customer_id
                      FROM
                          lead_master AS l
                      INNER JOIN (
                        SELECT q.id, q.lead_id, q.cna_date, q.comments FROM lead_master AS lm
                          INNER JOIN quality_master AS q ON
                            q.lead_id = lm.id
                          WHERE q.is_updated = 0
                      ) AS qm ON qm.lead_id = l.id
                      LEFT JOIN (
                        SELECT qm1.lead_id, qm1.comments FROM quality_master AS qm1
                          INNER JOIN (
                            SELECT lead_id, MAX(id) AS max_id FROM quality_master WHERE is_updated = 1 GROUP BY lead_id
                          ) AS latest ON qm1.id = latest.max_id
                      ) AS latest1 ON latest1.lead_id = l.id
                      LEFT JOIN users AS u ON
                          u.user_id = l.user_id
                      LEFT JOIN users AS au ON
                          au.user_id = l.assigned_to
                      LEFT JOIN technologies AS pt ON
                          pt.id = l.primary_course_id
                      LEFT JOIN technologies AS st ON
                          st.id = l.secondary_course_id
                      LEFT JOIN lead_type AS lt ON
                          lt.id = l.lead_type_id
                      LEFT JOIN lead_status AS ls ON
                          ls.id = l.lead_status_id
                      LEFT JOIN region AS r ON
                        r.id = l.region_id
                      LEFT JOIN branches AS b ON
                          b.id = l.branch_id
                      LEFT JOIN batch_track AS bt ON
                          bt.id = l.batch_track_id
                      LEFT JOIN areas AS a ON
                          a.id = l.district
                      LEFT JOIN customers AS c ON
                          c.lead_id = l.id
                      WHERE c.id IS NULL`;

      const countQueryParams = [];
      let countQuery = `SELECT COUNT(DISTINCT qm.id) as total 
                      FROM quality_master AS qm
                      INNER JOIN lead_master AS l ON qm.lead_id = l.id
                      INNER JOIN technologies AS pt ON pt.id = l.primary_course_id
                      LEFT JOIN customers AS c ON c.lead_id = l.id
                      WHERE qm.is_updated = 0 AND c.id IS NULL `;

      if (from_date && to_date) {
        getQuery += ` AND DATE(qm.cna_date) BETWEEN ? AND ?`;
        countQuery += ` AND DATE(qm.cna_date) BETWEEN ? AND ?`;
        queryParams.push(from_date, to_date);
        countQueryParams.push(from_date, to_date);
      }

      // FIXED: Use parameterized queries for LIKE conditions in both queries
      if (name) {
        getQuery += ` AND l.name LIKE ?`;
        countQuery += ` AND l.name LIKE ?`;
        queryParams.push(`%${name}%`);
        countQueryParams.push(`%${name}%`);
      }

      if (course) {
        getQuery += ` AND pt.name LIKE ?`;
        countQuery += ` AND pt.name LIKE ?`;
        queryParams.push(`%${course}%`);
        countQueryParams.push(`%${course}%`);
      }

      if (email) {
        getQuery += ` AND l.email LIKE ?`;
        countQuery += ` AND l.email LIKE ?`;
        queryParams.push(`%${email}%`);
        countQueryParams.push(`%${email}%`);
      }

      if (phone) {
        getQuery += ` AND l.phone LIKE ?`;
        countQuery += ` AND l.phone LIKE ?`;
        queryParams.push(`%${phone}%`);
        countQueryParams.push(`%${phone}%`);
      }

      // Handle user_ids parameter for both queries
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND l.assigned_to IN (${placeholders})`;
          countQuery += ` AND l.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
          countQueryParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` AND l.assigned_to = ?`;
          countQuery += ` AND l.assigned_to = ?`;
          queryParams.push(user_ids);
          countQueryParams.push(user_ids);
        }
      }

      // Get total count
      const [countResult] = await pool.query(countQuery, countQueryParams);
      const total = countResult[0]?.total || 0;

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      getQuery += ` ORDER BY qm.cna_date ASC`;

      getQuery += ` LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      const [follow_ups] = await pool.query(getQuery, queryParams);

      // Use Promise.all to wait for all async operations in the map
      const formattedResult = await Promise.all(
        follow_ups.map(async (item) => {
          const [history] = await pool.query(
            `SELECT lh.id, lh.lead_id, lh.comments, lh.updated_by, u.user_name, lh.updated_date, lh.lead_action_id, la.name AS lead_action_name 
           FROM lead_follow_up_history AS lh 
           LEFT JOIN users AS u ON lh.updated_by = u.user_id 
           LEFT JOIN lead_action AS la ON lh.lead_action_id = la.id 
           WHERE lh.is_updated = 1 AND lh.lead_id = ? 
           ORDER BY lh.id ASC`,
            [item.id],
          );

          const [qualityHistory] = await pool.query(
            `SELECT q.id, q.lead_id, q.comments, q.status, q.cna_date, q.updated_by, q.updated_date, u.user_name, q.created_date FROM quality_master AS q LEFT JOIN users AS u ON q.updated_by = u.user_id WHERE q.is_updated = 1 AND q.lead_id = ? ORDER BY q.id ASC`,
            [item.id],
          );
          return {
            ...item,
            histories: history,
            quality_history: qualityHistory,
          };
        }),
      );

      return {
        data: formattedResult,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateQualityFollowup: async (
    lead_id,
    comments,
    status,
    cna_date,
    updated_by,
    updated_date,
  ) => {
    try {
      let affectedRows = 0;
      const [checkLead] = await pool.query(
        `SELECT COUNT(id) AS total_count FROM quality_master WHERE is_updated = 0 AND lead_id = ?`,
        [lead_id],
      );

      if (checkLead[0].total_count > 0)
        throw new Error("Complete the previous pending follow-ups");

      const [getRecentID] = await pool.query(
        `SELECT id FROM quality_master WHERE lead_id = ? ORDER BY id	DESC LIMIT 1`,
        [lead_id],
      );

      if (getRecentID.length <= 0) throw new Error("Couldn't update follow-up");

      const [updateFollowUp] = await pool.query(
        `UPDATE quality_master SET comments = ?, status = ?, updated_by = ?, updated_date = ? WHERE id = ?`,
        [comments, status, updated_by, updated_date, getRecentID[0].id],
      );

      affectedRows += updateFollowUp.affectedRows;

      if (cna_date) {
        const [insertNextFollowup] = await pool.query(
          `INSERT INTO quality_master(lead_id, cna_date, updated_by) VALUES(?, ?, ?)`,
          [lead_id, cna_date, updated_by],
        );

        affectedRows += insertNextFollowup.affectedRows;
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getWebsiteLead: async (
    search_filter,
    start_date,
    end_date,
    region_type,
    page,
    limit,
    bucket,
    region_id = null,
    branch_id = null,
  ) => {
    try {
      const queryParams = [];
      const countParams = [
        `%${CONSTANT_STATUS.ONLINE}%`,
        `%${CONSTANT_STATUS.CHENNAI}%`,
        `%${CONSTANT_STATUS.BANGALORE}%`,
        `%${CONSTANT_STATUS.ONLINE}%`,
        `%${CONSTANT_STATUS.CHENNAI}%`,
        `%${CONSTANT_STATUS.BANGALORE}%`,
      ];

      // Convert UTC datetime to IST for display
      const dateColumn = "CONVERT_TZ(wl.created_date, '+00:00', '+05:30')";

      // =========================================================
      // BASE CONDITION
      // =========================================================
      // Lead is available when:
      // 1. Not deleted
      // 2. Not converted
      // 3. Never assigned
      // OR
      // 4. Assigned but inactive for more than 5 minutes
      //
      // NOTE:
      // This assumes last_activity_at is stored in IST.
      // =========================================================

      const baseCondition = `
      wl.is_deleted = 0
      AND wl.is_converted = 0
      AND (
        wl.assigned_to IS NULL
        OR wl.assigned_to = ''
        OR (
          wl.assigned_to IS NOT NULL
          AND wl.last_activity_at IS NOT NULL
          AND wl.last_activity_at < DATE_SUB(
            CONVERT_TZ(NOW(), '+00:00', '+05:30'),
            INTERVAL 5 MINUTE
          )
        )
      )
    `;

      // =========================================================
      // BUCKET CONDITION
      // =========================================================

      const filterCondition =
        baseCondition +
        (bucket === "Trash" ? " AND wl.is_junk = 1" : " AND wl.is_junk = 0");

      // =========================================================
      // GET LEADS QUERY & BUCKET/TOTAL COUNT QUERY
      // =========================================================

      let getQuery = `
      SELECT
        ROW_NUMBER() OVER (
          ORDER BY wl.created_date DESC
        ) AS row_num,

        wl.id,
        wl.name,
        wl.email,
        wl.phone,
        wl.course,
        wl.comments,

        IFNULL(wl.location, '') AS location,

        wl.date,
        wl.time,
        wl.training,
        wl.corporate_training,
        wl.enrollment_timeline,
        wl.status,

        wl.is_junk,
        wl.junk_reason,
        wl.junk_by,

        ju.user_name AS junk_by_user,
        ju.view_user_id as junk_by_view_user_id,

        wl.is_deleted,

        ${dateColumn} AS created_date_ist,

        wl.lead_type,
        wl.assigned_to,
        wl.assigned_at,
        wl.last_activity_at,
        wl.domain_origin,
        wl.is_google_add,
        wl.is_converted

      FROM website_leads AS wl

      LEFT JOIN users AS ju
        ON wl.junk_by = ju.user_id
      LEFT JOIN branches AS jb
        ON jb.id = ju.branch_id
      LEFT JOIN region AS jr
        ON jr.id = jb.region_id

      WHERE ${filterCondition}
    `;

      // Combined count query returns live_leads, trash_leads & region/branch-wise trash counts in 1 scan
      let bucketCountQuery = `
      SELECT
        jb.id AS user_branch_id,
        jr.id AS user_region_id,
        SUM(
          CASE
            WHEN wl.is_junk = 0 THEN 1
            ELSE 0
          END
        ) AS live_leads,

        SUM(
          CASE
            WHEN wl.is_junk = 1 THEN 1
            ELSE 0
          END
        ) AS trash_leads,

        SUM(
          CASE
            WHEN wl.is_junk = 1 AND wl.junk_by LIKE ? THEN 1
            ELSE 0
          END
        ) AS hub_trash,

        SUM(
          CASE
            WHEN wl.is_junk = 1 AND wl.junk_by LIKE ? THEN 1
            ELSE 0
          END
        ) AS chennai_trash,

        SUM(
          CASE
            WHEN wl.is_junk = 1 AND wl.junk_by LIKE ? THEN 1
            ELSE 0
          END
        ) AS bangalore_trash,

        SUM(
          CASE
            WHEN wl.is_junk = 1
              AND (
                wl.junk_by LIKE ?
                OR wl.junk_by LIKE ?
                OR wl.junk_by LIKE ?
              )
            THEN 1
            ELSE 0
          END
        ) AS trash_branch_count

      FROM website_leads AS wl
      LEFT JOIN users AS ju
        ON wl.junk_by = ju.user_id
      LEFT JOIN branches AS jb
        ON jb.id = ju.branch_id
      LEFT JOIN region AS jr
        ON jr.id = jb.region_id

      WHERE ${baseCondition}
    `;

      if (search_filter) {
        const filterQuery = `
    AND (
      wl.name LIKE ?
      OR wl.email LIKE ?
      OR wl.phone LIKE ?
      OR wl.course LIKE ?
    )
  `;

        getQuery += filterQuery;
        bucketCountQuery += filterQuery;

        const searchValue = `%${search_filter}%`;

        queryParams.push(searchValue, searchValue, searchValue, searchValue);
        countParams.push(searchValue, searchValue, searchValue, searchValue);
      }

      // =========================================================
      // DATE FILTER
      // =========================================================

      if (start_date && end_date) {
        const dateCondition = `
        wl.created_date >= CONVERT_TZ(CONCAT(?, ' 00:00:00'), '+05:30', '+00:00')
        AND wl.created_date < DATE_ADD(CONVERT_TZ(CONCAT(?, ' 00:00:00'), '+05:30', '+00:00'), INTERVAL 1 DAY)
      `;

        getQuery += ` AND ${dateCondition}`;
        bucketCountQuery += ` AND ${dateCondition}`;

        queryParams.push(start_date, end_date);
        countParams.push(start_date, end_date);
      }

      if (bucket === "Trash" && region_id) {
        getQuery += ` AND jr.id = ?`;
        queryParams.push(region_id);
      }

      if (bucket === "Trash" && branch_id) {
        getQuery += ` AND jb.id = ?`;
        queryParams.push(branch_id);
      }

      bucketCountQuery += ` GROUP BY jb.id, jr.id`;

      // =========================================================
      // REGION PREFIX
      // =========================================================

      let prefix = "";

      if (region_type) {
        const match = region_type.match(/^[A-Za-z]+/);
        prefix = match ? match[0] : "";
      }

      // =========================================================
      // REGION / TRAINING FILTER
      // =========================================================

      // HUB users can view all training types.
      // Chennai and Bangalore users can view Classroom leads only.

      if (
        prefix === CONSTANT_STATUS.BANGALORE ||
        prefix === CONSTANT_STATUS.CHENNAI
      ) {
        const classroomCondition = `
    LOWER(wl.training) LIKE '%class%'
  `;

        getQuery += ` AND ${classroomCondition}`;
        bucketCountQuery += ` AND ${classroomCondition}`;
      }

      // HUB: No training filter.
      // Online, Classroom and Corporate leads will be visible.

      // =========================================================
      // PAGINATION
      // =========================================================

      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;

      const offset = (pageNumber - 1) * limitNumber;

      getQuery += `
      ORDER BY wl.created_date DESC
      LIMIT ?
      OFFSET ?
    `;

      queryParams.push(limitNumber, offset);

      // =========================================================
      // TODAY'S DATE - IST RANGE CONVERTED TO UTC
      // =========================================================

      const today = new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Kolkata",
      });

      // Combine today's total & acquired lead counts into one index-friendly query
      const todayStatsQuery = `
        SELECT
          COUNT(id) AS total,
          IFNULL(SUM(CASE WHEN training = 'Online Training' THEN 1 ELSE 0 END), 0) AS online_count,
          IFNULL(SUM(CASE WHEN training = 'Classroom Training' THEN 1 ELSE 0 END), 0) AS classroom_count,
          IFNULL(SUM(CASE WHEN training = 'Corporate Training' THEN 1 ELSE 0 END), 0) AS corporate_count,
          IFNULL(SUM(CASE WHEN assigned_to IS NOT NULL AND assigned_to != '' THEN 1 ELSE 0 END), 0) AS acquired_total,
          IFNULL(SUM(CASE WHEN assigned_to IS NOT NULL AND assigned_to != '' AND training = 'Online Training' THEN 1 ELSE 0 END), 0) AS acquired_online_count,
          IFNULL(SUM(CASE WHEN assigned_to IS NOT NULL AND assigned_to != '' AND training = 'Classroom Training' THEN 1 ELSE 0 END), 0) AS acquired_classroom_count,
          IFNULL(SUM(CASE WHEN assigned_to IS NOT NULL AND assigned_to != '' AND training = 'Corporate Training' THEN 1 ELSE 0 END), 0) AS acquired_corporate_count,
          CASE
            WHEN COUNT(id) >= 2
            THEN ROUND(TIMESTAMPDIFF(SECOND, MIN(created_date), MAX(created_date)) / (COUNT(id) - 1))
            ELSE NULL
          END AS avg_lead_arrival_interval_seconds
        FROM website_leads
        WHERE created_date >= CONVERT_TZ(CONCAT(?, ' 00:00:00'), '+05:30', '+00:00')
          AND created_date < DATE_ADD(CONVERT_TZ(CONCAT(?, ' 00:00:00'), '+05:30', '+00:00'), INTERVAL 1 DAY)
      `;

      // =========================================================
      // EXECUTE QUERIES CONCURRENTLY
      // =========================================================

      const [[bucketCountResult], [rows], [todayStatsRows], branchCatalog] =
        await Promise.all([
          pool.query(bucketCountQuery, countParams),
          pool.query(getQuery, queryParams),
          pool.query(todayStatsQuery, [today, today]),
          getBranchCatalog(),
        ]);

      const branchCountMap = new Map();
      let live_leads = 0;
      let trash_leads = 0;
      let hubCount = 0;
      let chennaiCount = 0;
      let bangaloreCount = 0;

      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;

      (bucketCountResult || []).forEach((row) => {
        live_leads += Number(row.live_leads || 0);

        if (row.user_branch_id != null) {
          const bId = Number(row.user_branch_id);
          branchCountMap.set(
            bId,
            (branchCountMap.get(bId) || 0) +
              Number(row.trash_branch_count || 0),
          );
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
          trash_leads += Number(row.trash_leads || 0);
          hubCount += Number(row.hub_trash || 0);
          chennaiCount += Number(row.chennai_trash || 0);
          bangaloreCount += Number(row.bangalore_trash || 0);
        }
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      const total = bucket === "Trash" ? trash_leads : live_leads;

      // =========================================================
      // FORMAT DATA
      // =========================================================

      const formattedData = rows.map((item) => ({
        ...item,
        created_date: item.created_date_ist,
      }));

      // =========================================================
      // COUNTS
      // =========================================================

      const todayRow = todayStatsRows[0] || {};
      const totalLeads = parseInt(todayRow.total) || 0;
      const acquiredTotal = parseInt(todayRow.acquired_total) || 0;
      const totalOnline = parseInt(todayRow.online_count) || 0;
      const acquiredOnline = parseInt(todayRow.acquired_online_count) || 0;
      const totalClassroom = parseInt(todayRow.classroom_count) || 0;
      const acquiredClassroom =
        parseInt(todayRow.acquired_classroom_count) || 0;
      const totalCorporate = parseInt(todayRow.corporate_count) || 0;
      const acquiredCorporate =
        parseInt(todayRow.acquired_corporate_count) || 0;

      // =========================================================
      // FORMAT LEAD COUNTS
      // =========================================================

      const onlineCount = `${acquiredOnline} / ${totalOnline}`;

      const classroomCount = `${acquiredClassroom} / ${totalClassroom}`;

      const corporateCount = `${acquiredCorporate} / ${totalCorporate}`;

      const totalCount = `${acquiredTotal} / ${totalLeads}`;

      // =========================================================
      // TRASH COUNTS
      // =========================================================

      const totalTrash = trash_leads;

      // =========================================================
      // RETURN
      // =========================================================

      return {
        data: formattedData,

        lead_count: {
          online_count: onlineCount,
          classroom_count: classroomCount,
          corporate_count: corporateCount,
          total_count: totalCount,
          avg_lead_arrival_interval_seconds:
            todayRow.avg_lead_arrival_interval_seconds !== null &&
            todayRow.avg_lead_arrival_interval_seconds !== undefined
              ? Number(todayRow.avg_lead_arrival_interval_seconds)
              : null,
        },

        bucket: {
          live_leads,
          trash_leads,
        },

        trash_count: {
          total: totalTrash,
          hub: hubCount,
          chennai: chennaiCount,
          bangalore: bangaloreCount,
        },

        branch_counts,

        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateJunkValue: async (lead_ids, is_junk, reason, junk_by) => {
    try {
      // Build placeholders (?, ?, ?)
      const placeholders = lead_ids.map(() => "?").join(",");
      const [isExists] = await pool.query(
        `SELECT id FROM website_leads WHERE id IN (${placeholders})`,
        [...lead_ids],
      );

      if (isExists.length !== lead_ids.length) {
        const foundIds = isExists.map((r) => r.id);
        const missingIds = lead_ids.filter((id) => !foundIds.includes(id));
        throw new Error(`Invalid Id(s): ${missingIds.join(", ")}`);
      }

      const [result] = await pool.query(
        `UPDATE website_leads SET is_junk = ?, junk_reason = ?, junk_by = ? WHERE id IN (${placeholders})`,
        [is_junk, reason, junk_by, ...lead_ids],
      );

      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  moveToTrash: async (lead_ids) => {
    try {
      // Build placeholders (?, ?, ?)
      const placeholders = lead_ids.map(() => "?").join(",");
      const [isExists] = await pool.query(
        `SELECT id FROM website_leads WHERE id IN (${placeholders})`,
        [...lead_ids],
      );

      if (isExists.length !== lead_ids.length) {
        const foundIds = isExists.map((r) => r.id);
        const missingIds = lead_ids.filter((id) => !foundIds.includes(id));
        throw new Error(`Invalid Id(s): ${missingIds.join(", ")}`);
      }

      const [result] = await pool.query(
        `UPDATE website_leads SET is_deleted = 1 WHERE id IN (${placeholders})`,
        [...lead_ids],
      );

      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  assignLiveLead: async (
    user_id,
    lead_id,
    is_assigned,
    assigned_at,
    last_activity_at,
    is_converted = false,
  ) => {
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      // Get current lead details and lock the row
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
       FROM website_leads
       WHERE id = ?
       FOR UPDATE`,
        [lead_id],
      );

      if (rows.length === 0) {
        throw new Error("Invalid lead id");
      }

      const {
        assigned_to: currentAssigned,
        is_converted: currentIsConverted,
        is_expired: isExpired,
      } = rows[0];

      // --------------------------------------------------
      // 1. MOVE TO LEAD MASTER / MARK AS CONVERTED
      // --------------------------------------------------
      if (is_converted === true) {
        // Already converted
        if (currentIsConverted === 1) {
          throw new Error("Lead is already converted.");
        }

        // Only current assignee can convert the lead
        if (currentAssigned !== user_id) {
          throw new Error("Lead is not assigned to you.");
        }

        const [result] = await conn.query(
          `UPDATE website_leads
         SET
           is_converted = 1,
           assigned_at = NULL,
           last_activity_at = NULL
         WHERE id = ?
           AND assigned_to = ?
           AND is_converted = 0`,
          [lead_id, user_id],
        );

        if (result.affectedRows === 0) {
          throw new Error("Failed to convert lead.");
        }
      }

      // --------------------------------------------------
      // 2. ASSIGN / ACQUIRE LEAD
      // --------------------------------------------------
      else if (is_assigned === true) {
        // Converted lead can never be assigned again
        if (currentIsConverted === 1) {
          throw new Error("This lead has already been converted.");
        }

        // Already assigned and still active
        if (currentAssigned && !isExpired) {
          throw new Error("The lead has already been chosen by someone.");
        }

        // Assign / Reclaim expired lead
        const [result] = await conn.query(
          `UPDATE website_leads
         SET
           assigned_to = ?,
           assigned_at = ?,
           last_activity_at = ?
         WHERE id = ?
           AND is_converted = 0`,
          [user_id, assigned_at, last_activity_at, lead_id],
        );

        if (result.affectedRows === 0) {
          throw new Error("Failed to assign lead.");
        }
      }

      // --------------------------------------------------
      // 3. MANUAL RELEASE
      // --------------------------------------------------
      else if (is_assigned === false) {
        // Converted lead should not be released
        if (currentIsConverted === 1) {
          throw new Error("Converted lead cannot be released.");
        }

        // Release only by current assignee
        const [result] = await conn.query(
          `UPDATE website_leads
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
          throw new Error("Lead is not assigned to you.");
        }
      } else {
        throw new Error("Invalid lead action.");
      }

      await conn.commit();

      return {
        success: true,
        is_converted: is_converted === true,
      };
    } catch (error) {
      await conn.rollback();
      throw new Error(error.message);
    } finally {
      conn.release();
    }
  },

  updateLeadActivity: async (user_id, lead_id, last_activity_at) => {
    try {
      const [result] = await pool.query(
        `UPDATE website_leads
       SET last_activity_at = ?
       WHERE id = ?
         AND assigned_to = ?`,
        [last_activity_at, lead_id, user_id],
      );

      if (result.affectedRows === 0) {
        throw new Error("Lead is no longer assigned to you.");
      }

      return {
        success: true,
        message: "Lead activity updated successfully",
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getJunkLeads: async (
    name,
    phone,
    email,
    course,
    start_date,
    end_date,
    page,
    limit,
  ) => {
    try {
      const queryParams = [];
      const countParams = [];
      let getQuery = `SELECT
                        ROW_NUMBER() OVER(ORDER BY wl.created_date DESC) AS row_num,
                          wl.id,
                          wl.name,
                          wl.email,
                          wl.phone,
                          wl.course,
                          wl.comments,
                          wl.location,
                          wl.date,
                          wl.time,
                          wl.training,
                          wl.status,
                          wl.domain_origin,
                          wl.is_junk,
                          wl.junk_reason,
                          wl.junk_by,
                          u.user_name AS junk_by_user,
                          wl.is_deleted,
                          wl.created_date,
                          wl.lead_type,
                          wl.assigned_to,
                          wl.domain_origin
                      FROM
                          website_leads AS wl
                      LEFT JOIN users AS u ON
                        u.user_id = wl.junk_by
                      WHERE
                          wl.is_junk = 1 AND wl.is_deleted = 0`;

      let countQuery = `SELECT 
		COUNT(*) AS total 
	FROM
		website_leads AS wl
	LEFT JOIN users AS u ON
		u.user_id = wl.junk_by
	WHERE
    	wl.is_junk = 1 AND wl.is_deleted = 0`;

      if (name) {
        getQuery += ` AND name LIKE '%${name}%'`;
        countQuery += ` AND name LIKE '%${name}%'`;
      }

      if (email) {
        getQuery += ` AND email LIKE '%${email}%'`;
        countQuery += ` AND email LIKE '%${email}%'`;
      }

      if (phone) {
        getQuery += ` AND phone LIKE '%${phone}%'`;
        countQuery += ` AND phone LIKE '%${phone}%'`;
      }

      if (course) {
        getQuery += ` AND course LIKE '%${course}%'`;
        countQuery += ` AND course LIKE '%${course}%'`;
      }

      if (start_date && end_date) {
        getQuery += ` AND CAST(created_date AS DATE) BETWEEN ? AND ?`;
        countQuery += ` AND CAST(created_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(start_date, end_date);
        countParams.push(start_date, end_date);
      }

      // Get total count
      const [countResult] = await pool.query(countQuery, countParams);
      const total = countResult[0]?.total || 0;

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      getQuery += ` ORDER BY created_date DESC LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      const [result] = await pool.query(getQuery, queryParams);

      const formattedResult = result.map((item) => {
        const formatedDate = formatToBackendIST(item.created_date);

        return {
          ...item,
          created_date: formatedDate,
        };
      });

      return {
        data: formattedResult,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  manualAssign: async (
    user_id,
    assigned_by,
    lead_ids,
    is_assigned,
    assigned_date,
    is_reassigned,
  ) => {
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      if (!Array.isArray(lead_ids) || lead_ids.length === 0) {
        throw new Error("lead_ids must be a non-empty array");
      }

      // Lock all selected leads
      const [rows] = await conn.query(
        `SELECT id, assigned_to
       FROM website_leads
       WHERE id IN (?)
       FOR UPDATE`,
        [lead_ids],
      );

      if (rows.length !== lead_ids.length) {
        throw new Error("One or more lead IDs are invalid");
      }

      if (is_assigned === true) {
        // Check already assigned leads
        const alreadyAssigned = rows.filter((r) => r.assigned_to !== null);

        if (is_reassigned === true) {
          if (alreadyAssigned.length > 0) {
            throw new Error(
              `Some leads are already assigned: ${alreadyAssigned
                .map((l) => l.id)
                .join(", ")}`,
            );
          }
        }

        // Assign all
        const [result] = await conn.query(
          `UPDATE website_leads
         SET assigned_to = ?, assigned_by = ?, assigned_date = ?
         WHERE id IN (?)`,
          [user_id, assigned_by, assigned_date, lead_ids],
        );

        if (result.affectedRows !== lead_ids.length) {
          throw new Error("Failed to assign all leads");
        }
      } else if (is_assigned === false) {
        // Unassign all
        await conn.query(
          `UPDATE website_leads
         SET assigned_to = NULL, assigned_by = NULL, assigned_date = NULL
         WHERE id IN (?)`,
          [lead_ids],
        );
      }

      await conn.commit();
      return { success: true };
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  },

  getAssignedLeads: async (
    user_ids,
    page,
    limit,
    bucket = "All Shared",
    start_date,
    end_date,
    search_filter,
    source_type = "all",
    region = null,
    branch = null,
  ) => {
    try {
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;
      const normalizedSource = String(source_type || "all")
        .trim()
        .toLowerCase();
      const activeBucket = bucket || "All Shared";

      const hasUserFilter = Array.isArray(user_ids) && user_ids.length > 0;
      const userPlaceholders = hasUserFilter
        ? user_ids.map(() => "?").join(", ")
        : "";
      const searchValue = search_filter ? `%${search_filter}%` : null;
      const hasRegionBranchFilter = Boolean(region || branch);

      // Hierarchy / access SQL fragments
      const openAccessCond = hasUserFilter
        ? ` AND (l.assigned_branch_id IN (SELECT DISTINCT u_sub.branch_id FROM users AS u_sub WHERE u_sub.user_id IN (${userPlaceholders}) AND u_sub.branch_id IS NOT NULL) OR l.assigned_manager IN (${userPlaceholders}) OR l.branch_manager_id IN (${userPlaceholders}) OR l.user_id IN (${userPlaceholders}))`
        : "";
      const pushOpenAccessParams = (arr) => {
        if (hasUserFilter) {
          arr.push(...user_ids, ...user_ids, ...user_ids, ...user_ids);
        }
      };

      const assignedAccessCond = hasUserFilter
        ? ` AND l.assigned_to IN (${userPlaceholders})`
        : "";
      const pushAssignedAccessParams = (arr) => {
        if (hasUserFilter) {
          arr.push(...user_ids);
        }
      };

      const consignedAccessCond = hasUserFilter
        ? ` AND l.consigned_id IN (${userPlaceholders})`
        : "";
      const pushConsignedAccessParams = (arr) => {
        if (hasUserFilter) {
          arr.push(...user_ids);
        }
      };

      const allSharedAccessCond = hasUserFilter
        ? ` AND ((l.assigned_to IS NOT NULL AND (l.assigned_to IN (${userPlaceholders}) OR l.user_id IN (${userPlaceholders}) OR l.consigned_id IN (${userPlaceholders}))) OR (l.assigned_to IS NULL AND (l.assigned_branch_id IN (SELECT DISTINCT u_sub.branch_id FROM users AS u_sub WHERE u_sub.user_id IN (${userPlaceholders}) AND u_sub.branch_id IS NOT NULL) OR l.assigned_manager IN (${userPlaceholders}) OR l.branch_manager_id IN (${userPlaceholders}) OR l.user_id IN (${userPlaceholders}))))`
        : "";
      const pushAllSharedAccessParams = (arr) => {
        if (hasUserFilter) {
          arr.push(
            ...user_ids,
            ...user_ids,
            ...user_ids,
            ...user_ids,
            ...user_ids,
            ...user_ids,
            ...user_ids,
          );
        }
      };

      // 1. Live (website_leads) count query (grouped by branch for single-pass branch_counts)
      let countLiveQuery = `SELECT
                        wb.id AS user_branch_id,
                        wb.region_id AS user_region_id,
                        COUNT(*) AS total
                    FROM
                        website_leads AS l
                    LEFT JOIN users AS wu ON wu.user_id = l.assigned_to
                    LEFT JOIN branches AS wb ON wb.id = wu.branch_id
                    WHERE
                        l.status = 'Pending'
                        AND l.is_junk = 0
                        AND l.is_deleted = 0
                        AND l.assigned_by IS NOT NULL
                        AND l.assigned_to IS NOT NULL`;
      const countLiveQueryParams = [];

      if (searchValue) {
        countLiveQuery += `
        AND (
            l.name LIKE ?
            OR l.phone LIKE ?
            OR l.email LIKE ?
            OR l.course LIKE ?
        )`;
        countLiveQueryParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );
      }
      if (hasUserFilter) {
        countLiveQuery += ` AND l.assigned_to IN (${userPlaceholders})`;
        countLiveQueryParams.push(...user_ids);
      }
      if (start_date && end_date) {
        countLiveQuery += ` AND l.assigned_date >= ? AND l.assigned_date < DATE_ADD(?, INTERVAL 1 DAY)`;
        countLiveQueryParams.push(start_date, end_date);
      }
      countLiveQuery += ` GROUP BY wb.id, wb.region_id`;

      // 2. Single-pass conditional aggregation for Open, Assigned (lead_master), Taken, Consigned, All Shared (grouped by assigned_branch_id)
      const lmCountParams = [];
      pushOpenAccessParams(lmCountParams); // open_count
      pushAssignedAccessParams(lmCountParams); // assigned_lm_count
      pushAssignedAccessParams(lmCountParams); // taken_count
      pushConsignedAccessParams(lmCountParams); // consigned_count
      pushAllSharedAccessParams(lmCountParams); // all_shared_lm_count

      let lmSharedWhere = "";
      if (searchValue) {
        lmSharedWhere += `
        AND (
            l.name LIKE ?
            OR l.phone LIKE ?
            OR l.email LIKE ?
            OR t.name LIKE ?
        )`;
        lmCountParams.push(searchValue, searchValue, searchValue, searchValue);
      }
      if (start_date && end_date) {
        lmSharedWhere += ` AND l.re_assigned_date >= ? AND l.re_assigned_date < DATE_ADD(?, INTERVAL 1 DAY)`;
        lmCountParams.push(start_date, end_date);
      }

      const lmBucketCountsQuery = `
        SELECT
          COALESCE(l.assigned_branch_id, u_asg.branch_id, l.branch_id) AS user_branch_id,
          b.region_id AS user_region_id,
          IFNULL(SUM(CASE WHEN l.assigned_to IS NULL AND IFNULL(l.is_acknowledged, 0) = 0${openAccessCond} THEN 1 ELSE 0 END), 0) AS open_count,
          IFNULL(SUM(CASE WHEN l.assigned_to IS NOT NULL AND IFNULL(l.is_acknowledged, 0) = 0${assignedAccessCond} THEN 1 ELSE 0 END), 0) AS assigned_lm_count,
          IFNULL(SUM(CASE WHEN IFNULL(l.is_acknowledged, 0) = 1${assignedAccessCond} THEN 1 ELSE 0 END), 0) AS taken_count,
          IFNULL(SUM(CASE WHEN IFNULL(l.is_acknowledged, 0) = 1 AND l.consigned_id IS NOT NULL${consignedAccessCond} THEN 1 ELSE 0 END), 0) AS consigned_count,
          IFNULL(SUM(CASE WHEN 1 = 1${allSharedAccessCond} THEN 1 ELSE 0 END), 0) AS all_shared_lm_count
        FROM lead_master AS l
        ${searchValue ? "LEFT JOIN technologies AS t ON l.primary_course_id = t.id" : ""}
        LEFT JOIN users AS u_asg ON u_asg.user_id = l.assigned_to
        LEFT JOIN branches AS b ON b.id = COALESCE(l.assigned_branch_id, u_asg.branch_id, l.branch_id)
        WHERE l.is_reassigned = 1
        ${lmSharedWhere}
        GROUP BY COALESCE(l.assigned_branch_id, u_asg.branch_id, l.branch_id), b.region_id
      `;

      // 3. Build data query
      let dataPromise;
      const includesLiveLeads =
        activeBucket === "All Shared" || activeBucket === "Assigned";

      const buildLiveQuery = () => {
        let q = `SELECT
                        l.id,
                        l.name,
                        l.email,
                        l.phone,
                        l.course,
                        l.comments,
                        IFNULL(l.location, '') AS location,
                        l.date,
                        l.time,
                        l.training,
                        l.corporate_training,
                        l.status,
                        l.is_junk,
                        l.is_deleted,
                        l.assigned_date AS assigned_date_ist,
                        l.lead_type,
                        l.assigned_to,
                        u.user_name AS assigned_to_user,
                        u.view_user_id AS assigned_to_view_user_id,
                        ab.user_id AS assigned_by,
                        ab.user_name AS assigned_by_user,
                        ab.view_user_id AS assigned_by_view_user_id,
                        l.domain_origin,
                        1 AS lead_entry_type,
                        0 AS is_acknowledged,
                        wb.name AS assigned_branch_name,
                        wb.id AS assigned_branch_id,
                        wr.name AS assigned_region_name,
                        wr.id AS assigned_region_id,
                        0 AS is_self_assigned,
                        'Assigned' AS assignment_status,
                        NULL AS acknowledged_date,
                        NULL AS acknowledged_by_user,
                        0 AS converted,
                        NULL AS customer_id
                    FROM
                        website_leads AS l
                    LEFT JOIN users AS u ON
                        u.user_id = l.assigned_to
                    LEFT JOIN users AS ab ON
                        ab.id = l.assigned_by
                    LEFT JOIN branches AS wb ON
                        wb.id = u.branch_id
                    LEFT JOIN region AS wr ON
                        wr.id = wb.region_id
                    WHERE
                        l.status = 'Pending'
                        AND l.is_junk = 0
                        AND l.is_deleted = 0
                        AND l.assigned_by IS NOT NULL
                        AND l.assigned_to IS NOT NULL`;
        const p = [];
        if (region) {
          q += ` AND wr.id = ?`;
          p.push(region);
        }
        if (branch) {
          q += ` AND wb.id = ?`;
          p.push(branch);
        }
        if (searchValue) {
          q += `
        AND (
            l.name LIKE ?
            OR l.phone LIKE ?
            OR l.email LIKE ?
            OR l.course LIKE ?
        )`;
          p.push(searchValue, searchValue, searchValue, searchValue);
        }
        if (hasUserFilter) {
          q += ` AND l.assigned_to IN (${userPlaceholders})`;
          p.push(...user_ids);
        }
        if (start_date && end_date) {
          q += ` AND l.assigned_date >= ? AND l.assigned_date < DATE_ADD(?, INTERVAL 1 DAY)`;
          p.push(start_date, end_date);
        }
        return { query: q, params: p };
      };

      const buildLmQuery = () => {
        let q = `SELECT
                    l.id,
                    l.name,
                    l.email,
                    l.phone,
                    t.name AS course,
                    l.comments,
                    l.district AS location,
                    '' AS date,
                    '' AS time,
                    '' AS training,
                    '' AS corporate_training,
                    ls.name AS status,
                    0 AS is_junk,
                    0 AS is_deleted,
                    l.re_assigned_date AS assigned_date_ist,
                    lt.name AS lead_type,
                    l.assigned_to,
                    u.user_name AS assigned_to_user,
                    u.view_user_id AS assigned_to_view_user_id,
                    l.user_id AS assigned_by,
                    ab.user_name AS assigned_by_user,
                    ab.view_user_id AS assigned_by_view_user_id,
                    l.domain_origin,
                    0 AS lead_entry_type,
                    l.is_acknowledged,
                    b.name AS assigned_branch_name,
                    COALESCE(l.assigned_branch_id, u.branch_id, l.branch_id) AS assigned_branch_id,
                    r.name AS assigned_region_name,
                    r.id AS assigned_region_id,
                    l.is_self_assigned,
                    CASE
                      WHEN IFNULL(l.is_acknowledged, 0) = 1 THEN 'Taken'
                      WHEN l.assigned_to IS NOT NULL THEN 'Assigned'
                      ELSE 'Open'
                    END AS assignment_status,
                    l.acknowledged_date,
                    ack_u.user_name AS acknowledged_by_user,
                    CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END AS converted,
                    c.id AS customer_id
                FROM
                    lead_master AS l
                LEFT JOIN technologies AS t ON
                    l.primary_course_id = t.id
                LEFT JOIN lead_status AS ls ON
                    ls.id = l.lead_status_id
                LEFT JOIN lead_type AS lt ON
                    lt.id = l.lead_type_id
                LEFT JOIN users AS u ON
                    u.user_id = l.assigned_to
                LEFT JOIN users AS ab ON
                    ab.user_id = l.user_id
                LEFT JOIN users AS ack_u ON
                    ack_u.user_id = l.acknowledged_by
                LEFT JOIN branches AS b ON
                    b.id = COALESCE(l.assigned_branch_id, u.branch_id, l.branch_id)
                LEFT JOIN region AS r ON
                    r.id = b.region_id
                LEFT JOIN customers AS c ON
                    c.lead_id = l.id
                WHERE l.is_reassigned = 1`;
        const p = [];

        if (activeBucket === "Open") {
          q += ` AND l.assigned_to IS NULL AND IFNULL(l.is_acknowledged, 0) = 0${openAccessCond}`;
          pushOpenAccessParams(p);
        } else if (activeBucket === "Assigned") {
          q += ` AND l.assigned_to IS NOT NULL AND IFNULL(l.is_acknowledged, 0) = 0${assignedAccessCond}`;
          pushAssignedAccessParams(p);
        } else if (activeBucket === "Taken") {
          q += ` AND IFNULL(l.is_acknowledged, 0) = 1${assignedAccessCond}`;
          pushAssignedAccessParams(p);
        } else if (activeBucket === "Consigned") {
          q += ` AND IFNULL(l.is_acknowledged, 0) = 1 AND l.consigned_id IS NOT NULL${consignedAccessCond}`;
          pushConsignedAccessParams(p);
        } else {
          // All Shared
          q += allSharedAccessCond;
          pushAllSharedAccessParams(p);
        }

        if (region) {
          q += ` AND r.id = ?`;
          p.push(region);
        }
        if (branch) {
          q += ` AND COALESCE(l.assigned_branch_id, u.branch_id, l.branch_id) = ?`;
          p.push(branch);
        }
        if (searchValue) {
          q += `
        AND (
            l.name LIKE ?
            OR l.phone LIKE ?
            OR l.email LIKE ?
            OR t.name LIKE ?
        )`;
          p.push(searchValue, searchValue, searchValue, searchValue);
        }
        if (start_date && end_date) {
          q += ` AND l.re_assigned_date >= ? AND l.re_assigned_date < DATE_ADD(?, INTERVAL 1 DAY)`;
          p.push(start_date, end_date);
        }

        return { query: q, params: p };
      };

      const lmBuilt = buildLmQuery();

      if (includesLiveLeads) {
        const liveBuilt = buildLiveQuery();
        if (normalizedSource === "website_leads" || normalizedSource === "1") {
          dataPromise = pool.query(
            `${liveBuilt.query} ORDER BY assigned_date_ist DESC LIMIT ? OFFSET ?`,
            [...liveBuilt.params, limitNumber, offset],
          );
        } else if (
          normalizedSource === "lead_master" ||
          normalizedSource === "0"
        ) {
          dataPromise = pool.query(
            `${lmBuilt.query} ORDER BY assigned_date_ist DESC LIMIT ? OFFSET ?`,
            [...lmBuilt.params, limitNumber, offset],
          );
        } else {
          const innerLimit = limitNumber + offset;
          const combinedQuery = `
            SELECT * FROM (
              (${liveBuilt.query} ORDER BY l.assigned_date DESC LIMIT ?)
              UNION ALL
              (${lmBuilt.query} ORDER BY l.re_assigned_date DESC LIMIT ?)
            ) AS combined
            ORDER BY assigned_date_ist DESC
            LIMIT ? OFFSET ?
          `;
          dataPromise = pool.query(combinedQuery, [
            ...liveBuilt.params,
            innerLimit,
            ...lmBuilt.params,
            innerLimit,
            limitNumber,
            offset,
          ]);
        }
      } else {
        dataPromise = pool.query(
          `${lmBuilt.query} ORDER BY assigned_date_ist DESC LIMIT ? OFFSET ?`,
          [...lmBuilt.params, limitNumber, offset],
        );
      }

      // Overall (unfiltered by date) pending indicator queries: Open + Assigned
      let overallLivePendingQuery = `SELECT
                        COUNT(*) AS total
                    FROM
                        website_leads AS l
                    WHERE
                        l.status = 'Pending'
                        AND l.is_junk = 0
                        AND l.is_deleted = 0
                        AND l.assigned_by IS NOT NULL
                        AND l.assigned_to IS NOT NULL`;
      const overallLivePendingParams = [];
      if (hasUserFilter) {
        overallLivePendingQuery += ` AND l.assigned_to IN (${userPlaceholders})`;
        overallLivePendingParams.push(...user_ids);
      }

      const overallLmPendingParams = [];
      pushOpenAccessParams(overallLmPendingParams);
      pushAssignedAccessParams(overallLmPendingParams);
      const overallLmPendingQuery = `
        SELECT
          IFNULL(SUM(CASE WHEN l.assigned_to IS NULL AND IFNULL(l.is_acknowledged, 0) = 0${openAccessCond} THEN 1 ELSE 0 END), 0) AS overall_open_count,
          IFNULL(SUM(CASE WHEN l.assigned_to IS NOT NULL AND IFNULL(l.is_acknowledged, 0) = 0${assignedAccessCond} THEN 1 ELSE 0 END), 0) AS overall_assigned_lm_count
        FROM lead_master AS l
        WHERE l.is_reassigned = 1
      `;

      // 4. Execute counts + data query + branch catalog in parallel
      const [
        [liveCountRows],
        [lmBucketRows],
        [rows],
        [overallLiveRows],
        [overallLmRows],
        branchCatalog,
      ] = await Promise.all([
        pool.query(countLiveQuery, countLiveQueryParams),
        pool.query(lmBucketCountsQuery, lmCountParams),
        dataPromise,
        pool.query(overallLivePendingQuery, overallLivePendingParams),
        pool.query(overallLmPendingQuery, overallLmPendingParams),
        getBranchCatalog(),
      ]);

      const overall_open_count = Number(
        overallLmRows[0]?.overall_open_count || 0,
      );
      const overall_assigned_count =
        Number(overallLiveRows[0]?.total || 0) +
        Number(overallLmRows[0]?.overall_assigned_lm_count || 0);
      const overall_pending_count = overall_open_count + overall_assigned_count;

      const filterRegionId = region ? Number(region) : null;
      const filterBranchId = branch ? Number(branch) : null;

      let website_leads_count = 0;
      const liveBranchMap = new Map();
      (liveCountRows || []).forEach((row) => {
        const rowBranchId =
          row.user_branch_id != null ? Number(row.user_branch_id) : null;
        const rowRegionId =
          row.user_region_id != null ? Number(row.user_region_id) : null;
        const cnt = Number(row.total || 0);

        if (rowBranchId !== null) {
          liveBranchMap.set(
            rowBranchId,
            (liveBranchMap.get(rowBranchId) || 0) + cnt,
          );
        }

        const matchesRegion =
          filterRegionId === null || rowRegionId === filterRegionId;
        const matchesBranch =
          filterBranchId === null || rowBranchId === filterBranchId;

        if (matchesRegion && matchesBranch) {
          website_leads_count += cnt;
        }
      });

      let open_count = 0;
      let assigned_lm_count = 0;
      let taken_count = 0;
      let consigned_count = 0;
      let all_shared_lm_count = 0;
      const lmBranchMap = new Map();

      (lmBucketRows || []).forEach((row) => {
        const rowBranchId =
          row.user_branch_id != null ? Number(row.user_branch_id) : null;
        const rowRegionId =
          row.user_region_id != null ? Number(row.user_region_id) : null;
        const openCnt = Number(row.open_count || 0);
        const assignedLmCnt = Number(row.assigned_lm_count || 0);
        const takenCnt = Number(row.taken_count || 0);
        const consignedCnt = Number(row.consigned_count || 0);
        const allSharedLmCnt = Number(row.all_shared_lm_count || 0);

        if (rowBranchId !== null) {
          const prev = lmBranchMap.get(rowBranchId) || {
            open: 0,
            assigned_lm: 0,
            taken: 0,
            consigned: 0,
            all_shared_lm: 0,
          };
          lmBranchMap.set(rowBranchId, {
            open: prev.open + openCnt,
            assigned_lm: prev.assigned_lm + assignedLmCnt,
            taken: prev.taken + takenCnt,
            consigned: prev.consigned + consignedCnt,
            all_shared_lm: prev.all_shared_lm + allSharedLmCnt,
          });
        }

        const matchesRegion =
          filterRegionId === null || rowRegionId === filterRegionId;
        const matchesBranch =
          filterBranchId === null || rowBranchId === filterBranchId;

        if (matchesRegion && matchesBranch) {
          open_count += openCnt;
          assigned_lm_count += assignedLmCnt;
          taken_count += takenCnt;
          consigned_count += consignedCnt;
          all_shared_lm_count += allSharedLmCnt;
        }
      });

      const branchCountMap = new Map();
      const allBranchIds = new Set([
        ...liveBranchMap.keys(),
        ...lmBranchMap.keys(),
      ]);
      allBranchIds.forEach((bId) => {
        const liveCnt = liveBranchMap.get(bId) || 0;
        const lm = lmBranchMap.get(bId) || {
          open: 0,
          assigned_lm: 0,
          taken: 0,
          consigned: 0,
          all_shared_lm: 0,
        };

        let cnt = 0;
        if (activeBucket === "Open") {
          cnt = lm.open;
        } else if (activeBucket === "Taken") {
          cnt = lm.taken;
        } else if (activeBucket === "Consigned") {
          cnt = lm.consigned;
        } else if (activeBucket === "Assigned") {
          if (
            normalizedSource === "website_leads" ||
            normalizedSource === "1"
          ) {
            cnt = liveCnt;
          } else if (
            normalizedSource === "lead_master" ||
            normalizedSource === "0"
          ) {
            cnt = lm.assigned_lm;
          } else {
            cnt = liveCnt + lm.assigned_lm;
          }
        } else {
          // All Shared
          if (
            normalizedSource === "website_leads" ||
            normalizedSource === "1"
          ) {
            cnt = liveCnt;
          } else if (
            normalizedSource === "lead_master" ||
            normalizedSource === "0"
          ) {
            cnt = lm.all_shared_lm;
          } else {
            cnt = liveCnt + lm.all_shared_lm;
          }
        }
        branchCountMap.set(bId, cnt);
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region,
      );

      const assigned_count = website_leads_count + assigned_lm_count;
      const all_shared_count = website_leads_count + all_shared_lm_count;
      const lead_master_count =
        activeBucket === "All Shared"
          ? all_shared_lm_count
          : activeBucket === "Open"
            ? open_count
            : activeBucket === "Taken"
              ? taken_count
              : activeBucket === "Consigned"
                ? consigned_count
                : assigned_lm_count;

      let total_count;
      if (activeBucket === "Open") {
        total_count = open_count;
      } else if (activeBucket === "Taken") {
        total_count = taken_count;
      } else if (activeBucket === "Consigned") {
        total_count = consigned_count;
      } else if (activeBucket === "Assigned") {
        if (normalizedSource === "website_leads" || normalizedSource === "1") {
          total_count = website_leads_count;
        } else if (
          normalizedSource === "lead_master" ||
          normalizedSource === "0"
        ) {
          total_count = assigned_lm_count;
        } else {
          total_count = assigned_count;
        }
      } else {
        // All Shared
        if (normalizedSource === "website_leads" || normalizedSource === "1") {
          total_count = website_leads_count;
        } else if (
          normalizedSource === "lead_master" ||
          normalizedSource === "0"
        ) {
          total_count = all_shared_lm_count;
        } else {
          total_count = all_shared_count;
        }
      }

      const formattedData = rows.map((item) => ({
        ...item,
        created_date:
          item.assigned_date_ist || item.date || item.created_date_ist || "",
      }));

      return {
        all_shared: all_shared_count,
        open: open_count,
        assigned: assigned_count,
        taken: taken_count,
        website_leads_count,
        lead_master_count,
        awaiting: assigned_count,
        reassigned: 0,
        consigned: consigned_count,
        overall_open_count,
        overall_assigned_count,
        overall_pending_count,
        branch_counts,
        data: formattedData,
        pagination: {
          total: parseInt(total_count, 10),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total_count / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateLeadStatus: async (lead_id) => {
    try {
      const [isLeadExists] = await pool.query(
        `SELECT * FROM website_leads WHERE id = ?`,
        [lead_id],
      );

      if (isLeadExists.length <= 0) throw new Error("Invalid Id");

      const [result] = await pool.query(
        `UPDATE website_leads SET status = 'Converted' WHERE id = ?`,
        [lead_id],
      );

      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  leadReEntry: async (
    lead_ids,
    assign_date,
    next_follow_up_date,
    assigned_to,
    updated_by,
    next_followup_time,
    today_followup_date,
    is_branch_changed,
    assigned_manager,
    branch_manager_id,
    assigned_branch_id,
    only_if_open = false,
  ) => {
    try {
      let affectedRows = 0;
      const ids = Array.isArray(lead_ids) ? lead_ids : [lead_ids];

      for (const lead_id of ids) {
        const [isExists] = await pool.query(
          `SELECT id, assigned_to, is_acknowledged, IFNULL(assigned_count, 0) AS assigned_count FROM lead_master WHERE id = ?`,
          [lead_id],
        );

        if (isExists.length <= 0) continue;

        if (
          only_if_open &&
          (isExists[0].assigned_to !== null ||
            isExists[0].is_acknowledged === 1)
        ) {
          throw new Error("The lead is already picked");
        }

        let assignedCount = isExists[0].assigned_count;
        assignedCount++;

        if (is_branch_changed === null) {
          let query = `UPDATE lead_master SET re_assigned_date = ?, is_reassigned = 1, assigned_to = ?, assigned_count = ?`;
          const params = [assign_date, assigned_to, assignedCount];

          if (next_follow_up_date) {
            query += `, next_follow_up_date = ?`;
            params.push(next_follow_up_date);
          }

          query += ` WHERE id = ?`;
          params.push(lead_id);

          const [result] = await pool.query(query, params);

          affectedRows += result.affectedRows;

          await pool.query(
            `INSERT INTO lead_track(lead_id, lead_status, status_date, updated_by)
            VALUES(?,?,?,?)`,
            [lead_id, `Re-Assigned to ${assigned_to}`, assign_date, updated_by],
          );

          if (next_follow_up_date) {
            const [getFollowup] = await pool.query(
              `SELECT id FROM lead_follow_up_history WHERE lead_id = ? ORDER BY id DESC LIMIT 1`,
              [lead_id],
            );

            const [getLeadAction] = await pool.query(
              `SELECT id, name FROM lead_action WHERE name = 'Highly Interested' AND is_active = 1`,
            );

            if (getFollowup.length > 0) {
              const [updateFollowUp] = await pool.query(
                `UPDATE lead_follow_up_history SET updated_by = ?, comments = ?, updated_date = ?, is_updated = 1, lead_action_id = ? WHERE id = ?`,
                [
                  updated_by,
                  "Lead re-entry",
                  assign_date,
                  getLeadAction[0].id,
                  getFollowup[0].id,
                ],
              );

              affectedRows += updateFollowUp.affectedRows;
            }

            const [next_follow_up] = await pool.query(
              `INSERT INTO lead_follow_up_history(
              lead_id,
              next_follow_up_date,
              next_followup_time,
              today_followup_date
          )
          VALUES(?, ?, ?, ?)`,
              [
                lead_id,
                next_follow_up_date,
                next_followup_time,
                today_followup_date,
              ],
            );
            affectedRows += next_follow_up.affectedRows;
          }

          affectedRows += affectedRows;
        } else {
          if (is_branch_changed === 0) {
            const [result] = await pool.query(
              `UPDATE lead_master SET assigned_to = ?, is_acknowledged = 0, is_reassigned = 1, re_assigned_date = ?, assigned_branch_id = ?, assigned_count = ? WHERE id = ?`,
              [
                assigned_to,
                assign_date,
                assigned_branch_id,
                assignedCount,
                lead_id,
              ],
            );

            affectedRows += result.affectedRows;

            await pool.query(
              `INSERT INTO lead_track(lead_id, lead_status, status_date, updated_by)
            VALUES(?,?,?,?)`,
              [
                lead_id,
                `Re-Assigned to new sales person - ${assigned_to}`,
                assign_date,
                updated_by,
              ],
            );
          } else {
            const [result] = await pool.query(
              `UPDATE lead_master SET assigned_to = ?, assigned_manager = ?, branch_manager_id = ?, is_acknowledged = 0, is_reassigned = 1, re_assigned_date = ?, assigned_branch_id = ?, assigned_count = ? WHERE id = ?`,
              [
                assigned_to || null,
                assigned_manager,
                branch_manager_id,
                assign_date,
                assigned_branch_id,
                assignedCount,
                lead_id,
              ],
            );

            affectedRows += result.affectedRows;

            await pool.query(
              `INSERT INTO lead_track(lead_id, lead_status, status_date, updated_by)
            VALUES(?,?,?,?)`,
              [
                lead_id,
                `Lead changed to another branch and assigned to ${assigned_manager}`,
                assign_date,
                updated_by,
              ],
            );
          }
        }
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getWebsiteLeadCount: async () => {
    try {
      const [result] = await pool.query(
        `SELECT COUNT(*) AS total_leads FROM website_leads WHERE is_junk = 0 AND is_deleted = 0 AND assigned_to IS NULL`,
      );
      return result[0].total_leads;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadsV1: async (
    search_filter,
    start_date,
    end_date,
    lead_status_id,
    user_ids,
    page,
    limit,
    lead_type,
    bucket,
    lead_action,
    sub_source_id,
    domain,
    region,
    preferred_mode,
    branch,
  ) => {
    try {
      const hasDateRange = Boolean(start_date && end_date);
      const hasUserArray = Array.isArray(user_ids) && user_ids.length > 0;
      const hasSingleUser = Boolean(user_ids && !Array.isArray(user_ids));
      const filterUsersOnMain =
        (hasUserArray && bucket !== "Open Leads") || hasSingleUser;
      const filterUsersOnBucket = hasUserArray || hasSingleUser;

      const userPlaceholders = hasUserArray
        ? user_ids.map(() => "?").join(", ")
        : "";
      const userConditionMain = hasUserArray
        ? ` AND l.assigned_to IN (${userPlaceholders}) AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`
        : hasSingleUser
          ? ` AND l.assigned_to = ? AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`
          : "";
      const pushUserParams = (arr) => {
        if (hasUserArray) arr.push(...user_ids);
        else if (hasSingleUser) arr.push(user_ids);
      };

      const actionStr = lead_action
        ? lead_action.toLowerCase().replace(/_/g, " ")
        : "";

      const needsBranchJoin = Boolean(region || branch);
      const needsCourseJoin = Boolean(search_filter);

      const getBranchJoins = (needed) =>
        needed
          ? `
                    LEFT JOIN users AS au ON au.user_id = l.assigned_to
                    LEFT JOIN branches AS aub ON aub.id = au.branch_id
                    LEFT JOIN region AS aur ON aur.id = aub.region_id`
          : "";
      const getCourseJoin = (needed) =>
        needed
          ? `
                    LEFT JOIN technologies AS pt ON pt.id = l.primary_course_id`
          : "";

      // Common filter builder shared across main, count, bucket, and open leads queries
      const appendCommonFilters = (
        whereParts,
        params,
        {
          includeUser,
          includeDomain,
          includeRegionBranch = true,
          includeLeadStatus = true,
          useLatestFollowupTemp = false,
          userConditionOverride,
        } = {},
      ) => {
        if (includeRegionBranch && region) {
          whereParts.push(` AND aur.id = ?`);
          params.push(region);
        }
        if (preferred_mode) {
          whereParts.push(` AND l.preferred_mode = ?`);
          params.push(preferred_mode);
        }
        if (includeRegionBranch && branch) {
          whereParts.push(` AND aub.id = ?`);
          params.push(branch);
        }
        if (includeUser) {
          const cond = userConditionOverride ?? userConditionMain;
          if (cond) {
            whereParts.push(cond);
            pushUserParams(params);
          }
        }
        if (search_filter) {
          whereParts.push(`
        AND (
            l.name LIKE ?
            OR l.phone LIKE ?
            OR l.email LIKE ?
            OR pt.name LIKE ?
        )`);
          const searchValue = `%${search_filter}%`;
          params.push(searchValue, searchValue, searchValue, searchValue);
        }
        if (lead_type) {
          whereParts.push(` AND l.lead_type_id = ?`);
          params.push(lead_type);
        }
        if (includeDomain && domain) {
          whereParts.push(` AND l.domain_origin LIKE ?`);
          params.push(`%${domain}%`);
        }
        if (sub_source_id) {
          whereParts.push(` AND l.lead_sub_source = ?`);
          params.push(sub_source_id);
        }
        if (includeLeadStatus && lead_status_id) {
          whereParts.push(
            useLatestFollowupTemp
              ? ` AND COALESCE(luh.lead_status_id, l.lead_status_id) = ?`
              : ` AND l.lead_status_id = ?`,
          );
          params.push(lead_status_id);
        }
      };

      // Build main/count bucket conditions and exact join dependencies
      let mainBucketWhere = "";
      const mainBucketParams = [];
      let mainNeedsCustomers = false;
      let mainNeedsLeadStatus = false;
      let mainNeedsLatestFollowup = false; // lh (max_id)
      let mainNeedsExistsFollowup = false; // EXISTS on lfh (faster than GROUP BY when only lh.id IS NOT NULL needed)
      let mainNeedsUpdatedFollowup = false; // luh (max_updated_id)
      let mainNeedsCommStatus = false; // cm
      let mainNeedsContactMode = false; // cm1
      let mainNeedsAction = false; // ula

      if (bucket === "Valid Leads") {
        mainNeedsLeadStatus = true;
        if (actionStr === "junk") {
          mainBucketWhere += ` AND ls.name = 'Dormant'`;
        } else if (actionStr === "need screening") {
          mainNeedsUpdatedFollowup = true;
          mainNeedsContactMode = true;
          mainBucketWhere += ` AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name = 'Data Incorrect' OR l.primary_course_id IS NULL OR l.lead_type_id IS NULL)`;
        } else {
          mainBucketWhere += ` AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)`;
        }
      } else if (bucket === "Eligible Leads") {
        mainNeedsUpdatedFollowup = true;
        mainNeedsContactMode = true;
        mainBucketWhere += ` AND (cm1.name IS NULL OR cm1.name NOT IN ('Data Incorrect')) AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL`;
        if (actionStr === "communicated") {
          mainNeedsLeadStatus = true;
          mainNeedsCommStatus = true;
          mainBucketWhere += ` AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm.name = 'Communicated' OR cm.name IS NULL)`;
        } else if (actionStr === "not communicated") {
          mainNeedsLeadStatus = true;
          mainNeedsCommStatus = true;
          mainBucketWhere += ` AND (ls.name = 'Dormant' OR l.lead_status_id IS NULL) AND (cm.name = 'Not Communicated' OR cm.name IS NULL) AND (cm1.name IS NULL OR cm1.name != 'Data Correct But No Response')`;
        } else if (
          actionStr === "data correct but no response" ||
          actionStr === "no response"
        ) {
          mainNeedsCommStatus = true;
          mainBucketWhere += ` AND (cm.name = 'Not Communicated' OR cm.name IS NULL) AND cm1.name = 'Data Correct But No Response'`;
        }
      } else if (bucket === "Followup Leads") {
        mainNeedsLatestFollowup = true;
        mainNeedsCustomers = true;
        mainBucketWhere += ` AND lh.is_updated = 0 AND c.id IS NULL`;
      } else if (bucket === "Interested Leads") {
        mainNeedsExistsFollowup = true;
        mainBucketWhere += ` AND EXISTS (SELECT 1 FROM lead_follow_up_history AS lfh_ex WHERE lfh_ex.lead_id = l.id)`;
      } else if (bucket === "Joinings") {
        mainNeedsCustomers = true;
        mainBucketWhere += ` AND c.id IS NOT NULL`;
      } else if (bucket === "Communication") {
        mainNeedsUpdatedFollowup = true;
        mainNeedsCommStatus = true;
        mainBucketWhere += ` AND (luh.communication_status = 1 OR cm.name = 'Communicated')`;
        if (actionStr && actionStr !== "all") {
          mainNeedsContactMode = true;
          if (actionStr === "phone") {
            mainBucketWhere += ` AND (luh.contact_mode = 1 OR LOWER(cm1.name) IN ('phone call', 'phone', 'call'))`;
          } else if (actionStr === "whatsapp") {
            mainBucketWhere += ` AND (luh.contact_mode = 2 OR LOWER(cm1.name) = 'whatsapp')`;
          } else if (actionStr === "direct") {
            mainBucketWhere += ` AND (luh.contact_mode = 7 OR LOWER(cm1.name) = 'direct')`;
          }
        }
      } else if (bucket === "Not Communication") {
        mainNeedsUpdatedFollowup = true;
        mainNeedsCommStatus = true;
        mainBucketWhere += ` AND (luh.communication_status = 2 OR cm.name = 'Not Communicated')`;
        if (actionStr && actionStr !== "all") {
          mainNeedsContactMode = true;
          if (actionStr === "ringing") {
            mainBucketWhere += ` AND (luh.contact_mode = 5 OR LOWER(cm1.name) IN ('rnr', 'ringing', 'rnr/ringing'))`;
          } else if (actionStr === "switched off") {
            mainBucketWhere += ` AND (luh.contact_mode = 8 OR LOWER(cm1.name) = 'switched off')`;
          } else if (actionStr === "busy") {
            mainBucketWhere += ` AND (luh.contact_mode = 9 OR LOWER(cm1.name) = 'busy')`;
          } else if (actionStr === "call back") {
            mainBucketWhere += ` AND (luh.contact_mode = 10 OR LOWER(cm1.name) = 'call back')`;
          } else if (actionStr === "data incorrect") {
            mainBucketWhere += ` AND (luh.contact_mode = 6 OR LOWER(cm1.name) = 'data incorrect')`;
          }
        }
      } else if (bucket === "Open Leads") {
        mainNeedsCustomers = true;
        const missedFollowupCond = `(l.next_follow_up_date IS NOT NULL AND DATEDIFF(CURDATE(), DATE(l.next_follow_up_date)) >= 3)`;
        const expectedJoiningNotTouchedCond = `(l.expected_join_date IS NOT NULL AND DATE(l.expected_join_date) < CURDATE() AND NOT EXISTS (SELECT 1 FROM lead_follow_up_history AS lfh_ej WHERE lfh_ej.lead_id = l.id AND lfh_ej.is_updated = 1 AND DATE(lfh_ej.updated_date) >= DATE(l.expected_join_date)))`;

        if (actionStr === "missed followup") {
          mainBucketWhere += ` AND ${missedFollowupCond} AND c.id IS NULL AND IFNULL(l.is_self_assigned, 0) = 0`;
        } else if (actionStr === "expected joining not touched") {
          mainBucketWhere += ` AND ${expectedJoiningNotTouchedCond} AND c.id IS NULL AND IFNULL(l.is_self_assigned, 0) = 0`;
        } else {
          mainBucketWhere += ` AND (${missedFollowupCond} OR ${expectedJoiningNotTouchedCond}) AND c.id IS NULL AND IFNULL(l.is_self_assigned, 0) = 0`;
        }
      }

      if (actionStr) {
        if (bucket === "Interested Leads") {
          mainNeedsLeadStatus = true;
          mainBucketWhere += ` AND LOWER(ls.name) = ?`;
          mainBucketParams.push(actionStr);
        } else if (bucket === "Followup Leads") {
          mainNeedsUpdatedFollowup = true;
          mainNeedsAction = true;
          mainBucketWhere += ` AND LOWER(ula.name) = ?`;
          mainBucketParams.push(actionStr);
        }
      }

      // Build scoped max_lh helper for Created-date / User-scoped queries
      const buildScopedMaxLhJoin = (needsCreatedScope, scopeUser) => {
        const innerWhere = [];
        const innerParams = [];
        if (needsCreatedScope && hasDateRange) {
          innerWhere.push(
            `lm.created_date >= ? AND lm.created_date < DATE_ADD(?, INTERVAL 1 DAY)`,
          );
          innerParams.push(start_date, end_date);
        }
        if (scopeUser) {
          if (hasUserArray) {
            innerWhere.push(`lm.assigned_to IN (${userPlaceholders})`);
            innerParams.push(...user_ids);
          } else if (hasSingleUser) {
            innerWhere.push(`lm.assigned_to = ?`);
            innerParams.push(user_ids);
          }
        }
        const lmJoin =
          innerWhere.length > 0
            ? `INNER JOIN lead_master AS lm ON lm.id = lfh.lead_id WHERE ${innerWhere.join(" AND ")}`
            : "";
        return {
          sql: `
                    LEFT JOIN (
                      SELECT lfh.lead_id,
                             MAX(lfh.id) AS max_id,
                             MAX(CASE WHEN lfh.is_updated = 1 THEN lfh.id END) AS max_updated_id
                      FROM lead_follow_up_history AS lfh
                      ${lmJoin}
                      GROUP BY lfh.lead_id
                    ) AS max_lh ON max_lh.lead_id = l.id`,
          params: innerParams,
        };
      };

      const buildMainQueryAndCount = () => {
        const pageNumber = parseInt(page, 10) || 1;
        const limitNumber = parseInt(limit, 10) || 10;
        const offset = (pageNumber - 1) * limitNumber;
        const usePagination = Boolean(page && limit);

        // Special fast path for Followup Leads: drive directly from lead_follow_up_history
        if (bucket === "Followup Leads") {
          const countParams = [];
          const idParams = [];

          const buildFollowupFrom = (includeActionOrderOrFilter, params) => {
            let fromSql = `
                    FROM lead_follow_up_history AS lh
                    INNER JOIN lead_master AS l ON l.id = lh.lead_id
                    LEFT JOIN customers AS c ON c.lead_id = l.id`;
            if (needsBranchJoin) fromSql += getBranchJoins(true);
            if (needsCourseJoin) fromSql += getCourseJoin(true);
            if (includeActionOrderOrFilter || actionStr) {
              fromSql += `
                    LEFT JOIN lead_follow_up_history AS luh ON luh.id = (
                      SELECT MAX(lfh_u.id)
                      FROM lead_follow_up_history AS lfh_u
                      WHERE lfh_u.lead_id = l.id AND lfh_u.is_updated = 1
                    )`;
              if (actionStr) {
                fromSql += `
                    LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id`;
              }
            }
            const whereParts = [
              `WHERE lh.is_updated = 0`,
              ` AND NOT EXISTS (SELECT 1 FROM lead_follow_up_history AS newer WHERE newer.lead_id = lh.lead_id AND newer.id > lh.id)`,
              ` AND c.id IS NULL`,
            ];
            appendCommonFilters(whereParts, params, {
              includeUser: filterUsersOnMain,
              includeDomain: true,
            });
            if (actionStr) {
              whereParts.push(` AND LOWER(ula.name) = ?`);
              params.push(actionStr);
            }
            if (hasDateRange) {
              whereParts.push(` AND (
                      lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)
                      OR lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY)
                    )`);
              params.push(start_date, end_date, start_date, end_date);
            }
            return `${fromSql}\n${whereParts.join("")}`;
          };

          const countSql = `SELECT COUNT(*) AS total, ROUND(AVG(l.lead_score)) AS avg_lead_score ${buildFollowupFrom(false, countParams)}`;
          let idsSql = `SELECT l.id ${buildFollowupFrom(true, idParams)} ORDER BY luh.next_follow_up_date ASC`;
          if (usePagination) {
            idsSql += ` LIMIT ? OFFSET ?`;
            idParams.push(limitNumber, offset);
          }
          return {
            countSql,
            countParams,
            idsSql,
            idParams,
            isFollowupOrder: true,
          };
        }

        // Standard buckets / Default: build minimal FROM for count & page-ID queries
        const buildStandardFilterSql = (params) => {
          const scopeMaxLh = buildScopedMaxLhJoin(
            hasDateRange,
            filterUsersOnMain,
          );
          let fromSql = `FROM lead_master AS l`;
          if (needsBranchJoin) fromSql += getBranchJoins(true);
          if (needsCourseJoin) fromSql += getCourseJoin(true);
          if (mainNeedsCustomers) {
            fromSql += ` LEFT JOIN customers AS c ON c.lead_id = l.id`;
          }
          if (mainNeedsLeadStatus) {
            fromSql += ` LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id`;
          }
          if (mainNeedsUpdatedFollowup || Boolean(lead_status_id)) {
            // Note: valid/eligible/communication/temp filters use max_updated_id (latest completed follow-up)
            fromSql += scopeMaxLh.sql;
            params.push(...scopeMaxLh.params);
            fromSql += `
                    LEFT JOIN lead_follow_up_history AS luh ON luh.id = max_lh.max_updated_id
                    LEFT JOIN communication_master AS cm_full ON cm_full.id = luh.communication_status
                    LEFT JOIN contact_mode AS cm1_full ON cm1_full.id = luh.contact_mode
                    LEFT JOIN users AS uu_full ON uu_full.user_id = luh.updated_by`;
            if (mainNeedsCommStatus) {
              fromSql += ` LEFT JOIN communication_master AS cm ON luh.communication_status = cm.id`;
            }
            if (mainNeedsContactMode) {
              fromSql += ` LEFT JOIN contact_mode AS cm1 ON luh.contact_mode = cm1.id`;
            }
            if (mainNeedsAction) {
              fromSql += ` LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id`;
            }
          }

          const whereParts = [`WHERE 1 = 1`];
          if (mainBucketWhere) {
            whereParts.push(mainBucketWhere);
            params.push(...mainBucketParams);
          }
          appendCommonFilters(whereParts, params, {
            includeUser: filterUsersOnMain,
            includeDomain: true,
            useLatestFollowupTemp: true,
          });
          if (hasDateRange) {
            whereParts.push(
              ` AND l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)`,
            );
            params.push(start_date, end_date);
          }
          return `${fromSql}\n${whereParts.join("")}`;
        };

        const countParams = [];
        const idParams = [];
        const countSql = `SELECT COUNT(*) AS total, ROUND(AVG(l.lead_score)) AS avg_lead_score ${buildStandardFilterSql(countParams)}`;
        let idsSql = `SELECT l.id ${buildStandardFilterSql(idParams)} ORDER BY l.created_date DESC`;
        if (usePagination) {
          idsSql += ` LIMIT ? OFFSET ?`;
          idParams.push(limitNumber, offset);
        }
        return {
          countSql,
          countParams,
          idsSql,
          idParams,
          isFollowupOrder: false,
        };
      };

      const fetchFullLeadDetails = async (leadIds) => {
        if (!leadIds || leadIds.length === 0) return [];
        const idPlaceholders = leadIds.map(() => "?").join(", ");
        const detailSql = `SELECT
                        l.id,
                        l.user_id,
                        u.user_name,
                        u.view_user_id,
                        l.assigned_to AS lead_assigned_to_id,
                        au.user_name AS lead_assigned_to_name,
                        au.view_user_id as lead_assigned_to_view_user_id,
                        l.name,
                        l.phone_code,
                        l.phone,
                        l.whatsapp_phone_code,
                        l.whatsapp,
                        l.email,
                        l.country,
                        l.state,
                        l.domain_origin,
                        l.district AS area_id,
                        a.name AS district,
                        l.primary_course_id,
                        pt.name AS primary_course,
                        l.primary_fees,
                        l.price_category,
                        l.secondary_course_id,
                        st.name AS secondary_course,
                        l.secondary_fees,
                        l.lead_type_id,
                        lt.name AS lead_type,
                        COALESCE(luh.lead_status_id, l.lead_status_id) AS lead_status_id,
                        ls.name AS lead_status,
                        l.next_follow_up_date,
                        l.expected_join_date,
                        l.branch_id,
                        b.name AS branch_name,
                        aub.name as 'place_of_sale_name',
                        l.batch_track_id,
                        bt.name AS batch_track,
                        COALESCE(NULLIF(luh.comments, ''), l.comments) AS comments,
                        l.created_date,
                        CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END AS is_customer_reg,
                        c.id AS customer_id,
                        r.name AS region_name,
                        r.id AS region_id,
                        lh.id AS lead_history_id,
                        lh.lead_action_id,
                        ula.name AS lead_action_name,
                        l.re_assigned_date,
                        l.is_reassigned,
                        l.lead_score,
                        l.assigned_manager,
                        m.user_name AS assigned_regional_manager,
                        m.view_user_id as assigned_regional_manager_view_user_id,
                        l.branch_manager_id,
                        bm.user_name AS assigned_branch_manager,
                        bm.view_user_id as assigned_branch_manager_view_user_id,
                        l.lead_sub_source,
                        lss.sub_category AS lead_sub_source_name,
                        l.referral_name,
                        rn.user_name AS referral_user_name,
                        rn.view_user_id as referral_name_view_user_id,
                        l.preferred_mode,
                        cmo.name AS preferred_mode_name,
                        l.preferred_batch,
                        ba.name AS preferred_batch_name,
                        l.counsel,
                        l.counsel_type,
                        l.preferred_branch_id,
                        COALESCE(l.lead_score, lsm.total_score) AS lead_score,
                        IFNULL(max_lh.completed_followup_count, 0) AS completed_followup_count,
                        l.assigned_branch_id,
                        luh.communication_status,
                        cm_full.name AS communication_status_name,
                        luh.contact_mode,
                        cm1_full.name AS contact_mode_name,
                        luh.updated_by,
                        uu_full.user_name AS updated_by_name,
                        luh.updated_date
                    FROM lead_master AS l
                    LEFT JOIN lead_score_master AS lsm ON lsm.lead_id = l.id
                    LEFT JOIN users AS u ON u.user_id = l.user_id
                    LEFT JOIN users AS au ON au.user_id = l.assigned_to
                    LEFT JOIN branches AS aub ON aub.id = au.branch_id
                    LEFT JOIN technologies AS pt ON pt.id = l.primary_course_id
                    LEFT JOIN technologies AS st ON st.id = l.secondary_course_id
                    LEFT JOIN lead_type AS lt ON lt.id = l.lead_type_id
                    LEFT JOIN region AS r ON r.id = l.region_id
                    LEFT JOIN branches AS b ON b.id = l.branch_id
                    LEFT JOIN batch_track AS bt ON bt.id = l.batch_track_id
                    LEFT JOIN customers AS c ON c.lead_id = l.id
                    LEFT JOIN areas AS a ON a.id = l.district
                    LEFT JOIN (
                      SELECT lead_id,
                             MAX(id) AS max_id,
                             MAX(CASE WHEN is_updated = 1 THEN id END) AS max_updated_id,
                             SUM(CASE WHEN is_updated = 1 THEN 1 ELSE 0 END) AS completed_followup_count
                      FROM lead_follow_up_history
                      WHERE lead_id IN (${idPlaceholders})
                      GROUP BY lead_id
                    ) AS max_lh ON max_lh.lead_id = l.id
                    LEFT JOIN lead_follow_up_history AS lh ON lh.id = max_lh.max_id
                    LEFT JOIN lead_follow_up_history AS luh ON luh.id = max_lh.max_updated_id
                    LEFT JOIN communication_master AS cm_full ON cm_full.id = luh.communication_status
                    LEFT JOIN contact_mode AS cm1_full ON cm1_full.id = luh.contact_mode
                    LEFT JOIN users AS uu_full ON uu_full.user_id = luh.updated_by
                    LEFT JOIN lead_status AS ls ON ls.id = COALESCE(luh.lead_status_id, l.lead_status_id)
                    LEFT JOIN lead_action AS ula ON luh.lead_action_id = ula.id
                    LEFT JOIN users AS m ON m.user_id = l.assigned_manager
                    LEFT JOIN users AS bm ON bm.user_id = l.branch_manager_id
                    LEFT JOIN lead_sub_category AS lss ON lss.id = l.lead_sub_source
                    LEFT JOIN users AS rn ON rn.user_id = l.referral_name
                    LEFT JOIN class_mode AS cmo ON cmo.id = l.preferred_mode
                    LEFT JOIN batch_track AS ba ON ba.id = l.preferred_batch
                    WHERE l.id IN (${idPlaceholders})
                    ORDER BY FIELD(l.id, ${idPlaceholders})`;
        const [rows] = await pool.query(detailSql, [
          ...leadIds,
          ...leadIds,
          ...leadIds,
        ]);
        return rows;
      };

      const buildBucketCountQueries = () => {
        // Query 1: All created_date-scoped bucket counts (all_leads .. joinings)
        const createdParams = [];
        const scopedMaxLh = buildScopedMaxLhJoin(
          hasDateRange,
          filterUsersOnBucket,
        );
        createdParams.push(...scopedMaxLh.params);

        let tempScopeCondition = "1 = 1";
        if (bucket === "Communication") {
          const commConds = [
            `(luh.communication_status = 1 OR cm.name = 'Communicated')`,
          ];
          if (actionStr === "phone") {
            commConds.push(
              `(luh.contact_mode = 1 OR LOWER(cm1.name) IN ('phone call', 'phone', 'call'))`,
            );
          } else if (actionStr === "whatsapp") {
            commConds.push(
              `(luh.contact_mode = 2 OR LOWER(cm1.name) = 'whatsapp')`,
            );
          } else if (actionStr === "direct") {
            commConds.push(
              `(luh.contact_mode = 7 OR LOWER(cm1.name) = 'direct')`,
            );
          }
          tempScopeCondition = commConds.join(" AND ");
        } else if (bucket === "Not Communication") {
          tempScopeCondition = `(luh.communication_status = 2 OR cm.name = 'Not Communicated')`;
        }

        let createdSql = `SELECT
          COUNT(*) as all_leads,
          IFNULL(SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%' THEN 1 ELSE 0 END), 0) as hub_leads,
          IFNULL(SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' THEN 1 ELSE 0 END), 0) as chennai_leads,
          IFNULL(SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' THEN 1 ELSE 0 END), 0) as bangalore_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) THEN 1 ELSE 0 END), 0) as valid_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) THEN 1 ELSE 0 END), 0) as validated_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name = 'Data Incorrect' OR l.primary_course_id IS NULL OR l.lead_type_id IS NULL) THEN 1 ELSE 0 END), 0) as need_screening,
          IFNULL(SUM(CASE WHEN ls.name = 'Dormant' THEN 1 ELSE 0 END), 0) as junk_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name != 'Data Incorrect') AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL THEN 1 ELSE 0 END), 0) as eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name != 'Data Incorrect') AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Communicated' OR cm.name IS NULL) THEN 1 ELSE 0 END), 0) as communicated_eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name = 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name NOT IN ('Data Incorrect', 'Data Correct But No Response')) AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Not Communicated' OR cm.name IS NULL) THEN 1 ELSE 0 END), 0) as not_communicated_eligible_leads,
          IFNULL(SUM(CASE WHEN (ls.name != 'Dormant' OR l.lead_status_id IS NULL) AND (cm1.name IS NULL OR cm1.name NOT IN ('Data Incorrect', 'Incorrect Data')) AND l.primary_course_id IS NOT NULL AND l.lead_type_id IS NOT NULL AND (cm.name = 'Not Communicated' OR cm.name IS NULL) AND cm1.name = 'Data Correct But No Response' THEN 1 ELSE 0 END), 0) as no_response_eligible_leads,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL THEN 1 ELSE 0 END), 0) as interested_leads,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Super Hot' THEN 1 ELSE 0 END), 0) as super_hot,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Only Enquiry' THEN 1 ELSE 0 END), 0) as only_enquiry,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Hot' THEN 1 ELSE 0 END), 0) as hot,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Warm' THEN 1 ELSE 0 END), 0) as warm,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Cold' THEN 1 ELSE 0 END), 0) as cold,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Dormant' THEN 1 ELSE 0 END), 0) as dormant,
          IFNULL(SUM(CASE WHEN lh.id IS NOT NULL AND ls.name = 'Not Interested' THEN 1 ELSE 0 END), 0) as not_interested,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 1 OR cm.name = 'Communicated') THEN 1 ELSE 0 END), 0) as communication_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 1 OR cm.name = 'Communicated') AND (luh.contact_mode = 1 OR LOWER(cm1.name) IN ('phone call', 'phone', 'call')) THEN 1 ELSE 0 END), 0) as comm_phone_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 1 OR cm.name = 'Communicated') AND (luh.contact_mode = 2 OR LOWER(cm1.name) = 'whatsapp') THEN 1 ELSE 0 END), 0) as comm_whatsapp_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 1 OR cm.name = 'Communicated') AND (luh.contact_mode = 7 OR LOWER(cm1.name) = 'direct') THEN 1 ELSE 0 END), 0) as comm_direct_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 2 OR cm.name = 'Not Communicated') THEN 1 ELSE 0 END), 0) as not_communication_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 2 OR cm.name = 'Not Communicated') AND (luh.contact_mode = 5 OR LOWER(cm1.name) IN ('rnr', 'ringing', 'rnr/ringing')) THEN 1 ELSE 0 END), 0) as not_comm_ringing_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 2 OR cm.name = 'Not Communicated') AND (luh.contact_mode = 8 OR LOWER(cm1.name) = 'switched off') THEN 1 ELSE 0 END), 0) as not_comm_switched_off_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 2 OR cm.name = 'Not Communicated') AND (luh.contact_mode = 9 OR LOWER(cm1.name) = 'busy') THEN 1 ELSE 0 END), 0) as not_comm_busy_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 2 OR cm.name = 'Not Communicated') AND (luh.contact_mode = 10 OR LOWER(cm1.name) = 'call back') THEN 1 ELSE 0 END), 0) as not_comm_call_back_leads,
          IFNULL(SUM(CASE WHEN (luh.communication_status = 2 OR cm.name = 'Not Communicated') AND (luh.contact_mode = 6 OR LOWER(cm1.name) = 'data incorrect') THEN 1 ELSE 0 END), 0) as not_comm_data_incorrect_leads,
          IFNULL(SUM(CASE WHEN ${tempScopeCondition} AND (COALESCE(luh.lead_status_id, l.lead_status_id) = 5 OR ls.name = 'Super Hot') THEN 1 ELSE 0 END), 0) as temp_super_hot,
          IFNULL(SUM(CASE WHEN ${tempScopeCondition} AND (COALESCE(luh.lead_status_id, l.lead_status_id) = 1 OR ls.name = 'Hot') THEN 1 ELSE 0 END), 0) as temp_hot,
          IFNULL(SUM(CASE WHEN ${tempScopeCondition} AND (COALESCE(luh.lead_status_id, l.lead_status_id) = 2 OR ls.name = 'Warm') THEN 1 ELSE 0 END), 0) as temp_warm,
          IFNULL(SUM(CASE WHEN ${tempScopeCondition} AND (COALESCE(luh.lead_status_id, l.lead_status_id) = 3 OR ls.name = 'Cold') THEN 1 ELSE 0 END), 0) as temp_cold,
          IFNULL(SUM(CASE WHEN ${tempScopeCondition} AND (COALESCE(luh.lead_status_id, l.lead_status_id) = 7 OR ls.name = 'Only Enquiry') THEN 1 ELSE 0 END), 0) as temp_only_enquiry,
          IFNULL(SUM(CASE WHEN ${tempScopeCondition} AND (COALESCE(luh.lead_status_id, l.lead_status_id) = 6 OR ls.name = 'Not Interested') THEN 1 ELSE 0 END), 0) as temp_not_interested,
          IFNULL(SUM(CASE WHEN ${tempScopeCondition} AND (COALESCE(luh.lead_status_id, l.lead_status_id) = 4 OR ls.name = 'Dormant') THEN 1 ELSE 0 END), 0) as temp_dormant,
          IFNULL(SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END), 0) as joinings
        FROM lead_master AS l
        ${needsBranchJoin ? getBranchJoins(true) : ""}
        ${needsCourseJoin ? getCourseJoin(true) : ""}
        LEFT JOIN customers AS c ON c.lead_id = l.id
        ${scopedMaxLh.sql}
        LEFT JOIN lead_follow_up_history AS lh ON lh.id = max_lh.max_id
        LEFT JOIN lead_follow_up_history AS luh ON luh.id = max_lh.max_updated_id
        LEFT JOIN communication_master AS cm ON luh.communication_status = cm.id
        LEFT JOIN contact_mode AS cm1 ON luh.contact_mode = cm1.id
        LEFT JOIN lead_status AS ls ON ls.id = COALESCE(luh.lead_status_id, l.lead_status_id)`;

        const createdWhere = [`WHERE 1 = 1`];
        if (hasDateRange) {
          createdWhere.push(
            ` AND l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)`,
          );
          createdParams.push(start_date, end_date);
        }
        appendCommonFilters(createdWhere, createdParams, {
          includeUser: filterUsersOnBucket,
          includeDomain: false,
          includeLeadStatus: false,
          userConditionOverride: hasUserArray
            ? ` AND l.assigned_to IN (${userPlaceholders}) AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`
            : hasSingleUser
              ? ` AND l.assigned_to = ? AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`
              : "",
        });
        createdSql += `\n${createdWhere.join("")}`;

        // Query 2: Follow-up action counts scoped to latest is_updated = 0 rows
        const followupParams = [];
        let followupSql = `SELECT
          COUNT(*) as followup_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Sales Ready' THEN 1 ELSE 0 END), 0) as sales_ready_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Highly Interested' THEN 1 ELSE 0 END), 0) as highly_interested_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Interested' THEN 1 ELSE 0 END), 0) as followup_interested_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Exploring' THEN 1 ELSE 0 END), 0) as exploring_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Not Responding' THEN 1 ELSE 0 END), 0) as not_responding_leads,
          IFNULL(SUM(CASE WHEN ula.name = 'Not Interested' THEN 1 ELSE 0 END), 0) as not_interested_leads
        FROM lead_follow_up_history AS lh
        INNER JOIN lead_master AS l ON l.id = lh.lead_id
        ${needsBranchJoin ? getBranchJoins(true) : ""}
        ${needsCourseJoin ? getCourseJoin(true) : ""}
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN lead_follow_up_history AS luh ON luh.id = (
          SELECT MAX(lfh_u.id)
          FROM lead_follow_up_history AS lfh_u
          WHERE lfh_u.lead_id = l.id AND lfh_u.is_updated = 1
        )
        LEFT JOIN lead_action AS ula ON ula.id = luh.lead_action_id`;

        const followupWhere = [
          `WHERE lh.is_updated = 0`,
          ` AND NOT EXISTS (SELECT 1 FROM lead_follow_up_history AS newer WHERE newer.lead_id = lh.lead_id AND newer.id > lh.id)`,
          ` AND c.id IS NULL`,
        ];
        if (hasDateRange) {
          followupWhere.push(
            ` AND (lh.next_follow_up_date >= ? AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY) OR lh.today_followup_date >= ? AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY))`,
          );
          followupParams.push(start_date, end_date, start_date, end_date);
        }
        appendCommonFilters(followupWhere, followupParams, {
          includeUser: filterUsersOnBucket,
          includeDomain: false,
          userConditionOverride: hasUserArray
            ? ` AND l.assigned_to IN (${userPlaceholders}) AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`
            : hasSingleUser
              ? ` AND l.assigned_to = ? AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`
              : "",
        });
        followupSql += `\n${followupWhere.join("")}`;

        // Query 3: Open Leads count + category breakdown (excludes user_ids just like original)
        const openParams = [];
        const openMissedCond = `(l.next_follow_up_date IS NOT NULL AND DATEDIFF(CURDATE(), DATE(l.next_follow_up_date)) >= 3)`;
        const openExpectedCond = `(l.expected_join_date IS NOT NULL AND DATE(l.expected_join_date) < CURDATE() AND NOT EXISTS (SELECT 1 FROM lead_follow_up_history AS lfh_ej WHERE lfh_ej.lead_id = l.id AND lfh_ej.is_updated = 1 AND DATE(lfh_ej.updated_date) >= DATE(l.expected_join_date)))`;
        let openSql = `SELECT
          IFNULL(SUM(CASE WHEN (${openMissedCond} OR ${openExpectedCond}) AND c.id IS NULL AND IFNULL(l.is_self_assigned, 0) = 0 THEN 1 ELSE 0 END), 0) AS open_leads,
          IFNULL(SUM(CASE WHEN ${openMissedCond} AND c.id IS NULL AND IFNULL(l.is_self_assigned, 0) = 0 THEN 1 ELSE 0 END), 0) AS open_missed_followup,
          IFNULL(SUM(CASE WHEN ${openExpectedCond} AND c.id IS NULL AND IFNULL(l.is_self_assigned, 0) = 0 THEN 1 ELSE 0 END), 0) AS open_expected_joining_not_touched
        FROM lead_master AS l
        ${needsBranchJoin ? getBranchJoins(true) : ""}
        ${needsCourseJoin ? getCourseJoin(true) : ""}
        LEFT JOIN customers AS c ON c.lead_id = l.id
        LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id`;
        const openWhere = [`WHERE 1 = 1`];
        if (hasDateRange) {
          openWhere.push(
            ` AND l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)`,
          );
          openParams.push(start_date, end_date);
        }
        appendCommonFilters(openWhere, openParams, {
          includeUser: false,
          includeDomain: false,
        });
        openSql += `\n${openWhere.join("")}`;

        // Query 4: Region-wise branch counts (matches hub_leads / chennai_leads / bangalore_leads scope; unaffected by region/branch filter)
        const branchCountsParams = [];
        const branchCountsInnerWhere = [
          `WHERE 1 = 1`,
          ` AND (l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' OR l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' OR l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%')`,
        ];
        if (hasDateRange) {
          branchCountsInnerWhere.push(
            ` AND l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)`,
          );
          branchCountsParams.push(start_date, end_date);
        }
        appendCommonFilters(branchCountsInnerWhere, branchCountsParams, {
          includeUser: filterUsersOnBucket,
          includeDomain: false,
          includeRegionBranch: false,
          userConditionOverride: hasUserArray
            ? ` AND l.assigned_to IN (${userPlaceholders}) AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`
            : hasSingleUser
              ? ` AND l.assigned_to = ? AND (IFNULL(l.is_reassigned, 0) = 0 OR (l.is_reassigned = 1 AND l.is_acknowledged = 1))`
              : "",
        });

        const branchCountsSql = `SELECT
          au.branch_id AS user_branch_id,
          COUNT(*) AS lead_count
        FROM lead_master AS l
        LEFT JOIN users AS au ON au.user_id = l.assigned_to
        ${needsCourseJoin ? getCourseJoin(true) : ""}
        ${branchCountsInnerWhere.join("")}
        GROUP BY au.branch_id`;

        return {
          createdSql,
          createdParams,
          followupSql,
          followupParams,
          openSql,
          openParams,
          branchCountsSql,
          branchCountsParams,
        };
      };

      const { countSql, countParams, idsSql, idParams } =
        buildMainQueryAndCount();

      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;

      const cacheKey = JSON.stringify({
        start_date,
        end_date,
        region,
        preferred_mode,
        branch,
        user_ids,
        lead_status_id,
        lead_type,
        sub_source_id,
        search_filter,
      });

      // lead_temp_counts inside createdSql depends on bucket & lead_action
      const bucketCacheKey = JSON.stringify({
        start_date,
        end_date,
        region,
        preferred_mode,
        branch,
        user_ids,
        lead_status_id,
        lead_type,
        sub_source_id,
        search_filter,
        bucket: bucket || "",
        lead_action: actionStr || "",
      });

      let bucketCountResult;
      let openLeadsCountResult;
      let branchCountsResult;
      let countResult;
      let idRows;

      const cachedBucketCount = getCachedLeadEntry(
        leadBucketCountsCache,
        bucketCacheKey,
      );
      const cachedOpenLeadsCount = getCachedLeadEntry(
        openLeadsCountsCache,
        cacheKey,
      );
      const cachedBranchCounts = getCachedLeadEntry(
        leadBranchCountsCache,
        cacheKey,
      );

      if (cachedBucketCount && cachedOpenLeadsCount && cachedBranchCounts) {
        bucketCountResult = cachedBucketCount;
        openLeadsCountResult = cachedOpenLeadsCount;
        branchCountsResult = cachedBranchCounts;

        const [countRes, idsRes] = await Promise.all([
          pool.query(countSql, countParams),
          pool.query(idsSql, idParams),
        ]);
        countResult = countRes[0];
        idRows = idsRes[0];
      } else {
        const {
          createdSql,
          createdParams,
          followupSql,
          followupParams,
          openSql,
          openParams,
          branchCountsSql,
          branchCountsParams,
        } = buildBucketCountQueries();

        const [
          countRes,
          idsRes,
          createdRes,
          followupRes,
          openRes,
          branchCountsRes,
          branchCatalog,
        ] = await Promise.all([
          pool.query(countSql, countParams),
          pool.query(idsSql, idParams),
          cachedBucketCount
            ? Promise.resolve(null)
            : pool.query(createdSql, createdParams),
          cachedBucketCount
            ? Promise.resolve(null)
            : pool.query(followupSql, followupParams),
          cachedOpenLeadsCount
            ? Promise.resolve(null)
            : pool.query(openSql, openParams),
          cachedBranchCounts
            ? Promise.resolve(null)
            : pool.query(branchCountsSql, branchCountsParams),
          cachedBranchCounts ? Promise.resolve(null) : getBranchCatalog(),
        ]);

        countResult = countRes[0];
        idRows = idsRes[0];

        if (cachedBucketCount) {
          bucketCountResult = cachedBucketCount;
        } else {
          bucketCountResult = [
            {
              ...(createdRes[0][0] || {}),
              ...(followupRes[0][0] || {}),
            },
          ];
          setCachedLeadEntry(
            leadBucketCountsCache,
            bucketCacheKey,
            bucketCountResult,
          );
        }

        if (cachedOpenLeadsCount) {
          openLeadsCountResult = cachedOpenLeadsCount;
        } else {
          openLeadsCountResult = openRes[0];
          setCachedLeadEntry(
            openLeadsCountsCache,
            cacheKey,
            openLeadsCountResult,
          );
        }

        if (cachedBranchCounts) {
          branchCountsResult = cachedBranchCounts;
        } else {
          const branchCountMap = new Map();
          (branchCountsRes[0] || []).forEach((row) => {
            if (row.user_branch_id != null) {
              branchCountMap.set(
                Number(row.user_branch_id),
                (branchCountMap.get(Number(row.user_branch_id)) || 0) +
                  Number(row.lead_count || 0),
              );
            }
          });
          branchCountsResult = buildBranchCounts(
            branchCatalog,
            branchCountMap,
            region,
          );
          setCachedLeadEntry(
            leadBranchCountsCache,
            cacheKey,
            branchCountsResult,
          );
        }
      }

      const result = await fetchFullLeadDetails(idRows.map((r) => r.id));
      const total = countResult[0]?.total || 0;
      const avgLeadScore =
        countResult[0]?.avg_lead_score !== null &&
        countResult[0]?.avg_lead_score !== undefined
          ? Number(countResult[0].avg_lead_score)
          : null;

      return {
        data: result,
        avg_lead_score: avgLeadScore,
        bucket_counts: {
          all: parseInt(bucketCountResult[0]?.all_leads || 0),
          hub_leads: parseInt(bucketCountResult[0]?.hub_leads || 0),
          chennai_leads: parseInt(bucketCountResult[0]?.chennai_leads || 0),
          bangalore_leads: parseInt(bucketCountResult[0]?.bangalore_leads || 0),
          valid_leads: parseInt(bucketCountResult[0]?.valid_leads || 0),
          eligible_leads: parseInt(bucketCountResult[0]?.eligible_leads || 0),
          interested_leads: parseInt(
            bucketCountResult[0]?.interested_leads || 0,
          ),
          sales_ready: parseInt(bucketCountResult[0]?.sale_ready || 0),
          followup_leads: parseInt(bucketCountResult[0]?.followup_leads || 0),
          joinings: parseInt(bucketCountResult[0]?.joinings || 0),
          open_leads: parseInt(openLeadsCountResult[0]?.open_leads || 0),
          communication: parseInt(
            bucketCountResult[0]?.communication_leads || 0,
          ),
          not_communication: parseInt(
            bucketCountResult[0]?.not_communication_leads || 0,
          ),
        },
        communication_actions: {
          phone: parseInt(bucketCountResult[0]?.comm_phone_leads || 0),
          whatsapp: parseInt(bucketCountResult[0]?.comm_whatsapp_leads || 0),
          direct: parseInt(bucketCountResult[0]?.comm_direct_leads || 0),
        },
        not_communication_actions: {
          ringing: parseInt(bucketCountResult[0]?.not_comm_ringing_leads || 0),
          switched_off: parseInt(
            bucketCountResult[0]?.not_comm_switched_off_leads || 0,
          ),
          busy: parseInt(bucketCountResult[0]?.not_comm_busy_leads || 0),
          call_back: parseInt(
            bucketCountResult[0]?.not_comm_call_back_leads || 0,
          ),
          data_incorrect: parseInt(
            bucketCountResult[0]?.not_comm_data_incorrect_leads || 0,
          ),
        },
        lead_temp_counts: {
          5: parseInt(bucketCountResult[0]?.temp_super_hot || 0),
          1: parseInt(bucketCountResult[0]?.temp_hot || 0),
          2: parseInt(bucketCountResult[0]?.temp_warm || 0),
          3: parseInt(bucketCountResult[0]?.temp_cold || 0),
          7: parseInt(bucketCountResult[0]?.temp_only_enquiry || 0),
          6: parseInt(bucketCountResult[0]?.temp_not_interested || 0),
          4: parseInt(bucketCountResult[0]?.temp_dormant || 0),
        },
        branch_counts: branchCountsResult,
        valid_lead_actions: {
          validated: parseInt(bucketCountResult[0]?.validated_leads || 0),
          need_screening: parseInt(bucketCountResult[0]?.need_screening || 0),
          junk: parseInt(bucketCountResult[0]?.junk_leads || 0),
        },
        eligible_lead_actions: {
          communicated: parseInt(
            bucketCountResult[0]?.communicated_eligible_leads || 0,
          ),
          not_communicated: parseInt(
            bucketCountResult[0]?.not_communicated_eligible_leads || 0,
          ),
          no_response: parseInt(
            bucketCountResult[0]?.no_response_eligible_leads || 0,
          ),
        },
        interested_lead_actions: {
          all: parseInt(bucketCountResult[0]?.interested_leads || 0),
          super_hot: parseInt(bucketCountResult[0]?.super_hot || 0),
          only_enquiry: parseInt(bucketCountResult[0]?.only_enquiry || 0),
          hot: parseInt(bucketCountResult[0]?.hot || 0),
          warm: parseInt(bucketCountResult[0]?.warm || 0),
          cold: parseInt(bucketCountResult[0]?.cold || 0),
          dormant: parseInt(bucketCountResult[0]?.dormant || 0),
          not_interested: parseInt(bucketCountResult[0]?.not_interested || 0),
        },
        followup_actions: {
          sales_ready_leads: parseInt(
            bucketCountResult[0]?.sales_ready_leads || 0,
          ),
          highly_interested_leads: parseInt(
            bucketCountResult[0]?.highly_interested_leads || 0,
          ),
          interested_leads: parseInt(
            bucketCountResult[0]?.followup_interested_leads || 0,
          ),
          exploring_leads: parseInt(bucketCountResult[0]?.exploring_leads || 0),
          not_responding_leads: parseInt(
            bucketCountResult[0]?.not_responding_leads || 0,
          ),
          not_interested_leads: parseInt(
            bucketCountResult[0]?.not_interested_leads || 0,
          ),
        },
        open_lead_actions: {
          all: parseInt(openLeadsCountResult[0]?.open_leads || 0),
          missed_followup: parseInt(
            openLeadsCountResult[0]?.open_missed_followup || 0,
          ),
          expected_joining_not_touched: parseInt(
            openLeadsCountResult[0]?.open_expected_joining_not_touched || 0,
          ),
        },
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },
  getLeadsV1new: async (
    search_filter,
    start_date,
    end_date,
    lead_status_id,
    user_ids,
    page,
    limit,
    lead_type,
    bucket,
    lead_action,
    sub_source_id,
    domain,
    region,
    preferred_mode,
    branch,
  ) => {
    try {
      // =========================================================
      // COMMON VALUES
      // =========================================================

      const actionStr = lead_action
        ? lead_action.toLowerCase().replace(/_/g, " ")
        : "";

      // =========================================================
      // 1. MAIN DATA QUERY
      // Keep existing data/response logic
      // =========================================================

      const queryParams = [];

      let getQuery = `
      SELECT
        l.id,
        l.user_id,
        u.user_name,
        u.view_user_id,
        l.assigned_to AS lead_assigned_to_id,
        au.user_name AS lead_assigned_to_name,
        au.view_user_id AS lead_assigned_to_view_user_id,
        l.name,
        l.phone_code,
        l.phone,
        l.whatsapp_phone_code,
        l.whatsapp,
        l.email,
        l.country,
        l.state,
        l.domain_origin,
        l.district AS area_id,
        a.name AS district,
        l.primary_course_id,
        pt.name AS primary_course,
        l.primary_fees,
        l.price_category,
        l.secondary_course_id,
        st.name AS secondary_course,
        l.secondary_fees,
        l.lead_type_id,
        lt.name AS lead_type,
        l.lead_status_id,
        ls.name AS lead_status,
        l.next_follow_up_date,
        l.expected_join_date,
        l.branch_id,
        b.name AS branch_name,
        aub.name AS place_of_sale_name,
        l.batch_track_id,
        bt.name AS batch_track,
        l.comments,
        l.created_date,
        CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END AS is_customer_reg,
        c.id AS customer_id,
        r.name AS region_name,
        r.id AS region_id,
        lh.id AS lead_history_id,
        lh.lead_action_id,
        ula.name AS lead_action_name,
        l.re_assigned_date,
        l.is_reassigned,
        l.assigned_manager,
        m.user_name AS assigned_regional_manager,
        m.view_user_id AS assigned_regional_manager_view_user_id,
        l.branch_manager_id,
        bm.user_name AS assigned_branch_manager,
        bm.view_user_id AS assigned_branch_manager_view_user_id,
        l.lead_sub_source,
        lss.sub_category AS lead_sub_source_name,
        l.referral_name,
        rn.user_name AS referral_user_name,
        rn.view_user_id AS referral_name_view_user_id,
        l.preferred_mode,
        cmo.name AS preferred_mode_name,
        l.preferred_batch,
        ba.name AS preferred_batch_name,
        l.counsel,
        lsm.total_score AS lead_score,
        IFNULL(max_lh.completed_followup_count, 0) AS completed_followup_count,
        l.assigned_branch_id

      FROM lead_master AS l

      LEFT JOIN lead_score_master AS lsm
        ON lsm.lead_id = l.id

      LEFT JOIN users AS u
        ON u.user_id = l.user_id

      LEFT JOIN users AS au
        ON au.user_id = l.assigned_to

      LEFT JOIN branches AS aub
        ON aub.id = au.branch_id

      LEFT JOIN region AS aur
        ON aur.id = aub.region_id

      LEFT JOIN technologies AS pt
        ON pt.id = l.primary_course_id

      LEFT JOIN technologies AS st
        ON st.id = l.secondary_course_id

      LEFT JOIN lead_type AS lt
        ON lt.id = l.lead_type_id

      LEFT JOIN lead_status AS ls
        ON ls.id = l.lead_status_id

      LEFT JOIN region AS r
        ON r.id = l.region_id

      LEFT JOIN branches AS b
        ON b.id = l.branch_id

      LEFT JOIN batch_track AS bt
        ON bt.id = l.batch_track_id

      LEFT JOIN customers AS c
        ON c.lead_id = l.id

      LEFT JOIN areas AS a
        ON a.id = l.district

      LEFT JOIN (
        SELECT
          lead_id,
          MAX(id) AS max_id,
          MAX(CASE WHEN is_updated = 1 THEN id END) AS max_updated_id,
          SUM(CASE WHEN is_updated = 1 THEN 1 ELSE 0 END) AS completed_followup_count
        FROM lead_follow_up_history
        GROUP BY lead_id
      ) AS max_lh
        ON max_lh.lead_id = l.id

      LEFT JOIN lead_follow_up_history AS lh
        ON lh.id = max_lh.max_id

      LEFT JOIN lead_follow_up_history AS luh
        ON luh.id = max_lh.max_updated_id

      LEFT JOIN communication_master AS cm
        ON luh.communication_status = cm.id

      LEFT JOIN contact_mode AS cm1
        ON luh.contact_mode = cm1.id

      LEFT JOIN lead_action AS ula
        ON luh.lead_action_id = ula.id

      LEFT JOIN users AS m
        ON m.user_id = l.assigned_manager

      LEFT JOIN users AS bm
        ON bm.user_id = l.branch_manager_id

      LEFT JOIN lead_sub_category AS lss
        ON lss.id = l.lead_sub_source

      LEFT JOIN users AS rn
        ON rn.user_id = l.referral_name

      LEFT JOIN class_mode AS cmo
        ON cmo.id = l.preferred_mode

      LEFT JOIN batch_track AS ba
        ON ba.id = l.preferred_batch

      WHERE 1 = 1
    `;

      // =========================================================
      // 2. OPTIMIZED COUNT QUERY
      // Only required joins are loaded
      // =========================================================

      const countQueryParams = [];

      const countNeedsUserJoin = !!region || !!branch;
      const countNeedsRegionJoin = !!region;
      const countNeedsTechJoin = !!search_filter;

      const countNeedsStatusJoin =
        bucket === "Valid Leads" ||
        bucket === "Eligible Leads" ||
        bucket === "Interested Leads" ||
        bucket === "Open Leads";

      const countNeedsLatestHistory =
        bucket === "Interested Leads" || bucket === "Followup Leads";

      const countNeedsUpdatedHistory =
        bucket === "Eligible Leads" ||
        (bucket === "Valid Leads" && actionStr === "need screening") ||
        (bucket === "Followup Leads" && !!lead_action);

      const countNeedsCommunication =
        bucket === "Eligible Leads" &&
        (actionStr === "communicated" ||
          actionStr === "not communicated" ||
          actionStr === "data correct but no response" ||
          actionStr === "no response");

      const countNeedsContactMode =
        bucket === "Eligible Leads" ||
        (bucket === "Valid Leads" && actionStr === "need screening");

      const countNeedsLeadAction = bucket === "Followup Leads" && !!lead_action;

      let countQuery = `
      SELECT COUNT(*) AS total

      FROM lead_master AS l

      ${
        countNeedsUserJoin
          ? `
        LEFT JOIN users AS au
          ON au.user_id = l.assigned_to

        LEFT JOIN branches AS aub
          ON aub.id = au.branch_id
        `
          : ""
      }

      ${
        countNeedsRegionJoin
          ? `
        LEFT JOIN region AS aur
          ON aur.id = aub.region_id
        `
          : ""
      }

      LEFT JOIN customers AS c
        ON c.lead_id = l.id

      ${
        countNeedsTechJoin
          ? `
        LEFT JOIN technologies AS pt
          ON pt.id = l.primary_course_id
        `
          : ""
      }

      ${
        countNeedsStatusJoin
          ? `
        LEFT JOIN lead_status AS ls
          ON ls.id = l.lead_status_id
        `
          : ""
      }

      ${
        countNeedsLatestHistory || countNeedsUpdatedHistory
          ? `
        LEFT JOIN (
          SELECT
            lead_id
            ${
              countNeedsLatestHistory
                ? `,
            MAX(id) AS max_id`
                : ""
            }
            ${
              countNeedsUpdatedHistory
                ? `,
            MAX(
              CASE
                WHEN is_updated = 1 THEN id
              END
            ) AS max_updated_id`
                : ""
            }

          FROM lead_follow_up_history
          GROUP BY lead_id
        ) AS max_lh
          ON max_lh.lead_id = l.id

        ${
          countNeedsLatestHistory
            ? `
        LEFT JOIN lead_follow_up_history AS lh
          ON lh.id = max_lh.max_id
        `
            : ""
        }

        ${
          countNeedsUpdatedHistory
            ? `
        LEFT JOIN lead_follow_up_history AS luh
          ON luh.id = max_lh.max_updated_id
        `
            : ""
        }

        ${
          countNeedsCommunication
            ? `
        LEFT JOIN communication_master AS cm
          ON luh.communication_status = cm.id
        `
            : ""
        }

        ${
          countNeedsContactMode
            ? `
        LEFT JOIN contact_mode AS cm1
          ON luh.contact_mode = cm1.id
        `
            : ""
        }

        ${
          countNeedsLeadAction
            ? `
        LEFT JOIN lead_action AS ula
          ON luh.lead_action_id = ula.id
        `
            : ""
        }
        `
          : ""
      }

      WHERE 1 = 1
    `;

      // =========================================================
      // 3. BUCKET COUNT QUERY
      // Same bucket output
      // =========================================================

      const bucketCountQueryParams = [];

      let dateFilterAll = "1 = 1";

      let dateFilterInterested = "1 = 1";

      if (start_date && end_date) {
        dateFilterAll =
          "l.created_date >= ? AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)";

        dateFilterInterested = `
        (
          lh.next_follow_up_date >= ?
          AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)

          OR

          lh.today_followup_date >= ?
          AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY)
        )
      `;

        // all_leads
        bucketCountQueryParams.push(start_date, end_date);

        // hub_leads
        bucketCountQueryParams.push(start_date, end_date);

        // chennai_leads
        bucketCountQueryParams.push(start_date, end_date);

        // bangalore_leads
        bucketCountQueryParams.push(start_date, end_date);

        // valid_leads
        bucketCountQueryParams.push(start_date, end_date);

        // validated_leads
        bucketCountQueryParams.push(start_date, end_date);

        // need_screening
        bucketCountQueryParams.push(start_date, end_date);

        // junk_leads
        bucketCountQueryParams.push(start_date, end_date);

        // eligible_leads
        bucketCountQueryParams.push(start_date, end_date);

        // communicated_eligible_leads
        bucketCountQueryParams.push(start_date, end_date);

        // not_communicated_eligible_leads
        bucketCountQueryParams.push(start_date, end_date);

        // no_response_eligible_leads
        bucketCountQueryParams.push(start_date, end_date);

        // interested_leads
        bucketCountQueryParams.push(start_date, end_date);

        // joinings
        bucketCountQueryParams.push(start_date, end_date);

        // super_hot
        bucketCountQueryParams.push(start_date, end_date);

        // hot
        bucketCountQueryParams.push(start_date, end_date);

        // warm
        bucketCountQueryParams.push(start_date, end_date);

        // cold
        bucketCountQueryParams.push(start_date, end_date);

        // dormant
        bucketCountQueryParams.push(start_date, end_date);

        // not_interested
        bucketCountQueryParams.push(start_date, end_date);

        // follow_up
        bucketCountQueryParams.push(start_date, end_date, start_date, end_date);

        // Sales Ready
        bucketCountQueryParams.push(start_date, end_date, start_date, end_date);

        // Highly Interested
        bucketCountQueryParams.push(start_date, end_date, start_date, end_date);

        // Interested
        bucketCountQueryParams.push(start_date, end_date, start_date, end_date);

        // Exploring
        bucketCountQueryParams.push(start_date, end_date, start_date, end_date);

        // Not Responding
        bucketCountQueryParams.push(start_date, end_date, start_date, end_date);

        // Not Interested
        bucketCountQueryParams.push(start_date, end_date, start_date, end_date);

        // open_leads
        bucketCountQueryParams.push(start_date, end_date);
      }

      const bucketNeedsUserJoin = !!region || !!branch;
      const bucketNeedsRegionJoin = !!region;
      const bucketNeedsTechJoin = !!search_filter;

      let bucketCountQuery = `
SELECT

  SUM(${dateFilterAll}) AS all_leads,

  SUM(${dateFilterAll} AND l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%')
    AS hub_leads,

  SUM(${dateFilterAll} AND l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%')
    AS chennai_leads,

  SUM(${dateFilterAll} AND l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%')
    AS bangalore_leads,

  SUM(
    ${dateFilterAll}
    AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
  ) AS valid_leads,

  SUM(
    ${dateFilterAll}
    AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
  ) AS validated_leads,

  SUM(
    ${dateFilterAll}
    AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
    AND (
      cm1.name = 'Data Incorrect'
      OR l.primary_course_id IS NULL
      OR l.lead_type_id IS NULL
    )
  ) AS need_screening,

  SUM(
    ${dateFilterAll}
    AND ls.name = 'Dormant'
  ) AS junk_leads,

  SUM(
    ${dateFilterAll}
    AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
    AND (cm1.name IS NULL OR cm1.name != 'Data Incorrect')
    AND l.primary_course_id IS NOT NULL
    AND l.lead_type_id IS NOT NULL
  ) AS eligible_leads,

  SUM(
    ${dateFilterAll}
    AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
    AND (cm1.name IS NULL OR cm1.name != 'Data Incorrect')
    AND l.primary_course_id IS NOT NULL
    AND l.lead_type_id IS NOT NULL
    AND (cm.name = 'Communicated' OR cm.name IS NULL)
  ) AS communicated_eligible_leads,

  SUM(
    ${dateFilterAll}
    AND (ls.name = 'Dormant' OR l.lead_status_id IS NULL)
    AND (
      cm1.name IS NULL
      OR cm1.name NOT IN (
        'Data Incorrect',
        'Data Correct But No Response'
      )
    )
    AND l.primary_course_id IS NOT NULL
    AND l.lead_type_id IS NOT NULL
    AND (cm.name = 'Not Communicated' OR cm.name IS NULL)
  ) AS not_communicated_eligible_leads,

  SUM(
    ${dateFilterAll}
    AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
    AND (
      cm1.name IS NULL
      OR cm1.name NOT IN (
        'Data Incorrect',
        'Incorrect Data'
      )
    )
    AND l.primary_course_id IS NOT NULL
    AND l.lead_type_id IS NOT NULL
    AND (cm.name = 'Not Communicated' OR cm.name IS NULL)
    AND cm1.name = 'Data Correct But No Response'
  ) AS no_response_eligible_leads,

  SUM(
    ${dateFilterAll}
    AND lh.id IS NOT NULL
  ) AS interested_leads,

  SUM(
    ${dateFilterAll}
    AND lh.id IS NOT NULL
    AND ls.name = 'Super Hot'
  ) AS super_hot,

  SUM(
    ${dateFilterAll}
    AND lh.id IS NOT NULL
    AND ls.name = 'Hot'
  ) AS hot,

  SUM(
    ${dateFilterAll}
    AND lh.id IS NOT NULL
    AND ls.name = 'Warm'
  ) AS warm,

  SUM(
    ${dateFilterAll}
    AND lh.id IS NOT NULL
    AND ls.name = 'Cold'
  ) AS cold,

  SUM(
    ${dateFilterAll}
    AND lh.id IS NOT NULL
    AND ls.name = 'Dormant'
  ) AS dormant,

  SUM(
    ${dateFilterAll}
    AND lh.id IS NOT NULL
    AND ls.name = 'Not Interested'
  ) AS not_interested,

  SUM(
    ${dateFilterAll}
    AND (
      (
        DATEDIFF(
          NOW(),
          COALESCE(l.re_assigned_date, l.created_date)
        ) > 45
        AND DATEDIFF(NOW(), l.next_follow_up_date) > 14
      )
      OR ls.name IN ('Dormant', 'Not Interested')
    )
    AND c.id IS NULL
  ) AS open_leads,

  SUM(
    ${dateFilterInterested}
    AND lh.is_updated = 0
    AND c.id IS NULL
  ) AS followup_leads,

  SUM(
    ${dateFilterInterested}
    AND lh.is_updated = 0
    AND c.id IS NULL
    AND ula.name = 'Sales Ready'
  ) AS sales_ready_leads,

  SUM(
    ${dateFilterInterested}
    AND lh.is_updated = 0
    AND c.id IS NULL
    AND ula.name = 'Highly Interested'
  ) AS highly_interested_leads,

  SUM(
    ${dateFilterInterested}
    AND lh.is_updated = 0
    AND c.id IS NULL
    AND ula.name = 'Interested'
  ) AS followup_interested_leads,

  SUM(
    ${dateFilterInterested}
    AND lh.is_updated = 0
    AND c.id IS NULL
    AND ula.name = 'Exploring'
  ) AS exploring_leads,

  SUM(
    ${dateFilterInterested}
    AND lh.is_updated = 0
    AND c.id IS NULL
    AND ula.name = 'Not Responding'
  ) AS not_responding_leads,

  SUM(
    ${dateFilterInterested}
    AND lh.is_updated = 0
    AND c.id IS NULL
    AND ula.name = 'Not Interested'
  ) AS not_interested_leads,

  SUM(
    ${dateFilterAll}
    AND c.id IS NOT NULL
  ) AS joinings

FROM lead_master AS l

${
  bucketNeedsUserJoin
    ? `
LEFT JOIN users AS au
  ON au.user_id = l.assigned_to

LEFT JOIN branches AS aub
  ON aub.id = au.branch_id
`
    : ""
}

${
  bucketNeedsRegionJoin
    ? `
LEFT JOIN region AS aur
  ON aur.id = aub.region_id
`
    : ""
}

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
  ON cm.id = luh.communication_status

LEFT JOIN contact_mode AS cm1
  ON cm1.id = luh.contact_mode

LEFT JOIN lead_status AS ls
  ON ls.id = l.lead_status_id

${
  bucketNeedsTechJoin
    ? `
LEFT JOIN technologies AS pt
  ON pt.id = l.primary_course_id
`
    : ""
}

WHERE 1 = 1
`;

      // =========================================================
      // 4. OPEN LEADS COUNT QUERY
      // =========================================================

      const openLeadsCountQueryParams = [];

      if (start_date && end_date) {
        openLeadsCountQueryParams.push(start_date, end_date);
      }

      const openNeedsUserJoin = !!region || !!branch;
      const openNeedsRegionJoin = !!region;
      const openNeedsTechJoin = !!search_filter;

      let openLeadsCountQuery = `
      SELECT
        IFNULL(
          SUM(
            CASE
              WHEN
                (
                  (
                    DATEDIFF(
                      NOW(),
                      COALESCE(
                        l.re_assigned_date,
                        l.created_date
                      )
                    ) > 45
                    AND
                    DATEDIFF(
                      NOW(),
                      l.next_follow_up_date
                    ) > 14
                  )
                  OR
                  ls.name IN (
                    'Dormant',
                    'Not Interested'
                  )
                )
                AND c.id IS NULL
                AND ${dateFilterAll}
              THEN 1 ELSE 0
            END
          ),
          0
        ) AS open_leads

      FROM lead_master AS l

      ${
        openNeedsUserJoin
          ? `
      LEFT JOIN users AS au
        ON au.user_id = l.assigned_to

      LEFT JOIN branches AS aub
        ON aub.id = au.branch_id
      `
          : ""
      }

      ${
        openNeedsRegionJoin
          ? `
      LEFT JOIN region AS aur
        ON aur.id = aub.region_id
      `
          : ""
      }

      LEFT JOIN customers AS c
        ON c.lead_id = l.id

      LEFT JOIN lead_status AS ls
        ON ls.id = l.lead_status_id

      ${
        openNeedsTechJoin
          ? `
      LEFT JOIN technologies AS pt
        ON pt.id = l.primary_course_id
      `
          : ""
      }

      WHERE 1 = 1
    `;

      // =========================================================
      // 5. BUCKET FILTERS
      // Existing logic
      // =========================================================

      if (bucket) {
        if (bucket === "Valid Leads") {
          if (lead_action) {
            if (actionStr === "junk") {
              getQuery += ` AND ls.name = 'Dormant'`;
              countQuery += ` AND ls.name = 'Dormant'`;
            } else if (actionStr === "need screening") {
              getQuery += `
              AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
              AND (
                cm1.name = 'Data Incorrect'
                OR l.primary_course_id IS NULL
                OR l.lead_type_id IS NULL
              )
            `;

              countQuery += `
              AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
              AND (
                cm1.name = 'Data Incorrect'
                OR l.primary_course_id IS NULL
                OR l.lead_type_id IS NULL
              )
            `;
            } else if (actionStr === "validated") {
              getQuery += `
              AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
            `;

              countQuery += `
              AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
            `;
            } else {
              getQuery += `
              AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
            `;

              countQuery += `
              AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
            `;
            }
          } else {
            getQuery += `
            AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
          `;

            countQuery += `
            AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
          `;
          }
        }

        if (bucket === "Eligible Leads") {
          getQuery += `
          AND (
            cm1.name IS NULL
            OR cm1.name NOT IN ('Data Incorrect')
          )
          AND l.primary_course_id IS NOT NULL
          AND l.lead_type_id IS NOT NULL
        `;

          countQuery += `
          AND (
            cm1.name IS NULL
            OR cm1.name NOT IN ('Data Incorrect')
          )
          AND l.primary_course_id IS NOT NULL
          AND l.lead_type_id IS NOT NULL
        `;

          if (lead_action) {
            if (actionStr === "communicated") {
              getQuery += `
              AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
              AND (
                cm.name = 'Communicated'
                OR cm.name IS NULL
              )
            `;

              countQuery += `
              AND (ls.name != 'Dormant' OR l.lead_status_id IS NULL)
              AND (
                cm.name = 'Communicated'
                OR cm.name IS NULL
              )
            `;
            } else if (actionStr === "not communicated") {
              getQuery += `
              AND (ls.name = 'Dormant' OR l.lead_status_id IS NULL)
              AND (
                cm.name = 'Not Communicated'
                OR cm.name IS NULL
              )
              AND (
                cm1.name IS NULL
                OR cm1.name != 'Data Correct But No Response'
              )
            `;

              countQuery += `
              AND (ls.name = 'Dormant' OR l.lead_status_id IS NULL)
              AND (
                cm.name = 'Not Communicated'
                OR cm.name IS NULL
              )
              AND (
                cm1.name IS NULL
                OR cm1.name != 'Data Correct But No Response'
              )
            `;
            } else if (
              actionStr === "data correct but no response" ||
              actionStr === "no response"
            ) {
              getQuery += `
              AND (
                cm.name = 'Not Communicated'
                OR cm.name IS NULL
              )
              AND cm1.name = 'Data Correct But No Response'
            `;

              countQuery += `
              AND (
                cm.name = 'Not Communicated'
                OR cm.name IS NULL
              )
              AND cm1.name = 'Data Correct But No Response'
            `;
            }
          }
        }

        if (bucket === "Followup Leads") {
          getQuery += `
          AND lh.is_updated = 0
          AND c.id IS NULL
        `;

          countQuery += `
          AND lh.is_updated = 0
          AND c.id IS NULL
        `;
        }

        if (bucket === "Interested Leads") {
          getQuery += `
          AND lh.id IS NOT NULL
        `;

          countQuery += `
          AND lh.id IS NOT NULL
        `;
        }

        if (bucket === "Joinings") {
          getQuery += `
          AND c.id IS NOT NULL
        `;

          countQuery += `
          AND c.id IS NOT NULL
        `;
        }

        if (bucket === "Open Leads") {
          getQuery += `
          AND (
            (
              DATEDIFF(
                NOW(),
                COALESCE(
                  l.re_assigned_date,
                  l.created_date
                )
              ) > 45
              AND
              DATEDIFF(
                NOW(),
                l.next_follow_up_date
              ) > 14
            )
            OR
            ls.name IN (
              'Dormant',
              'Not Interested'
            )
          )
          AND c.id IS NULL
          AND l.is_self_assigned = 0
        `;

          countQuery += `
          AND (
            (
              DATEDIFF(
                NOW(),
                COALESCE(
                  l.re_assigned_date,
                  l.created_date
                )
              ) > 45
              AND
              DATEDIFF(
                NOW(),
                l.next_follow_up_date
              ) > 14
            )
            OR
            ls.name IN (
              'Dormant',
              'Not Interested'
            )
          )
          AND c.id IS NULL
          AND l.is_self_assigned = 0
        `;
        }
      }

      // =========================================================
      // 6. REGION
      // =========================================================

      if (region) {
        getQuery += ` AND aur.id = ?`;
        countQuery += ` AND aur.id = ?`;
        bucketCountQuery += ` AND aur.id = ?`;
        openLeadsCountQuery += ` AND aur.id = ?`;

        queryParams.push(region);
        countQueryParams.push(region);
        bucketCountQueryParams.push(region);
        openLeadsCountQueryParams.push(region);
      }

      // =========================================================
      // 7. PREFERRED MODE
      // =========================================================

      if (preferred_mode) {
        getQuery += ` AND l.preferred_mode = ?`;
        countQuery += ` AND l.preferred_mode = ?`;
        bucketCountQuery += ` AND l.preferred_mode = ?`;
        openLeadsCountQuery += ` AND l.preferred_mode = ?`;

        queryParams.push(preferred_mode);
        countQueryParams.push(preferred_mode);
        bucketCountQueryParams.push(preferred_mode);
        openLeadsCountQueryParams.push(preferred_mode);
      }

      // =========================================================
      // 8. BRANCH
      // =========================================================

      if (branch) {
        getQuery += ` AND aub.id = ?`;
        countQuery += ` AND aub.id = ?`;
        bucketCountQuery += ` AND aub.id = ?`;
        openLeadsCountQuery += ` AND aub.id = ?`;

        queryParams.push(branch);
        countQueryParams.push(branch);
        bucketCountQueryParams.push(branch);
        openLeadsCountQueryParams.push(branch);
      }

      // =========================================================
      // 9. USER IDS
      // =========================================================

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");

          if (!bucket) {
            getQuery += `
            AND l.assigned_to IN (${placeholders})
            AND (
              IFNULL(l.is_reassigned, 0) = 0
              OR (
                l.is_reassigned = 1
                AND l.is_acknowledged = 1
              )
            )
          `;

            countQuery += `
            AND l.assigned_to IN (${placeholders})
            AND (
              IFNULL(l.is_reassigned, 0) = 0
              OR (
                l.is_reassigned = 1
                AND l.is_acknowledged = 1
              )
            )
          `;

            queryParams.push(...user_ids);
            countQueryParams.push(...user_ids);
          } else if (bucket !== "Open Leads") {
            getQuery += `
            AND l.assigned_to IN (${placeholders})
            AND (
              IFNULL(l.is_reassigned, 0) = 0
              OR (
                l.is_reassigned = 1
                AND l.is_acknowledged = 1
              )
            )
          `;

            countQuery += `
            AND l.assigned_to IN (${placeholders})
            AND (
              IFNULL(l.is_reassigned, 0) = 0
              OR (
                l.is_reassigned = 1
                AND l.is_acknowledged = 1
              )
            )
          `;

            queryParams.push(...user_ids);
            countQueryParams.push(...user_ids);
          }

          bucketCountQuery += `
          AND l.assigned_to IN (${placeholders})
          AND (
            IFNULL(l.is_reassigned, 0) = 0
            OR (
              l.is_reassigned = 1
              AND l.is_acknowledged = 1
            )
          )
        `;

          bucketCountQueryParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += `
          AND l.assigned_to = ?
          AND (
            IFNULL(l.is_reassigned, 0) = 0
            OR (
              l.is_reassigned = 1
              AND l.is_acknowledged = 1
            )
          )
        `;

          countQuery += `
          AND l.assigned_to = ?
          AND (
            IFNULL(l.is_reassigned, 0) = 0
            OR (
              l.is_reassigned = 1
              AND l.is_acknowledged = 1
            )
          )
        `;

          queryParams.push(user_ids);
          countQueryParams.push(user_ids);

          bucketCountQuery += `
          AND l.assigned_to = ?
          AND (
            IFNULL(l.is_reassigned, 0) = 0
            OR (
              l.is_reassigned = 1
              AND l.is_acknowledged = 1
            )
          )
        `;

          bucketCountQueryParams.push(user_ids);
        }
      }

      // =========================================================
      // 10. SEARCH
      // =========================================================

      if (search_filter) {
        const searchCondition = `
        AND (
          l.name LIKE ?
          OR l.phone LIKE ?
          OR l.email LIKE ?
          OR pt.name LIKE ?
        )
      `;

        getQuery += searchCondition;
        countQuery += searchCondition;
        bucketCountQuery += searchCondition;
        openLeadsCountQuery += searchCondition;

        const searchValue = `%${search_filter}%`;

        queryParams.push(searchValue, searchValue, searchValue, searchValue);

        countQueryParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );

        bucketCountQueryParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );

        openLeadsCountQueryParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );
      }

      // =========================================================
      // 11. LEAD TYPE
      // =========================================================

      if (lead_type) {
        getQuery += ` AND l.lead_type_id = ?`;
        countQuery += ` AND l.lead_type_id = ?`;
        bucketCountQuery += ` AND l.lead_type_id = ?`;
        openLeadsCountQuery += ` AND l.lead_type_id = ?`;

        queryParams.push(lead_type);
        countQueryParams.push(lead_type);
        bucketCountQueryParams.push(lead_type);
        openLeadsCountQueryParams.push(lead_type);
      }

      // =========================================================
      // 12. DOMAIN
      // Keep existing behavior
      // =========================================================

      if (domain) {
        getQuery += ` AND l.domain_origin LIKE '%${domain}%'`;
        countQuery += ` AND l.domain_origin LIKE '%${domain}%'`;
      }

      // =========================================================
      // 13. SUB SOURCE
      // =========================================================

      if (sub_source_id) {
        getQuery += ` AND l.lead_sub_source = ?`;
        countQuery += ` AND l.lead_sub_source = ?`;
        bucketCountQuery += ` AND l.lead_sub_source = ?`;
        openLeadsCountQuery += ` AND l.lead_sub_source = ?`;

        queryParams.push(sub_source_id);
        countQueryParams.push(sub_source_id);
        bucketCountQueryParams.push(sub_source_id);
        openLeadsCountQueryParams.push(sub_source_id);
      }

      // =========================================================
      // 14. LEAD STATUS
      // =========================================================

      if (lead_status_id) {
        getQuery += ` AND l.lead_status_id = ?`;
        countQuery += ` AND l.lead_status_id = ?`;
        bucketCountQuery += ` AND l.lead_status_id = ?`;
        openLeadsCountQuery += ` AND l.lead_status_id = ?`;

        queryParams.push(lead_status_id);
        countQueryParams.push(lead_status_id);
        bucketCountQueryParams.push(lead_status_id);
        openLeadsCountQueryParams.push(lead_status_id);
      }

      // =========================================================
      // 15. LEAD ACTION
      // =========================================================

      if (lead_action) {
        if (bucket === "Interested Leads") {
          getQuery += ` AND LOWER(ls.name) = ?`;
          countQuery += ` AND LOWER(ls.name) = ?`;

          queryParams.push(actionStr);
          countQueryParams.push(actionStr);
        } else if (bucket === "Followup Leads") {
          getQuery += ` AND LOWER(ula.name) = ?`;
          countQuery += ` AND LOWER(ula.name) = ?`;

          queryParams.push(actionStr);
          countQueryParams.push(actionStr);
        }
      }

      // =========================================================
      // 16. DATE FILTER
      // =========================================================

      if (start_date && end_date) {
        if (bucket === "Followup Leads") {
          const followupDateCondition = `
          AND (
            lh.next_follow_up_date >= ?
            AND lh.next_follow_up_date < DATE_ADD(?, INTERVAL 1 DAY)

            OR

            lh.today_followup_date >= ?
            AND lh.today_followup_date < DATE_ADD(?, INTERVAL 1 DAY)
          )
        `;

          getQuery += followupDateCondition;
          countQuery += followupDateCondition;

          queryParams.push(start_date, end_date, start_date, end_date);

          countQueryParams.push(start_date, end_date, start_date, end_date);
        } else {
          const createdDateCondition = `
          AND l.created_date >= ?
          AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
        `;

          getQuery += createdDateCondition;
          countQuery += createdDateCondition;

          queryParams.push(start_date, end_date);
          countQueryParams.push(start_date, end_date);
        }

        bucketCountQuery += `
        AND (
          ${dateFilterAll}
          OR
          ${dateFilterInterested}
        )
      `;

        bucketCountQueryParams.push(
          start_date,
          end_date,
          start_date,
          end_date,
          start_date,
          end_date,
        );

        openLeadsCountQuery += `
        AND ${dateFilterAll}
      `;

        openLeadsCountQueryParams.push(start_date, end_date);
      }

      // =========================================================
      // 17. PAGINATION
      // =========================================================

      const pageNumber = parseInt(page, 10) || 1;

      const limitNumber = parseInt(limit, 10) || 10;

      const offset = (pageNumber - 1) * limitNumber;

      if (bucket === "Followup Leads") {
        getQuery += `
        ORDER BY luh.next_follow_up_date ASC
      `;
      } else {
        getQuery += `
        ORDER BY l.created_date DESC
      `;
      }

      getQuery += `
      LIMIT ?
      OFFSET ?
    `;

      queryParams.push(limitNumber, offset);

      // =========================================================
      // 18. CACHE
      // Keep existing bucket/open cache behavior
      // =========================================================

      const cacheKey = JSON.stringify({
        start_date,
        end_date,
        region,
        preferred_mode,
        branch,
        user_ids,
        lead_status_id,
        lead_type,
        sub_source_id,
        search_filter,
      });

      let bucketCountResult;
      let openLeadsCountResult;
      let countResult;
      let result;

      // =========================================================
      // 19. EXECUTION
      // IMPORTANT:
      // Run independent queries in parallel
      // =========================================================

      // if (
      //   leadBucketCountsCache.has(cacheKey) &&
      //   openLeadsCountsCache.has(cacheKey)
      // ) {
      //   bucketCountResult = leadBucketCountsCache.get(cacheKey);

      //   openLeadsCountResult = openLeadsCountsCache.get(cacheKey);

      //   const [countRes, queryRes] = await Promise.all([
      //     pool.query(countQuery, countQueryParams),

      //     pool.query(getQuery, queryParams),
      //   ]);

      //   countResult = countRes[0];
      //   result = queryRes[0];
      // } else {
      //   const [countRes, queryRes, bucketRes, openRes] = await Promise.all([
      //     pool.query(countQuery, countQueryParams),

      //     pool.query(getQuery, queryParams),

      //     pool.query(bucketCountQuery, bucketCountQueryParams),

      //     pool.query(openLeadsCountQuery, openLeadsCountQueryParams),
      //   ]);

      //   countResult = countRes[0];

      //   result = queryRes[0];

      //   bucketCountResult = bucketRes[0];

      //   openLeadsCountResult = openRes[0];

      //   leadBucketCountsCache.set(cacheKey, bucketCountResult);

      //   openLeadsCountsCache.set(cacheKey, openLeadsCountResult);
      // }

      const cachedBucketCount = getCachedLeadEntry(
        leadBucketCountsCache,
        cacheKey,
      );
      const cachedOpenLeadsCount = getCachedLeadEntry(
        openLeadsCountsCache,
        cacheKey,
      );

      if (cachedBucketCount && cachedOpenLeadsCount) {
        bucketCountResult = cachedBucketCount;
        openLeadsCountResult = cachedOpenLeadsCount;

        const startCount = Date.now();
        const startGet = Date.now();

        const [countRes, queryRes] = await Promise.all([
          pool.query(countQuery, countQueryParams).then((res) => {
            console.log(
              `countQuery: ${Date.now() - startCount} ms (${(
                (Date.now() - startCount) /
                1000
              ).toFixed(3)} sec)`,
            );

            return res;
          }),

          pool.query(getQuery, queryParams).then((res) => {
            console.log(
              `getQuery: ${Date.now() - startGet} ms (${(
                (Date.now() - startGet) /
                1000
              ).toFixed(3)} sec)`,
            );

            return res;
          }),
        ]);

        countResult = countRes[0];
        result = queryRes[0];
      } else {
        const startAll = Date.now();

        const startCount = Date.now();
        const startGet = Date.now();
        const startBucket = Date.now();
        const startOpen = Date.now();

        const [countRes, queryRes, bucketRes, openRes] = await Promise.all([
          pool.query(countQuery, countQueryParams).then((res) => {
            console.log(
              `countQuery: ${Date.now() - startCount} ms (${(
                (Date.now() - startCount) /
                1000
              ).toFixed(3)} sec)`,
            );

            return res;
          }),

          pool.query(getQuery, queryParams).then((res) => {
            console.log(
              `getQuery: ${Date.now() - startGet} ms (${(
                (Date.now() - startGet) /
                1000
              ).toFixed(3)} sec)`,
            );

            return res;
          }),

          pool.query(bucketCountQuery, bucketCountQueryParams).then((res) => {
            console.log(
              `bucketCountQuery: ${Date.now() - startBucket} ms (${(
                (Date.now() - startBucket) /
                1000
              ).toFixed(3)} sec)`,
            );

            return res;
          }),

          pool
            .query(openLeadsCountQuery, openLeadsCountQueryParams)
            .then((res) => {
              console.log(
                `openLeadsCountQuery: ${Date.now() - startOpen} ms (${(
                  (Date.now() - startOpen) /
                  1000
                ).toFixed(3)} sec)`,
              );

              return res;
            }),
        ]);

        console.log(
          `TOTAL Promise.all: ${Date.now() - startAll} ms (${(
            (Date.now() - startAll) /
            1000
          ).toFixed(3)} sec)`,
        );

        countResult = countRes[0];
        result = queryRes[0];
        bucketCountResult = bucketRes[0];
        openLeadsCountResult = openRes[0];

        setCachedLeadEntry(leadBucketCountsCache, cacheKey, bucketCountResult);

        setCachedLeadEntry(
          openLeadsCountsCache,
          cacheKey,
          openLeadsCountResult,
        );
      }

      // =========================================================
      // 20. TOTAL
      // =========================================================

      const total = countResult[0]?.total || 0;

      // =========================================================
      // 21. SAME RESPONSE
      // =========================================================

      return {
        data: result,

        bucket_counts: {
          all: parseInt(bucketCountResult[0]?.all_leads || 0),

          hub_leads: parseInt(bucketCountResult[0]?.hub_leads || 0),

          chennai_leads: parseInt(bucketCountResult[0]?.chennai_leads || 0),

          bangalore_leads: parseInt(bucketCountResult[0]?.bangalore_leads || 0),

          valid_leads: parseInt(bucketCountResult[0]?.valid_leads || 0),

          eligible_leads: parseInt(bucketCountResult[0]?.eligible_leads || 0),

          interested_leads: parseInt(
            bucketCountResult[0]?.interested_leads || 0,
          ),

          sales_ready: parseInt(bucketCountResult[0]?.sale_ready || 0),

          followup_leads: parseInt(bucketCountResult[0]?.followup_leads || 0),

          joinings: parseInt(bucketCountResult[0]?.joinings || 0),

          open_leads: parseInt(openLeadsCountResult[0]?.open_leads || 0),
        },

        valid_lead_actions: {
          validated: parseInt(bucketCountResult[0]?.validated_leads || 0),

          need_screening: parseInt(bucketCountResult[0]?.need_screening || 0),

          junk: parseInt(bucketCountResult[0]?.junk_leads || 0),
        },

        eligible_lead_actions: {
          communicated: parseInt(
            bucketCountResult[0]?.communicated_eligible_leads || 0,
          ),

          not_communicated: parseInt(
            bucketCountResult[0]?.not_communicated_eligible_leads || 0,
          ),

          no_response: parseInt(
            bucketCountResult[0]?.no_response_eligible_leads || 0,
          ),
        },

        interested_lead_actions: {
          all: parseInt(bucketCountResult[0]?.interested_leads || 0),

          super_hot: parseInt(bucketCountResult[0]?.super_hot || 0),

          hot: parseInt(bucketCountResult[0]?.hot || 0),

          warm: parseInt(bucketCountResult[0]?.warm || 0),

          cold: parseInt(bucketCountResult[0]?.cold || 0),

          dormant: parseInt(bucketCountResult[0]?.dormant || 0),

          not_interested: parseInt(bucketCountResult[0]?.not_interested || 0),
        },

        followup_actions: {
          sales_ready_leads: parseInt(
            bucketCountResult[0]?.sales_ready_leads || 0,
          ),

          highly_interested_leads: parseInt(
            bucketCountResult[0]?.highly_interested_leads || 0,
          ),

          interested_leads: parseInt(
            bucketCountResult[0]?.followup_interested_leads || 0,
          ),

          exploring_leads: parseInt(bucketCountResult[0]?.exploring_leads || 0),

          not_responding_leads: parseInt(
            bucketCountResult[0]?.not_responding_leads || 0,
          ),

          not_interested_leads: parseInt(
            bucketCountResult[0]?.not_interested_leads || 0,
          ),
        },

        pagination: {
          total: parseInt(total),

          page: pageNumber,

          limit: limitNumber,

          totalPages: Math.ceil(total / limitNumber),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },
  getLeadsOnly: async (
    start_date,
    end_date,
    search_filter,
    user_ids,
    course_ids,
    page,
    limit,
    region,
    branch,
  ) => {
    try {
      const queryParams = [];
      const countParams = [];
      const regionParams = [];

      // Get customers query
      let getQuery = `SELECT
                        l.id,
                        l.user_id,
                        l.assigned_to AS lead_assigned_to_id,
                        au.user_name AS lead_assigned_to_name,
                        au.view_user_id as lead_assigned_to_view_user_id,
                        l.name,
                        l.phone_code,
                        l.phone,
                        l.whatsapp_phone_code,
                        l.whatsapp,
                        l.email,
                        l.country,
                        l.state,
                        l.domain_origin,
                        l.district AS area_id,
                        l.primary_course_id,
                        t.name as course_name,
                        t.id as course_id,
                        l.primary_fees,
                        l.price_category,
                        l.secondary_course_id,  
                        l.secondary_fees,
                        l.lead_type_id,
                        l.lead_status_id,
                        l.next_follow_up_date,
                        l.expected_join_date,
                        aub.id as branch_id,
                        aub.name as 'place_of_sale_name',
                        l.batch_track_id,
                        l.comments,
                        l.created_date,
                        l.re_assigned_date,
                        l.is_reassigned,
                        l.lead_score,
                        l.assigned_manager,
                        l.branch_manager_id,
                        l.lead_sub_source,
                        
                        l.referral_name,
                      
                        l.preferred_mode,
                       
                        l.preferred_batch,
                      
                        l.counsel,
                        l.lead_score,
                        ls.name AS lead_status,
                        
                        l.assigned_branch_id
                    FROM lead_master AS l
                     LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        left join technologies as t on t.id = l.primary_course_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
        LEFT JOIN lead_status AS ls ON ls.id = l.lead_status_id
                    WHERE 1 = 1 AND NOT EXISTS (
    SELECT 1
    FROM customers AS c
    WHERE c.lead_id = l.id
)`;
      // Get pagination count query
      let countQuery = `SELECT
                              COUNT(l.id) AS total
                                           FROM lead_master AS l
                     LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        left join technologies as t on t.id = l.primary_course_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
                    WHERE 1 = 1 AND NOT EXISTS (
    SELECT 1
    FROM customers AS c
    WHERE c.lead_id = l.id
)`;

      let regionQuery = `SELECT
                             aub.id AS user_branch_id,
                             aur.id AS user_region_id,
                             COUNT(l.id) AS total_count,
                                SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'  THEN 1 ELSE 0 END) AS chennai_region,
                                SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'  THEN 1 ELSE 0 END) AS bangalore_region,
                                SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'  THEN 1 ELSE 0 END) AS hub_region,
                                SUM(CASE WHEN (l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' OR l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' OR l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%') THEN 1 ELSE 0 END) AS region_branch_count
                                        FROM lead_master AS l
                     LEFT JOIN users AS au ON au.user_id = l.assigned_to
        LEFT JOIN branches AS aub ON aub.id = au.branch_id
        left join technologies as t on t.id = l.primary_course_id
        LEFT JOIN region AS aur ON aur.id = aub.region_id
                    WHERE 1 = 1 AND NOT EXISTS (
    SELECT 1
    FROM customers AS c
    WHERE c.lead_id = l.id
)`;

      // Handle user_ids parameter for both queries
      if (user_ids && Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");
        const userFilter = ` AND l.assigned_to IN (${placeholders})`;
        getQuery += userFilter;
        countQuery += userFilter;
        regionQuery += userFilter;
        queryParams.push(...user_ids);
        countParams.push(...user_ids);
        regionParams.push(...user_ids);
      }

      if (course_ids && Array.isArray(course_ids) && course_ids.length > 0) {
        const placeholders = course_ids.map(() => "?").join(", ");
        const userFilter = ` AND l.primary_course_id IN (${placeholders})`;
        getQuery += userFilter;
        countQuery += userFilter;
        regionQuery += userFilter;
        queryParams.push(...course_ids);
        countParams.push(...course_ids);
        regionParams.push(...course_ids);
      }

      // Add date range filter
      if (start_date && end_date) {
        const dateFilter = `
    AND l.created_date >= ?
    AND l.created_date < DATE_ADD(?, INTERVAL 1 DAY)
  `;

        getQuery += dateFilter;
        countQuery += dateFilter;
        regionQuery += dateFilter;

        queryParams.push(start_date, end_date);
        countParams.push(start_date, end_date);
        regionParams.push(start_date, end_date);
      }

      if (region) {
        getQuery += ` AND aur.id = ?`;
        countQuery += ` AND aur.id = ?`;
        queryParams.push(region);
        countParams.push(region);
      }

      if (branch) {
        getQuery += ` AND aub.id = ?`;
        countQuery += ` AND aub.id = ?`;
        queryParams.push(branch);
        countParams.push(branch);
      }

      // search filter
      if (search_filter) {
        const filterQuery = ` AND ( l.name LIKE ?
            OR l.phone LIKE ?
            OR l.email LIKE ?)`;
        getQuery += filterQuery;
        countQuery += filterQuery;
        regionQuery += filterQuery;
        queryParams.push(
          `%${search_filter}%`,
          `%${search_filter}%`,
          `%${search_filter}%`,
        );
        countParams.push(
          `%${search_filter}%`,
          `%${search_filter}%`,
          `%${search_filter}%`,
        );
        regionParams.push(
          `%${search_filter}%`,
          `%${search_filter}%`,
          `%${search_filter}%`,
        );
      }

      regionQuery += ` GROUP BY aub.id, aur.id`;

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      // Add pagination to main query
      getQuery += ` ORDER BY l.id DESC LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      // Fetch all required data concurrently
      const [[countResult], [result], [regionResult], branchCatalog] =
        await Promise.all([
          pool.query(countQuery, countParams),
          pool.query(getQuery, queryParams),
          pool.query(regionQuery, regionParams),
          getBranchCatalog(),
        ]);

      // Get total count & roll up region/branch counts
      const total = countResult[0]?.total || 0;
      const branchCountMap = new Map();
      let chennai = 0;
      let bangalore = 0;
      let hub = 0;
      let total_count = 0;

      const filterRegionId = region ? Number(region) : null;
      const filterBranchId = branch ? Number(branch) : null;

      (regionResult || []).forEach((row) => {
        if (row.user_branch_id != null) {
          const bId = Number(row.user_branch_id);
          branchCountMap.set(
            bId,
            (branchCountMap.get(bId) || 0) +
              Number(row.region_branch_count || 0),
          );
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
          total_count += Number(row.total_count || 0);
          chennai += Number(row.chennai_region || 0);
          bangalore += Number(row.bangalore_region || 0);
          hub += Number(row.hub_region || 0);
        }
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region,
      );

      // Return customer result

      return {
        leads: result,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
        chennai_region: parseInt(chennai),
        bangalore_region: parseInt(bangalore),
        hub_region: parseInt(hub),
        total_count: parseInt(total_count),
        branch_counts,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getCommunicationStatus: async () => {
    try {
      const [result] = await pool.query(
        `SELECT id, name FROM communication_master WHERE is_active = 1`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getContactModes: async () => {
    try {
      const [result] = await pool.query(
        `SELECT id, name FROM contact_mode WHERE is_active = 1`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadSubCategory: async (category_id) => {
    try {
      const [result] = await pool.query(
        `SELECT
            c.id AS sub_category_id,
            c.category_id,
            l.name AS category_name,
            c.sub_category
        FROM
            lead_sub_category AS c
        INNER JOIN lead_type AS l ON
            c.category_id = l.id
        WHERE
            c.category_id = ? AND c.is_active = 1`,
        [category_id],
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getClassMode: async () => {
    try {
      const [result] = await pool.query(
        `SELECT id, name FROM class_mode WHERE is_active = 1`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getLeadById: async (lead_id) => {
    try {
      let getQuery = `SELECT
                        l.id,
                        l.user_id,
                        u.user_name,
                        u.view_user_id,
                        l.assigned_to AS lead_assigned_to_id,
                        au.user_name AS lead_assigned_to_name,
                        au.view_user_id AS lead_assigned_to_view_user_id,
                        l.name,
                        l.phone_code,
                        l.phone,
                        l.whatsapp_phone_code,
                        l.whatsapp,
                        l.email,
                        l.country,
                        l.state,
                        l.domain_origin,
                        l.district AS area_id,
                        a.name AS district,
                        l.primary_course_id,
                        pt.name AS primary_course,
                        l.primary_fees,
                        l.price_category,
                        l.secondary_course_id,
                        st.name AS secondary_course,
                        l.secondary_fees,
                        l.lead_type_id,
                        lt.name AS lead_type,
                        COALESCE(luh.lead_status_id, l.lead_status_id) AS lead_status_id,
                        ls.name AS lead_status,
                        l.next_follow_up_date,
                        lh.next_followup_time,
                        l.expected_join_date,
                        l.branch_id,
                        b.name AS branch_name,
                        l.batch_track_id,
                        bt.name AS batch_track,
                        COALESCE(NULLIF(luh.comments, ''), l.comments) AS comments,
                        l.created_date,
                        CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END AS is_customer_reg,
                        c.id AS customer_id,
                        r.name AS region_name,
                        r.id AS region_id,
                        lh.id AS lead_history_id,
                        lh.lead_action_id,
                        la.name AS lead_action_name,
                        l.re_assigned_date,
                        l.is_reassigned,
                        l.lead_score,
                        l.assigned_manager as assigned_region_manager_user_id,
                        m.user_name AS assigned_region_manager_name,
                        m.view_user_id as assigned_region_manager_view_user_id,
                        l.branch_manager_id as assigned_branch_manager_user_id,
                        bm.user_name AS assigned_branch_manager_name, 
                        bm.view_user_id as assigned_branch_manager_view_user_id,
                        l.lead_sub_source,
                        lss.sub_category AS lead_sub_source_name,
                        l.referral_name,
                        l.preferred_mode,
                        cmo.name AS preferred_mode_name,
                        l.preferred_batch,
                        ba.name AS preferred_batch_name,
                        l.counsel,
                        l.counsel_type,
                        l.preferred_branch_id,
                        pb.name AS preferred_branch_name,
                        COALESCE(lh.communication_status, luh.communication_status) AS communication_status_id,
                        COALESCE(cm.name, luh_cm.name) AS communication_status_name,
                        COALESCE(lh.contact_mode, luh.contact_mode) AS contact_mode_id,
                        COALESCE(cm1.name, luh_cm1.name) AS contact_mode_name,
                        l.assigned_branch_id,
                        ab.name AS assigned_branch_name
                    FROM
                        lead_master AS l
                    LEFT JOIN users AS u ON u.user_id = l.user_id
                    LEFT JOIN users AS au ON au.user_id = l.assigned_to
                    LEFT JOIN technologies AS pt ON pt.id = l.primary_course_id
                    LEFT JOIN technologies AS st ON st.id = l.secondary_course_id
                    LEFT JOIN lead_type AS lt ON lt.id = l.lead_type_id
                    LEFT JOIN region AS r ON r.id = l.region_id
                    LEFT JOIN branches AS b ON b.id = l.branch_id
                    LEFT JOIN batch_track AS bt ON bt.id = l.batch_track_id
                    LEFT JOIN customers AS c ON c.lead_id = l.id
                    LEFT JOIN areas AS a ON a.id = l.district
                    LEFT JOIN branches AS ab ON ab.id = l.assigned_branch_id
                    LEFT JOIN branches AS pb ON pb.id = l.preferred_branch_id
                    LEFT JOIN lead_follow_up_history AS lh ON lh.id = (
                      SELECT MAX(id) FROM lead_follow_up_history WHERE lead_id = l.id
                    )
                    LEFT JOIN lead_follow_up_history AS luh ON luh.id = (
                      SELECT MAX(id) FROM lead_follow_up_history WHERE lead_id = l.id AND is_updated = 1
                    )
                    LEFT JOIN lead_status AS ls ON ls.id = COALESCE(luh.lead_status_id, l.lead_status_id)
                    LEFT JOIN communication_master AS cm ON
                      lh.communication_status = cm.id
                    LEFT JOIN communication_master AS luh_cm ON
                      luh.communication_status = luh_cm.id
                    LEFT JOIN contact_mode AS cm1 ON
                      lh.contact_mode = cm1.id
                    LEFT JOIN contact_mode AS luh_cm1 ON
                      luh.contact_mode = luh_cm1.id
                    LEFT JOIN lead_action AS la ON
                    	la.id = lh.lead_action_id
                    LEFT JOIN users AS m ON m.user_id = l.assigned_manager
                    LEFT JOIN users AS bm ON bm.user_id = l.branch_manager_id
                    LEFT JOIN lead_sub_category AS lss ON lss.id = l.lead_sub_source
                    LEFT JOIN class_mode AS cmo ON cmo.id = l.preferred_mode
                    LEFT JOIN batch_track AS ba ON ba.id = l.preferred_batch
                    WHERE l.id = ?`;

      const [result] = await pool.query(getQuery, [lead_id]);

      const [historyResult] = await pool.query(
        `SELECT
            lh.id,
            lh.lead_id,
            lh.comments,
            lh.updated_by,
            u.user_name,
            u.view_user_id,
            lh.updated_date,
            lh.lead_action_id,
            la.name AS lead_action_name,
            lh.lead_status_id,
            ls.name AS lead_status_name,
            lh.communication_status,
            cm.name AS communication_status_name,
            lh.contact_mode,
            cm1.name AS contact_mode_name,
             (
          SELECT lh2.next_follow_up_date
          FROM lead_follow_up_history AS lh2
          WHERE lh2.lead_id = lh.lead_id
            AND lh2.id > lh.id
          ORDER BY lh2.id ASC
          LIMIT 1
      ) AS next_follow_up_date,
            lh.next_followup_time,
            lh.interest_rate,
            lh.lead_score,
            lh.response_status
        FROM
            lead_follow_up_history AS lh
        LEFT JOIN users AS u ON
            lh.updated_by = u.user_id
        LEFT JOIN lead_action AS la ON
            lh.lead_action_id = la.id
        LEFT JOIN lead_status AS ls ON
            lh.lead_status_id = ls.id
        LEFT JOIN communication_master AS cm ON
            lh.communication_status = cm.id
        LEFT JOIN contact_mode AS cm1 ON
            lh.contact_mode = cm1.id
        WHERE
            lh.is_updated = 1 AND lh.lead_id = ?
        ORDER BY lh.id ASC`,
        [lead_id],
      );

      return {
        ...result[0],
        lead_score: result[0]?.lead_score ?? (await getLeadScore(lead_id)),
        history: historyResult,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  acknowledgeLead: async (
    lead_id,
    acknowledged_by,
    acknowledged_date,
    is_self_assigned,
  ) => {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      const [existingRows] = await conn.query(
        `SELECT assigned_to, is_acknowledged, user_id FROM lead_master WHERE id = ? FOR UPDATE`,
        [lead_id],
      );

      if (!existingRows || existingRows.length === 0) {
        throw new Error("Lead not found");
      }

      const existing = existingRows[0];

      if (
        existing.assigned_to === null &&
        existing.user_id === acknowledged_by
      ) {
        throw new Error("Unable to pick because you marked this lead as Open");
      }

      if (
        existing.is_acknowledged === 1 ||
        (existing.assigned_to !== null &&
          existing.assigned_to !== acknowledged_by)
      ) {
        throw new Error("The lead is already picked");
      }

      const [result] = await conn.query(
        `UPDATE lead_master SET is_acknowledged = 1, acknowledged_by = ?, acknowledged_date = ?, assigned_to = COALESCE(assigned_to, ?), is_self_assigned = 0 WHERE id = ? AND is_acknowledged = 0 AND ((assigned_to IS NULL AND user_id <> ?) OR assigned_to = ?)`,
        [
          acknowledged_by,
          acknowledged_date,
          acknowledged_by,
          lead_id,
          acknowledged_by,
          acknowledged_by,
        ],
      );

      if (result.affectedRows === 0) {
        throw new Error("The lead is already picked");
      }

      if (!is_self_assigned) {
        await conn.query(
          `UPDATE lead_master SET consigned_id = ? WHERE id = ?`,
          [existing.user_id, lead_id],
        );
      } else {
        const [latestFollowup] = await conn.query(
          `SELECT lf.id, la.name as lead_action FROM lead_follow_up_history AS lf LEFT JOIN lead_action AS la ON la.id = lf.lead_action_id WHERE lf.lead_id = ? ORDER BY lf.id DESC LIMIT 1`,
          [lead_id],
        );

        if (latestFollowup && latestFollowup.length > 0) {
          if (latestFollowup[0].lead_action != "Not Interested") {
            await conn.query(
              `UPDATE lead_follow_up_history SET next_follow_up_date = CURRENT_DATE() WHERE id = ?`,
              [latestFollowup[0].id],
            );
          }
        }
      }

      const [getUser] = await conn.query(
        `SELECT user_name FROM users WHERE user_id = ?`,
        [acknowledged_by],
      );

      await conn.query(
        `INSERT INTO lead_track(lead_id, lead_status, status_date, updated_by)
            VALUES(?,?,?,?)`,
        [
          lead_id,
          `Lead acknowledged by sales person - ${getUser[0]?.user_name || ""} - ${acknowledged_by}`,
          acknowledged_date,
          acknowledged_by,
        ],
      );

      await conn.commit();
      return result.affectedRows;
    } catch (error) {
      await conn.rollback();
      throw new Error(error.message);
    } finally {
      conn.release();
    }
  },

  dormantToInterested: async (
    lead_id,
    next_follow_up_date,
    updated_by,
    updated_date,
    lead_action_id,
    comments,
    communication_status,
    contact_mode,
    interest_rate,
    response_status,
    preferred_branch_id = null,
    counsel_type = null,
    lead_score = 0,
    counsel = null,
    lead_temperature_id = null,
  ) => {
    try {
      const [isLeadExists] = await pool.query(
        `SELECT
            lm.id,
            ls.name
        FROM lead_master AS lm
        INNER JOIN lead_status AS ls ON
            ls.id = lm.lead_status_id
        WHERE lm.id = ?`,
        [lead_id],
      );

      if (!isLeadExists || isLeadExists.length === 0) {
        throw new Error("Lead not found");
      }

      if (
        isLeadExists[0].name !== "Dormant" &&
        isLeadExists[0].name !== "Junk" &&
        isLeadExists[0].name !== "Not Interested"
      ) {
        throw new Error("Lead is not in Dormant or Not Interested state");
      }

      const [isHot] = await pool.query(
        `SELECT id FROM lead_status WHERE name = ?`,
        ["Hot"],
      );

      const targetTempId = lead_temperature_id || isHot[0].id;
      const resolvedCounselType =
        counsel === "Given" || counsel === "Demo Scheduled"
          ? counsel_type || null
          : null;

      const [result] = await pool.query(
        `UPDATE lead_master
         SET lead_status_id = ?,
             next_follow_up_date = ?,
             comments = COALESCE(NULLIF(?, ''), comments),
             lead_score = COALESCE(?, lead_score),
             counsel = COALESCE(?, counsel),
             counsel_type = CASE WHEN ? IS NOT NULL THEN ? ELSE counsel_type END
         WHERE id = ?`,
        [
          targetTempId,
          next_follow_up_date,
          comments,
          lead_score !== null && lead_score !== undefined ? lead_score : null,
          counsel || null,
          counsel || null,
          resolvedCounselType,
          lead_id,
        ],
      );

      await pool.query(
        `INSERT INTO lead_track(
          lead_id,
          lead_status,
          status_date,
          updated_by
       )
       VALUES (?, ?, ?, ?)`,
        [
          lead_id,
          `Lead converted from ${isLeadExists[0].name} to Hot - ${updated_by} - ${updated_date}`,
          updated_date,
          updated_by,
        ],
      );

      await pool.query(
        `INSERT INTO lead_follow_up_history(
            lead_id,
            lead_action_id,
            lead_status_id,
            comments,
            updated_by,
            updated_date,
            is_updated,
            communication_status,
            contact_mode,
            interest_rate,
            response_status
        )
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          lead_id,
          lead_action_id,
          targetTempId,
          comments,
          updated_by,
          updated_date,
          1,
          communication_status,
          contact_mode,
          interest_rate,
          response_status,
        ],
      );

      await pool.query(
        `INSERT INTO lead_track(
          lead_id,
          lead_status,
          status_date,
          updated_by
       )
       VALUES (?, ?, ?, ?)`,
        [lead_id, `Initial follow up completed`, updated_date, updated_by],
      );

      await pool.query(
        `INSERT INTO lead_follow_up_history(
          lead_id,
          next_follow_up_date,
          is_updated
       )
       VALUES (?, ?, ?)`,
        [lead_id, next_follow_up_date, 0],
      );

      // 9. Insert next follow-up tracking
      await pool.query(
        `INSERT INTO lead_track(
          lead_id,
          lead_status,
          status_date,
          updated_by
       )
       VALUES (?, ?, ?, ?)`,
        [
          lead_id,
          `Next follow scheduled on ${next_follow_up_date}`,
          updated_date,
          updated_by,
        ],
      );

      // await pool.query(
      //   `UPDATE lead_follow_up_history SET is_updated = 1 WHERE lead_id = ?`,
      //   [lead_id],
      // );

      // // const [isInterested] = await pool.query(
      // //   `SELECT id FROM lead_action WHERE name = ?`,
      // //   ["Interested"],
      // // );

      // await pool.query(
      //   `INSERT INTO lead_follow_up_history(lead_id, next_follow_up_date) VALUES(?, ?)`,
      //   [lead_id, next_follow_up_date],
      // );

      // await pool.query(
      //   `INSERT INTO lead_follow_up_history(lead_id, next_follow_up_date) VALUES(?, ?)`,
      //   [lead_id, next_follow_up_date],
      // );

      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  leadSelfAssign: async (
    lead_id,
    updated_date,
    updated_by,
    assigned_to,
    next_follow_up_date,
    assigned_manager,
    branch_manager_id,
    assigned_branch_id,
  ) => {
    try {
      const [getLead] = await pool.query(
        `SELECT id, assigned_count, DATE(re_assigned_date) AS re_assigned_date, CURRENT_DATE() AS today FROM lead_master WHERE id = ?`,
        [lead_id],
      );

      if (!getLead || getLead.length === 0) {
        throw new Error("Lead not found");
      }

      if (getLead[0].re_assigned_date === getLead[0].today) {
        throw new Error("Lead is already assigned");
      }

      const newAssignedCount = getLead[0].assigned_count + 1;

      // const [leadStatus] = await pool.query(
      //   `SELECT id, name FROM lead_status WHERE name = 'Hot'`,
      // );

      await pool.query(
        `UPDATE lead_master SET assigned_to = ?, assigned_count = ?, is_reassigned = 1, re_assigned_date = ?, next_follow_up_date = ?, is_acknowledged = 0, acknowledged_by = ?, acknowledged_date = ?, assigned_manager = ?, branch_manager_id = ?, assigned_branch_id = ?, is_self_assigned = 1 WHERE id = ?`,
        [
          assigned_to,
          newAssignedCount,
          updated_date,
          next_follow_up_date,
          null,
          null,
          assigned_manager,
          branch_manager_id,
          assigned_branch_id,
          // leadStatus[0].id,
          lead_id,
        ],
      );

      await pool.query(
        `INSERT INTO lead_track(
          lead_id,
          lead_status,
          status_date,
          updated_by
       )
       VALUES (?, ?, ?, ?)`,
        [
          lead_id,
          `Lead self assigned to ${assigned_to}`,
          updated_date,
          updated_by,
        ],
      );

      return true;
    } catch (error) {
      throw new Error(error.message);
    }
  },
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

async function getLeadScore(lead_id) {
  try {
    const [result] = await pool.query(
      `SELECT
          lm.id AS lead_id,
          lh.id AS history_id,
          lh.comments,
          lm.counsel,
          lm.expected_join_date,
          cs.name AS communication_status_name,
          cm.name AS contact_mode_name,
          la.name AS lead_action_name
      FROM
          lead_master AS lm
      LEFT JOIN lead_follow_up_history AS lh ON lh.id = (
          SELECT MAX(id) FROM lead_follow_up_history WHERE lead_id = lm.id
      )
      LEFT JOIN communication_master AS cs ON
        cs.id = lh.communication_status
      LEFT JOIN contact_mode AS cm ON
        cm.id = lh.contact_mode
      LEFT JOIN lead_action AS la ON
        la.id = lh.lead_action_id
      WHERE
          lm.id = ?`,
      [lead_id],
    );

    if (!result || result.length === 0) {
      return 0;
    }

    let contactConnected = 0;
    let interested = 0;
    let demoAttended = 0;
    let budgetDiscussed = 0;
    let joinThisMonth = 0;
    let leadScore = 0;

    const record = result[0];

    if (
      record.communication_status_name &&
      record.communication_status_name !== "Not Communicated"
    ) {
      contactConnected = 10;
    }

    if (
      record.lead_action_name === "Interested" ||
      record.lead_action_name === "Highly Interested"
    ) {
      interested = 20;
    }

    if (record.counsel === "Given") {
      demoAttended = 20;
    }

    if (
      record.lead_action_name !== "Lead Lost" &&
      record.lead_action_name !== "Service Not Available"
    ) {
      budgetDiscussed = 20;
    }

    if (record.expected_join_date) {
      const expectedJoinDate = new Date(record.expected_join_date);
      const currentDate = new Date();

      if (
        expectedJoinDate.getMonth() === currentDate.getMonth() &&
        expectedJoinDate.getFullYear() === currentDate.getFullYear()
      ) {
        joinThisMonth = 30;
      }
    }
    leadScore =
      contactConnected +
      interested +
      demoAttended +
      budgetDiscussed +
      joinThisMonth;
    return leadScore;
  } catch (error) {
    throw new Error(error.message);
  }
}

async function getLeadTemperature(leadCreatedDate) {
  const today = new Date();

  const ageInDays = Math.floor(
    (today - new Date(leadCreatedDate)) / (1000 * 60 * 60 * 24),
  );

  let leadTemperature = "Dormant";

  if (ageInDays <= 7) {
    leadTemperature = "Super Hot";
  } else if (ageInDays <= 15) {
    leadTemperature = "Hot";
  } else if (ageInDays <= 30) {
    leadTemperature = "Warm";
  } else if (ageInDays <= 45) {
    leadTemperature = "Cold";
  }

  const [getLeadTemperature] = await pool.query(
    `SELECT id, name FROM lead_status WHERE is_active = 1 AND name = ?`,
    [leadTemperature],
  );
  return getLeadTemperature[0];
}

function getNextFollowUpDate(leadTemperature, followUpCompletedDate) {
  const frequencyMap = {
    "Super Hot": 1,
    Hot: 2,
    Warm: 3,
    Cold: 7,
    Dormant: 7,
  };

  const nextDate = new Date(followUpCompletedDate);

  nextDate.setDate(nextDate.getDate() + frequencyMap[leadTemperature]);

  return nextDate;
}

async function getJoiningScore(expected_join_date, lead_id) {
  let joining = 0;

  if (expected_join_date && lead_id) {
    const [leadCreatedDate] = await pool.query(
      `SELECT created_date
       FROM lead_master
       WHERE id = ?`,
      [lead_id],
    );

    if (leadCreatedDate.length > 0) {
      const createdDate = new Date(leadCreatedDate[0].created_date);
      const expectedJoinDate = new Date(expected_join_date);

      const diffInDays = Math.ceil(
        (expectedJoinDate - createdDate) / (1000 * 60 * 60 * 24),
      );

      joining = diffInDays >= 0 && diffInDays < 30 ? 30 : 0;
    }
  }

  return joining;
}

const LeadModelMethodsToPatch = [
  "insertLead",
  "updateFollowUp",
  "updateLead",
  "assignLead",
  "websiteLead",
  "websiteLeadForClassroom",
  "updateQuality",
  "updateQualityFollowup",
  "updateJunkValue",
  "moveToTrash",
  "assignLiveLead",
  "manualAssign",
  "updateLeadStatus",
  "leadReEntry",
  "acknowledgeLead",
  "dormantToInterested",
  "leadSelfAssign",
];

for (const method of LeadModelMethodsToPatch) {
  if (typeof LeadModel[method] === "function") {
    const original = LeadModel[method];
    LeadModel[method] = async function (...args) {
      const res = await original.apply(this, args);
      LeadModel.clearLeadCache();
      return res;
    };
  }
}

module.exports = LeadModel;
