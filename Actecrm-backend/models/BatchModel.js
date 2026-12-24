const pool = require("../config/dbconfig");
const { CONSTANT_STATUS } = require("../constants/constant");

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

const BatchModel = {
  createBatch: async (
    batch_name,
    trainer_id,
    region_id,
    branch_id,
    customers,
    created_by,
    created_date,
    status,
    start_date,
    end_date,
    start_time,
    end_time,
    course_id,
    type,
    batch_timing_id,
  ) => {
    try {
      let affectedRows = 0;
      const [isBatchExists] = await pool.query(
        `SELECT id FROM batch_master WHERE batch_name = ?`,
        [batch_name],
      );

      if (isBatchExists.length > 0)
        throw new Error("Batch name already exists");

      if (
        customers !== undefined ||
        !Array.isArray(customers) ||
        customers.length > 0
      ) {
        // Extract customer_id values
        const customerIds = customers.map((c) => c.customer_id);

        const placeholders = customerIds.map(() => "?").join(",");

        const [isCusExists] = await pool.query(
          `SELECT customer_id 
          FROM batch_trans 
          WHERE customer_id IN (${placeholders})`,
          customerIds,
        );

        if (isCusExists.length > 0) {
          const foundIds = isCusExists.map((r) => r.customer_id);
          throw new Error(
            `Customer Id(s): ${foundIds.join(", ")} already mapped`,
          );
        }
      }

      const [batchcount] = await pool.query(
        `SELECT IFNULL(MAX(id), 0) AS id FROM batch_master`,
      );

      if (type == "batch") {
        console.log("batch");
        // let batchNumber;

        // if (batchcount[0].id === 0) {
        //   batchNumber = "B0001";
        // } else {
        //   const id = batchcount[0].id;
        //   batchNumber = "B" + String(id).padStart(4, "0");
        // }

        const [latestBatch] = await pool.query(`
  SELECT MAX(CAST(SUBSTRING(batch_number, 2) AS UNSIGNED)) AS latest_number
  FROM batch_master
  WHERE batch_number IS NOT NULL
`);

        const nextNumber = (latestBatch[0].latest_number || 0) + 1;

        const batchNumber = "B" + String(nextNumber).padStart(4, "0");

        const [insertBatch] = await pool.query(
          `INSERT INTO batch_master(
            batch_name,
            batch_number,
            type,
            trainer_id,
            region_id,
            branch_id,
            created_by,
            created_date,
            status,
            start_date,
            end_date,
            start_time,
            end_time,
            course_id,
            batch_timing_id
        )
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            batch_name,
            batchNumber,
            type,
            trainer_id,
            region_id,
            branch_id,
            created_by,
            created_date,
            status,
            start_date,
            end_date,
            start_time,
            end_time,
            course_id,
            batch_timing_id,
          ],
        );

        affectedRows += insertBatch.affectedRows;

        if (
          customers !== undefined ||
          !Array.isArray(customers) ||
          customers.length > 0
        ) {
          for (const customer of customers) {
            const [insertCustomer] = await pool.query(
              `INSERT INTO batch_trans(
                batch_master_id,
                customer_id
            )
            VALUES(?, ?)`,
              [insertBatch.insertId, customer.customer_id],
            );

            affectedRows += insertCustomer.affectedRows;
          }
        }
      } else if (type == "group") {
        console.log("group");
        const [latestBatch] = await pool.query(`
  SELECT MAX(CAST(SUBSTRING(group_number, 2) AS UNSIGNED)) AS latest_number
  FROM batch_master
  WHERE group_number IS NOT NULL
`);

        const nextNumber = (latestBatch[0].latest_number || 0) + 1;

        const batchNumber = "G" + String(nextNumber).padStart(4, "0");

        const [insertBatch] = await pool.query(
          `INSERT INTO batch_master(
            batch_name,
            group_number,
            type,
            trainer_id,
            region_id,
            branch_id,
            created_by,
            created_date,
            status,
            start_date,
            end_date,
            start_time,
            end_time,
            course_id,
            batch_timing_id
        )
        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            batch_name,
            batchNumber,
            type,
            trainer_id,
            region_id,
            branch_id,
            created_by,
            created_date,
            status,
            start_date,
            end_date,
            start_time,
            end_time,
            course_id,
            batch_timing_id,
          ],
        );

        affectedRows += insertBatch.affectedRows;

        if (
          customers !== undefined ||
          !Array.isArray(customers) ||
          customers.length > 0
        ) {
          for (const customer of customers) {
            const [insertCustomer] = await pool.query(
              `INSERT INTO batch_trans(
                batch_master_id,
                customer_id
            )
            VALUES(?, ?)`,
              [insertBatch.insertId, customer.customer_id],
            );

            affectedRows += insertCustomer.affectedRows;
          }
        }
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getBatches: async (
    trainer_id,
    batch_id,
    start_date,
    end_date,
    region_id,
    branch_id,
    customer_search_filter,
    type,
  ) => {
    try {
      const baseWhereParts = [`WHERE 1 = 1 AND bm.is_active = 1`];
      const baseParams = [];

      if (batch_id) {
        baseWhereParts.push(`AND bm.id = ?`);
        baseParams.push(batch_id);
      }

      if (trainer_id) {
        baseWhereParts.push(`AND bm.trainer_id = ?`);
        baseParams.push(trainer_id);
      }

      if (start_date && end_date) {
        baseWhereParts.push(`
          AND (
            (
              bm.start_date IS NOT NULL
              AND bm.end_date IS NOT NULL
              AND CAST(bm.start_date AS DATE) <= ?
              AND CAST(bm.end_date AS DATE) >= ?
            )
            OR
            (
              bm.start_date IS NULL
              AND bm.end_date IS NULL
              AND bm.created_date >= ?
              AND bm.created_date < DATE_ADD(?, INTERVAL 1 DAY)
            )
          )`);
        baseParams.push(end_date, start_date, start_date, end_date);
      }

      if (type) {
        baseWhereParts.push(`AND bm.type = ?`);
        baseParams.push(type);
      }

      const batchWhereParts = [...baseWhereParts];
      const batchParams = [...baseParams];

      if (region_id) {
        batchWhereParts.push(`AND bm.region_id = ?`);
        batchParams.push(region_id);
      }

      if (branch_id) {
        batchWhereParts.push(`AND bm.branch_id = ?`);
        batchParams.push(branch_id);
      }

      const batchQuery = `SELECT
                            bm.id AS batch_id,
                            bm.batch_number,
                            bm.batch_name,
                            bm.trainer_id,
                            t.name AS trainer_name,
                            bm.region_id,
                            r.name AS region_name,
                            bm.branch_id,
                            b.name AS branch_name,
                            bm.created_date,
                            bm.status as batch_status,
                            bm.start_date as batch_start_date,
                            bm.end_date as batch_end_date,
                            bm.start_time as batch_start_time,
                            bm.end_time as batch_end_time,
                            tg.name as batch_course_name,
                            bm.course_id as batch_course_id,
                            bm.type,
                            bm.group_number,
                            bm.batch_timing_id,
                            bs.name as batch_timing_name
                        FROM
                            batch_master AS bm
                        INNER JOIN region AS r ON
                            r.id = bm.region_id
                        INNER JOIN branches AS b ON
                            b.id = bm.branch_id
                        LEFT JOIN trainer AS t ON
                            t.id = bm.trainer_id
                        LEFT JOIN technologies tg ON tg.id = bm.course_id
                        LEFT JOIN batches bs ON bs.id = bm.batch_timing_id
                        ${batchWhereParts.join(" ")}
                        ORDER BY bm.id DESC`;

      const hasRegionOrBranchFilter = Boolean(region_id || branch_id);
      const branchCountsPromise = hasRegionOrBranchFilter
        ? pool.query(
            `SELECT
               bm.branch_id AS user_branch_id,
               COUNT(*) AS branch_count
             FROM batch_master AS bm
             INNER JOIN region AS r ON r.id = bm.region_id
             INNER JOIN branches AS b ON b.id = bm.branch_id
             ${baseWhereParts.join(" ")}
             GROUP BY bm.branch_id`,
            baseParams,
          )
        : Promise.resolve([null]);

      const [[batches], [unfilteredBranchRows], branchCatalog] =
        await Promise.all([
          pool.query(batchQuery, batchParams),
          branchCountsPromise,
          getBranchCatalog(),
        ]);

      // Compute region counts directly from batches (same WHERE/INNER JOINs as batchQuery)
      const regionCount = {
        total_batches: batches.length,
        chennai_region: 0,
        bangalore_region: 0,
        hub_region: 0,
      };
      const branchCountMap = new Map();

      for (const b of batches) {
        if (b.region_name === "Chennai") regionCount.chennai_region += 1;
        else if (b.region_name === "Bangalore")
          regionCount.bangalore_region += 1;
        else if (b.region_name === "Hub") regionCount.hub_region += 1;

        if (!hasRegionOrBranchFilter && b.branch_id != null) {
          const bId = Number(b.branch_id);
          branchCountMap.set(bId, (branchCountMap.get(bId) || 0) + 1);
        }
      }

      if (hasRegionOrBranchFilter) {
        (unfilteredBranchRows || []).forEach((row) => {
          if (row.user_branch_id != null) {
            const bId = Number(row.user_branch_id);
            branchCountMap.set(
              bId,
              (branchCountMap.get(bId) || 0) + Number(row.branch_count || 0),
            );
          }
        });
      }

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      const batchIds = [...new Set(batches.map((b) => b.batch_id))];
      const customerMap = new Map();

      if (batchIds.length > 0) {
        let filteredBatchIds = batchIds;

        if (customer_search_filter) {
          const searchValue = `%${customer_search_filter}%`;
          const [matchedBatches] = await pool.query(
            `SELECT DISTINCT bt.batch_master_id AS batch_id
             FROM batch_trans AS bt
             INNER JOIN customers AS c ON c.id = bt.customer_id
             WHERE bt.batch_master_id IN (?)
               AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ?)`,
            [batchIds, searchValue, searchValue, searchValue],
          );
          filteredBatchIds = matchedBatches.map((row) => row.batch_id);
        }

        if (filteredBatchIds.length === 0) {
          return {
            data: [],
            region_count: {
              total_region: 0,
              chennai_region: 0,
              bangalore_region: 0,
              hub_region: 0,
            },
            branch_counts: buildBranchCounts(
              branchCatalog,
              new Map(),
              region_id,
            ),
          };
        }

        const [customers] = await pool.query(
          `SELECT
              bt.id AS batch_trans_id,
              bt.batch_master_id AS batch_id,
              c.id,
              c.name,
              c.phone,
              c.email,
              c.status,
              c.linkedin_review,
              c.google_review,
              cer.course_duration AS cer_course_duration,
              cer.course_completion_month AS cer_course_completion_month,
              cer.location AS cer_location,
              c.review_updated_date,
              t.name AS course_name,
              c.class_schedule_id,
              c.class_start_date,
              c.class_scheduled_at,
              c.class_comments,
              c.class_percentage,
              c.class_attachment,
              c.is_certificate_generated
           FROM batch_trans AS bt
           INNER JOIN customers AS c ON c.id = bt.customer_id
           INNER JOIN technologies AS t ON t.id = c.enrolled_course
           LEFT JOIN certificates AS cer ON cer.customer_id = c.id
           WHERE bt.batch_master_id IN (?)`,
          [filteredBatchIds],
        );

        for (const r of customers) {
          let list = customerMap.get(r.batch_id);
          if (!list) {
            list = [];
            customerMap.set(r.batch_id, list);
          }
          list.push(r);
        }
      }

      const batchResult = batches
        .filter((item) =>
          customer_search_filter ? customerMap.has(item.batch_id) : true,
        )
        .map((item) => {
          const customers = customerMap.get(item.batch_id) || [];
          let completed_student = 0;
          let linkedin_review = 0;
          let google_review = 0;
          for (const c of customers) {
            if (Number(c.class_percentage) === 100) completed_student += 1;
            if (c.linkedin_review !== null) linkedin_review += 1;
            if (c.google_review !== null) google_review += 1;
          }
          const total_students = customers.length;
          const status =
            completed_student === total_students ? "Completed" : "In Progress";

          return {
            ...item,
            completed_student,
            total_students,
            linkedin_review,
            google_review,
            status,
            customers,
          };
        });

      // Group REGION -> BRANCH -> BATCH -> CUSTOMERS in O(N) using nested Maps
      const regionMap = new Map();
      const regionBranchMaps = new Map();

      for (const batch of batchResult) {
        let region = regionMap.get(batch.region_id);
        if (!region) {
          region = {
            region_id: batch.region_id,
            region_name: batch.region_name,
            branches: [],
          };
          regionMap.set(batch.region_id, region);
          regionBranchMaps.set(batch.region_id, new Map());
        }

        const branchMap = regionBranchMaps.get(batch.region_id);
        let branch = branchMap.get(batch.branch_id);
        if (!branch) {
          branch = {
            branch_id: batch.branch_id,
            branch_name: batch.branch_name,
            batches: [],
          };
          branchMap.set(batch.branch_id, branch);
          region.branches.push(branch);
        }

        branch.batches.push(batch);
      }

      const res = Array.from(regionMap.values());

      return {
        data: res,
        region_count: {
          total_region: Number(regionCount.total_batches) || 0,
          chennai_region: Number(regionCount.chennai_region) || 0,
          bangalore_region: Number(regionCount.bangalore_region) || 0,
          hub_region: Number(regionCount.hub_region) || 0,
        },
        branch_counts,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateBatch: async (
    batch_id,
    batch_name,
    trainer_id,
    region_id,
    branch_id,
    customers,
    status,
    start_date,
    end_date,
    start_time,
    end_time,
    course_id,
    batch_timing_id,
  ) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      let affectedRows = 0;

      // Check batch exists
      const [batch] = await connection.query(
        `SELECT id FROM batch_master WHERE id = ?`,
        [batch_id],
      );

      if (batch.length === 0) {
        throw new Error("Batch not found");
      }

      // Update batch_master
      const [updateBatch] = await connection.query(
        `UPDATE batch_master
       SET batch_name = ?,
           trainer_id = ?,
           region_id = ?,
           branch_id = ?,
           status = ?,
           start_date = ?,
           end_date = ?,
           start_time = ?,
           end_time = ?,
           course_id = ?,
           batch_timing_id = ?
       WHERE id = ?`,
        [
          batch_name,
          trainer_id,
          region_id,
          branch_id,
          status,
          start_date,
          end_date,
          start_time,
          end_time,
          course_id,
          batch_timing_id,
          batch_id,
        ],
      );

      affectedRows += updateBatch.affectedRows;

      // Handle customers
      if (Array.isArray(customers)) {
        // Existing customers in DB
        const [existing] = await connection.query(
          `SELECT customer_id FROM batch_trans WHERE batch_master_id = ?`,
          [batch_id],
        );

        const existingIds = existing.map((x) => x.customer_id);
        const newIds = customers.map((x) => x.customer_id);

        // Customers to remove
        const removedCustomers = existingIds.filter(
          (id) => !newIds.includes(id),
        );

        // Customers to add
        const addedCustomers = newIds.filter((id) => !existingIds.includes(id));

        // Delete removed customers
        if (removedCustomers.length > 0) {
          const placeholders = removedCustomers.map(() => "?").join(",");
          const [del] = await connection.query(
            `DELETE FROM batch_trans
           WHERE batch_master_id = ?
           AND customer_id IN (${placeholders})`,
            [batch_id, ...removedCustomers],
          );
          affectedRows += del.affectedRows;
        }

        // Insert added customers
        for (const customer_id of addedCustomers) {
          const [ins] = await connection.query(
            `INSERT INTO batch_trans(batch_master_id, customer_id)
           VALUES(?, ?)`,
            [batch_id, customer_id],
          );
          affectedRows += ins.affectedRows;
        }
      }

      await connection.commit();
      return affectedRows;
    } catch (error) {
      await connection.rollback();
      throw new Error(error.message);
    } finally {
      connection.release();
    }
  },

  deleteBatch: async (batch_id) => {
    try {
      let affectedRows = 0;

      const [payment] = await pool.query(
        `SELECT batch_id FROM trainer_payment_master WHERE batch_id = ?`,
        [batch_id],
      );

      if (payment.length > 0) {
        throw new Error(
          "Batch cannot be deleted because payment has already been processed",
        );
      }

      const [deleteBatch] = await pool.query(
        `delete from batch_master
       WHERE id = ?`,
        [batch_id],
      );

      const [deleteBatchTrans] = await pool.query(
        `delete from batch_trans
       WHERE batch_master_id = ?`,
        [batch_id],
      );

      affectedRows += deleteBatchTrans.affectedRows;

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    } finally {
    }
  },

  swapBatchToGroup: async (batch_id) => {
    try {
      let affectedRows = 0;

      const [payment] = await pool.query(
        `SELECT batch_id FROM trainer_payment_master WHERE batch_id = ?`,
        [batch_id],
      );

      if (payment.length > 0) {
        throw new Error(
          "Batch cannot be swap because payment has already been processed",
        );
      }

      const [latestBatch] = await pool.query(`
  SELECT MAX(CAST(SUBSTRING(group_number, 2) AS UNSIGNED)) AS latest_number
  FROM batch_master
  WHERE group_number IS NOT NULL
`);

      const nextNumber = (latestBatch[0].latest_number || 0) + 1;

      const batchNumber = "G" + String(nextNumber).padStart(4, "0");
      const [updateBatch] = await pool.query(
        `UPDATE batch_master
       SET  group_number = ?,
       type = 'group'
       WHERE id = ?`,
        [batchNumber, batch_id],
      );

      affectedRows += updateBatch.affectedRows;

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    } finally {
    }
  },

  batchStudents: async (name, mobile, email, page, limit, trainer_id) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT
            tm.id AS trainer_mapping_id,
            tm.trainer_id,
            c.id,
            c.name,
            c.email AS customer_email,
            c.phone,
            t.name AS course_name,
            tm.commercial,
            ROUND(((tm.commercial / l.primary_fees) * 100), 2) AS commercial_percentage,
            c.linkedin_review,
            c.google_review,
            c.class_percentage,
            c.lead_id
        FROM trainer_mapping AS tm
        INNER JOIN customers AS c 
            ON tm.customer_id = c.id
        INNER JOIN lead_master AS l ON
        	l.id = c.lead_id
        INNER JOIN technologies AS t ON
          t.id = c.enrolled_course
        WHERE
            tm.is_verified = 1
            AND NOT EXISTS (
                SELECT 1
                FROM batch_trans bt
                WHERE bt.customer_id = tm.customer_id
            )`;

      let countQuery = `SELECT
            COUNT(tm.id) AS total
        FROM trainer_mapping AS tm
        INNER JOIN customers AS c 
            ON tm.customer_id = c.id
        INNER JOIN lead_master AS l ON
        	l.id = c.lead_id
        INNER JOIN technologies AS t ON
          t.id = c.enrolled_course
        WHERE
            tm.is_verified = 1
            AND NOT EXISTS (
                SELECT 1
                FROM batch_trans bt
                WHERE bt.customer_id = tm.customer_id
            )`;

      // Add name filter
      if (name) {
        getQuery += ` AND c.name LIKE '%${name}%'`;
        countQuery += ` AND c.name LIKE '%${name}%'`;
      }

      // Add email filter
      if (email) {
        getQuery += ` AND c.email LIKE '%${email}%'`;
        countQuery += ` AND c.email LIKE '%${email}%'`;
      }

      // Add mobile number filter
      if (mobile) {
        getQuery += ` AND c.phone LIKE '%${mobile}%'`;
        countQuery += ` AND c.phone LIKE '%${mobile}%'`;
      }

      if (trainer_id) {
        getQuery += ` AND tm.trainer_id = ${trainer_id}`;
        countQuery += ` AND tm.trainer_id = ${trainer_id}`;
      }

      const [countResult] = await pool.query(countQuery);
      const total = countResult[0]?.total || 0;

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      getQuery += ` ORDER BY c.created_date DESC LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);
      const [result] = await pool.query(getQuery, queryParams);

      let res = await Promise.all(
        result.map(async (item) => {
          // Get total paid amount for specific customer
          const [getPaidAmount] = await pool.query(
            `SELECT 
                COALESCE(pm.total_amount, 0) AS total_amount,
                COALESCE(SUM(pt.amount), 0) AS paid_amount 
            FROM payment_master AS pm 
            LEFT JOIN payment_trans AS pt ON pm.id = pt.payment_master_id AND pt.payment_status IN ('Verified', 'Verify Pending')
            WHERE pm.lead_id = ?
            GROUP BY pm.total_amount`,
            [item.lead_id],
          );

          // Now you can safely access the values
          const totalAmount = getPaidAmount[0]?.total_amount || 0;
          const paidAmount = getPaidAmount[0]?.paid_amount || 0;

          // Format customer result
          return {
            ...item,
            balance_amount: parseFloat((totalAmount - paidAmount).toFixed(2)),
            total_amount: totalAmount,
            paid_amount: paidAmount,
          };
        }),
      );

      return {
        customers: res,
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
};

module.exports = BatchModel;
