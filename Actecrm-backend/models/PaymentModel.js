const pool = require("../config/dbconfig");
const CommonModel = require("../models/CommonModel");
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

const PaymentModel = {
  getPaymentModes: async () => {
    try {
      const [paymodes] = await pool.query(
        `SELECT id, name FROM payment_mode WHERE is_active = 1`,
      );
      return paymodes;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  createPayment: async (
    lead_id,
    invoice_date,
    tax_type,
    gst_percentage,
    gst_amount,
    total_amount,
    convenience_fees,
    paymode_id,
    bank_id,
    paid_amount,
    payment_screenshot,
    payment_status,
    created_date,
    next_due_date,
    paid_date,
    updated_by,
    batch_timing_id,
    placement_support,
    batch_track_id,
    enrolled_course,
    is_server_required,
    place_of_payment,
    place_of_supply,
    address,
    state_code,
    gst_number,
    ra_id,
    hr_id,
    date_of_joining,
    mode_of_class,
    place_of_service,
    contact_person,
    company_name,
    contact_number,
    gst_address,
    location,
    lms_access,
    is_videos_only,
  ) => {
    const connection = await pool.getConnection();
    try {
      const finalModeOfClass =
        mode_of_class === "" || mode_of_class == null
          ? 0
          : Number(mode_of_class);

      const finalPlaceOfService =
        place_of_service === "" || place_of_service == null
          ? 0
          : Number(place_of_service);

      // Run independent read-only lookups in parallel before opening the transaction
      const [[getUserId], [getCustomerAndCourse], [getPaymentMode]] =
        await Promise.all([
          pool.query(`SELECT id, user_id FROM users WHERE user_id = ?`, [
            updated_by,
          ]),
          pool.query(
            `SELECT lm.id, lm.name, lm.phone_code, lm.phone, lm.whatsapp_phone_code, lm.whatsapp, lm.email, lm.region_id, lm.branch_id, lm.country, lm.state, lm.district, lm.primary_course_id AS course_id, t.id AS tech_id, t.name AS course_name, lm.primary_fees FROM lead_master AS lm LEFT JOIN technologies AS t ON lm.primary_course_id = t.id WHERE lm.id = ?`,
            [lead_id],
          ),
          pool.query(
            `SELECT name AS payment_mode FROM payment_mode WHERE id = ?`,
            [paymode_id],
          ),
        ]);

      const customerRow = getCustomerAndCourse[0];
      const invoiceNo = generateInvoiceNumber();

      await connection.beginTransaction();

      const paymentMasterQuery = `INSERT INTO payment_master(
                              lead_id,
                              tax_type,
                              gst_percentage,
                              gst_amount,
                              total_amount,
                              contact_person,
                              company_name,
                              contact_number,
                              location,
                              gst_number,
                              address,
                              created_date
                          )
                          VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const masterValues = [
        lead_id,
        tax_type,
        gst_percentage,
        gst_amount,
        total_amount,
        contact_person,
        company_name,
        contact_number,
        location,
        gst_number,
        gst_address,
        created_date,
      ];

      const [masterInsert] = await connection.query(
        paymentMasterQuery,
        masterValues,
      );
      if (masterInsert.affectedRows <= 0)
        throw new Error("Error while making payment");

      const paymentTransQuery = `INSERT INTO payment_trans(
                                      payment_master_id,
                                      invoice_number,
                                      invoice_date,
                                      amount,
                                      convenience_fees,
                                      paymode_id,
                                      bank_id,
                                      payment_screenshot,
                                      payment_status,
                                      next_due_date,
                                      created_date,
                                      paid_date,
                                      collected_by,
                                      place_of_payment
                                  )
                                  VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const transValues = [
        masterInsert.insertId,
        invoiceNo,
        invoice_date,
        paid_amount,
        convenience_fees,
        paymode_id,
        bank_id,
        payment_screenshot,
        payment_status,
        next_due_date,
        created_date,
        paid_date,
        getUserId[0].id,
        place_of_payment,
      ];

      const [transInsert] = await connection.query(
        paymentTransQuery,
        transValues,
      );

      if (transInsert.affectedRows <= 0) throw new Error("Error");

      const now = new Date();
      const year = String(now.getFullYear()).slice(-2);
      const month = String(now.getMonth() + 1).padStart(2, "0");
      const prefix = `STD${year}${month}`;

      const [latestCustomer] = await connection.query(
        `SELECT student_id FROM customers WHERE student_id LIKE ? ORDER BY LENGTH(student_id) DESC, student_id DESC LIMIT 1 FOR UPDATE`,
        [`${prefix}%`],
      );

      let sequence = 1;
      if (latestCustomer.length > 0) {
        const latestStudentId = latestCustomer[0].student_id;
        const seqStr = latestStudentId.substring(prefix.length);
        const parsedSeq = parseInt(seqStr, 10);
        if (!isNaN(parsedSeq)) {
          sequence = parsedSeq + 1;
        }
      }

      const studentId = `${prefix}${String(sequence).padStart(3, "0")}`;

      const customerQuery = `INSERT INTO customers (lead_id, student_id, name, email, phonecode, phone, whatsapp_phone_code, whatsapp, status, created_date, region_id, branch_id, batch_timing_id, placement_support, enrolled_course, batch_track_id, is_server_required, country, state, current_location, place_of_supply, address, state_code, gst_number, payment_date, date_of_joining, mode_of_class, place_of_service, lms_access, is_videos_only) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const customerValues = [
        lead_id,
        studentId,
        customerRow.name,
        customerRow.email,
        customerRow.phone_code,
        customerRow.phone,
        customerRow.whatsapp_phone_code,
        customerRow.whatsapp,
        "Form Pending",
        created_date,
        customerRow.region_id,
        customerRow.branch_id,
        batch_timing_id,
        placement_support,
        enrolled_course,
        batch_track_id,
        is_server_required,
        customerRow.country,
        customerRow.state,
        customerRow.district,
        place_of_supply,
        address,
        state_code,
        gst_number,
        created_date,
        date_of_joining,
        finalModeOfClass,
        finalPlaceOfService,
        lms_access,
        is_videos_only,
      ];

      const [insertCustomer] = await connection.query(
        customerQuery,
        customerValues,
      );

      const statuses = [
        ["Customer created", created_date, updated_by],
        ["Down Payment", created_date, updated_by],
        ["Awaiting Form Submission", created_date, updated_by],
      ];
      const values = statuses.map((s) => [insertCustomer.insertId, ...s]);

      const postCustomerOps = [
        connection.query(
          `INSERT INTO customer_track (
              customer_id,
              status,
              status_date,
              updated_by
          )
          VALUES ?`,
          [values],
        ),
        connection
          .query(
            `INSERT INTO customer_status_history(customer_id, status, updated_at, updated_by) VALUES(?, ?, ?, ?)`,
            [insertCustomer.insertId, "Form Pending", created_date, updated_by],
          )
          .then(([historyResult]) =>
            connection.query(
              `UPDATE customers SET latest_status_history_id = ? WHERE id = ?`,
              [historyResult.insertId, insertCustomer.insertId],
            ),
          ),
        connection.query(
          `INSERT INTO lead_track(lead_id, lead_status, status_date, updated_by) VALUES(?, ?, ?, ?)`,
          [lead_id, "Lead converted to customer", created_date, updated_by],
        ),
      ];

      if (is_server_required === true) {
        postCustomerOps.push(
          connection
            .query(
              `INSERT INTO server_master (customer_id, status, created_date) VALUES(?, ?, ?)`,
              [insertCustomer.insertId, "Requested", created_date],
            )
            .then(([insertServer]) =>
              connection.query(
                `INSERT INTO server_track(server_id, status, status_date, updated_by) VALUES(?, ?, ?, ?)`,
                [insertServer.insertId, "Requested", created_date, updated_by],
              ),
            ),
        );
      }

      if (ra_id) {
        if (hr_id) {
          postCustomerOps.push(
            connection.query(
              `UPDATE lead_master SET ra_id = ?, hr_id = ? WHERE id = ?`,
              [ra_id, hr_id, lead_id],
            ),
          );
        } else {
          postCustomerOps.push(
            connection.query(`UPDATE lead_master SET ra_id = ? WHERE id = ?`, [
              ra_id,
              lead_id,
            ]),
          );
        }
      }

      await Promise.all(postCustomerOps);

      await connection.commit();

      const invoiceDetails = {
        tax_type,
        gst_percentage,
        gst_amount,
        total_amount,
        convenience_fees,
        invoice_number: invoiceNo,
        invoice_date,
        paid_amount,
        paid_date,
        balance_amount: Number(total_amount || 0) - Number(paid_amount || 0),
        payment_mode: getPaymentMode[0]?.payment_mode || null,
      };

      const courseDetails = customerRow?.tech_id
        ? {
            course_id: customerRow.course_id,
            course_name: customerRow.course_name,
            primary_fees: customerRow.primary_fees,
          }
        : undefined;

      return {
        insertId: insertCustomer.insertId,
        email: customerRow.email,
        name: customerRow.name,
        phone_code: customerRow.phone_code,
        phone: customerRow.phone,
        invoice_details: invoiceDetails,
        course: courseDetails,
      };
    } catch (error) {
      await connection.rollback();
      throw new Error(error.message);
    } finally {
      connection.release();
    }
  },

  verifyPayment: async (payment_trans_id, verified_date) => {
    try {
      const [result] = await pool.query(
        `UPDATE payment_trans SET payment_status = 'Verified', verified_date = ?, is_second_due = 0 WHERE id = ?`,
        [verified_date, payment_trans_id],
      );

      const [master_id] = await pool.query(
        `SELECT payment_master_id FROM payment_trans WHERE id = ?`,
        [payment_trans_id],
      );

      const [getBalance] = await pool.query(
        `SELECT
              pm.total_amount,
              SUM(pt.amount) AS paid_amount
          FROM
              payment_master AS pm
          INNER JOIN payment_trans AS pt ON
              pm.id = pt.payment_master_id AND pt.payment_status = 'Verified'
          WHERE pm.id = ?
          GROUP BY pm.total_amount`,
        [master_id[0].payment_master_id],
      );

      const balance_amount =
        getBalance[0].total_amount - getBalance[0].paid_amount;

      const is_fully_paid = balance_amount === 0 ? true : false;
      return {
        is_fully_paid,
        balance_amount,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  pendingFeesList: async (
    from_date,
    to_date,
    name,
    mobile,
    email,
    course,
    urgent_due,
    user_ids,
    page,
    limit,
  ) => {
    try {
      const queryParams = [];
      let getQuery = `
                        SELECT
                            c.id,
                            ROW_NUMBER() OVER (ORDER BY payment_summary.next_due_date ASC) AS row_num,
                            c.lead_id,
                            c.name,
                            c.student_id,
                            c.email,
                            c.phonecode,
                            c.phone,
                            c.whatsapp_phone_code,
                            c.whatsapp,
                            c.date_of_birth,
                            c.gender,
                            c.date_of_joining,
                            c.enrolled_course,
                            t.name AS course_name,
                            c.branch_id,
                            b.name AS branch_name,
                            c.batch_track_id,
                            bt.name AS batch_tracking,
                            c.batch_timing_id,
                            bs.name AS batch_timing,
                            CASE WHEN c.country IS NOT NULL THEN c.country ELSE lm.country END AS country,
                            CASE WHEN c.state IS NOT NULL THEN c.state ELSE lm.state END AS state,
                            CASE WHEN c.current_location IS NOT NULL THEN c.current_location ELSE lm.district END AS current_location,
                            c.signature_image,
                            c.profile_image,
                            c.placement_support,
                            c.status,
                            c.is_form_sent,
                            c.is_customer_updated,
                            c.is_server_required,
                            c.class_start_date,
                            c.created_date,
                            lm.user_id AS lead_by_id,
                            u.user_name AS lead_by,
                            lm.assigned_to AS lead_assigned_to_id,
                            au.user_name AS lead_assigned_to_name,
                            tr.name AS trainer_name,
                            tr.mobile AS trainer_mobile,
                            tr.email AS trainer_email,
                            tm.id AS trainer_map_id,
                            tm.trainer_id,
                            tm.commercial,
                            tm.mode_of_class,
                            tm.trainer_type,
                            tm.proof_communication,
                            tm.comments,
                            tm.is_verified AS is_trainer_verified,
                            tm.verified_date AS trainer_verified_date,
                            tm.is_rejected AS is_trainer_rejected,
                            tm.rejected_date AS trainer_rejected_date,
                            c.class_schedule_id,
                            cs.name AS class_schedule_name,
                            c.class_scheduled_at,
                            c.class_percentage,
                            c.class_comments,
                            c.class_attachment,
                            c.linkedin_review,
                            c.google_review,
                            c.course_duration,
                            c.course_completion_date,
                            c.review_updated_date,
                            r.name AS region_name,
                            r.id AS region_id,
                            pm.id AS payment_master_id,
                            pm.tax_type,
                            pm.gst_percentage,
                            pm.gst_amount,
                            lm.primary_fees AS course_fees,
                            pm.total_amount,
                            payment_summary.paid_amount,
                            payment_summary.balance_amount,
                            IFNULL(payment_summary.next_due_date, '') AS next_due_date,
                            IFNULL(payment_summary.is_second_due, 0) AS is_second_due,
                            IFNULL(payment_summary.is_last_pay_rejected, 0) AS is_last_pay_rejected
                        FROM
                            customers AS c
                        LEFT JOIN payment_master AS pm 
                            ON pm.lead_id = c.lead_id
                        LEFT JOIN branches AS b 
                            ON b.id = c.branch_id
                        LEFT JOIN batch_track AS bt 
                            ON bt.id = c.batch_track_id
                        LEFT JOIN batches AS bs 
                            ON bs.id = c.batch_timing_id
                        LEFT JOIN lead_master AS lm 
                            ON c.lead_id = lm.id
                        LEFT JOIN users AS u 
                            ON lm.user_id = u.user_id
                        LEFT JOIN users AS au ON
                          au.user_id = lm.assigned_to
                        LEFT JOIN technologies AS t 
                            ON c.enrolled_course = t.id
                        LEFT JOIN trainer_mapping AS tm 
                            ON c.id = tm.customer_id AND tm.is_rejected = 0
                        LEFT JOIN trainer AS tr 
                            ON tm.trainer_id = tr.id
                        LEFT JOIN class_schedule AS cs 
                            ON cs.id = c.class_schedule_id
                        LEFT JOIN region AS r 
                            ON r.id = c.region_id
                        INNER JOIN (
                            SELECT 
                                pt.payment_master_id,
                                SUM(pt.amount) AS paid_amount,
                                (pm.total_amount - SUM(pt.amount)) AS balance_amount,
                                (
                                    SELECT p2.next_due_date
                                    FROM payment_trans p2
                                    WHERE p2.payment_master_id = pm.id
                                      AND p2.payment_status IN ('Verified', 'Verify Pending')
                                    ORDER BY p2.id DESC
                                    LIMIT 1
                                ) AS next_due_date,
                                (
                                  SELECT p2.is_second_due
                                  FROM payment_trans p2
                                  WHERE p2.payment_master_id = pt.payment_master_id
                                  ORDER BY p2.id DESC
                                  LIMIT 1
                                ) AS is_second_due,
                                (
                                  SELECT p2.is_last_pay_rejected
                                  FROM payment_trans p2
                                  WHERE p2.payment_master_id = pt.payment_master_id
                                  ORDER BY p2.id DESC
                                  LIMIT 1
                                ) AS is_last_pay_rejected
                            FROM payment_trans AS pt
                            INNER JOIN payment_master AS pm 
                                ON pt.payment_master_id = pm.id
                            WHERE pt.payment_status IN ('Verified', 'Verify Pending')
                            GROUP BY pt.payment_master_id, pm.total_amount
                        ) AS payment_summary 
                            ON payment_summary.payment_master_id = pm.id
                        WHERE payment_summary.balance_amount > 0 AND c.status <> 'Demo Completed'
                      `;

      const countQueryParams = [];
      let countQuery = `
                        SELECT COUNT(DISTINCT c.id) as total, SUM(payment_summary.balance_amount) as overall_balance
                        FROM customers AS c
                        INNER JOIN payment_master AS pm 
                            ON pm.lead_id = c.lead_id
                        INNER JOIN lead_master AS lm 
                            ON c.lead_id = lm.id
                        LEFT JOIN technologies AS t 
                            ON c.enrolled_course = t.id
                        INNER JOIN (
                            SELECT 
                                pt.payment_master_id,
                                SUM(pt.amount) AS paid_amount,
                                (pm.total_amount - SUM(pt.amount)) AS balance_amount,
                                (
                                    SELECT p2.next_due_date
                                    FROM payment_trans p2
                                    WHERE p2.payment_master_id = pm.id
                                      AND p2.payment_status IN ('Verified', 'Verify Pending')
                                    ORDER BY p2.id DESC
                                    LIMIT 1
                                ) AS next_due_date
                            FROM payment_trans AS pt
                            INNER JOIN payment_master AS pm 
                                ON pt.payment_master_id = pm.id
                            WHERE pt.payment_status IN ('Verified', 'Verify Pending')
                            GROUP BY pt.payment_master_id, pm.total_amount
                        ) AS payment_summary 
                            ON payment_summary.payment_master_id = pm.id
                        WHERE payment_summary.balance_amount > 0 AND c.status <> 'Demo Completed'
                      `;

      // Handle user_ids parameter for both queries
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          getQuery += ` AND lm.assigned_to IN (${placeholders})`;
          countQuery += ` AND lm.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
          countQueryParams.push(...user_ids);
        } else if (!Array.isArray(user_ids)) {
          getQuery += ` AND lm.assigned_to = ?`;
          countQuery += ` AND lm.assigned_to = ?`;
          queryParams.push(user_ids);
          countQueryParams.push(user_ids);
        }
      }

      // Date filter for both queries
      if (from_date && to_date) {
        getQuery += ` AND CAST(payment_summary.next_due_date AS DATE) BETWEEN ? AND ?`;
        countQuery += ` AND CAST(payment_summary.next_due_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(from_date, to_date);
        countQueryParams.push(from_date, to_date);
      }

      // Urgent due condition for both queries
      if (urgent_due === "Urgent Due") {
        getQuery += ` AND c.class_percentage >= 30`;
        countQuery += ` AND c.class_percentage >= 30`;
      }

      // Name filter for both queries
      if (name) {
        getQuery += ` AND c.name LIKE ?`;
        countQuery += ` AND c.name LIKE ?`;
        queryParams.push(`%${name}%`);
        countQueryParams.push(`%${name}%`);
      }

      // Email filter for both queries
      if (email) {
        getQuery += ` AND c.email LIKE ?`;
        countQuery += ` AND c.email LIKE ?`;
        queryParams.push(`%${email}%`);
        countQueryParams.push(`%${email}%`);
      }

      // Mobile filter for both queries
      if (mobile) {
        getQuery += ` AND c.phone LIKE ?`;
        countQuery += ` AND c.phone LIKE ?`;
        queryParams.push(`%${mobile}%`);
        countQueryParams.push(`%${mobile}%`);
      }

      // Course filter for both queries
      if (course) {
        getQuery += ` AND t.name LIKE ?`;
        countQuery += ` AND t.name LIKE ?`;
        queryParams.push(`%${course}%`);
        countQueryParams.push(`%${course}%`);
      }

      // Get total count
      const [countResult] = await pool.query(countQuery, countQueryParams);
      const total = countResult[0]?.total || 0;
      const overall_balance = countResult[0]?.overall_balance || 0;

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      // Add pagination to main query
      getQuery += ` ORDER BY payment_summary.next_due_date ASC LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      // Run main query
      const [result] = await pool.query(getQuery, queryParams);

      const leadIds = [...new Set(result.map((x) => x.lead_id))];

      let paymentHistoryMap = new Map();

      if (leadIds.length > 0) {
        const [paymentData] = await pool.query(
          `SELECT 
              pm.id AS master_id,
              pm.lead_id,
              pm.tax_type,
              pm.gst_percentage,
              pm.gst_amount,
              pm.total_amount,
              pm.created_date AS master_created_date,
              pt.id,
              pt.payment_master_id,
              pt.invoice_number,
              pt.invoice_date,
              pt.amount,
              pt.convenience_fees,
              (pt.amount + pt.convenience_fees) AS paid_amount,
              pt.paymode_id,
              pmod.name AS payment_mode,
              pt.payment_screenshot,
              pt.payment_status,
              pt.paid_date,
              pt.verified_date,
              pt.next_due_date,
              pt.is_second_due,
              pt.created_date,
              pt.reason,
              pt.place_of_payment

          FROM payment_master pm
          LEFT JOIN payment_trans pt 
              ON pm.id = pt.payment_master_id
          LEFT JOIN payment_mode pmod
              ON pt.paymode_id = pmod.id
          WHERE pm.lead_id IN (?)
          ORDER BY pm.lead_id, pt.id ASC`,
          [leadIds],
        );

        // Group by lead_id
        const grouped = {};

        paymentData.forEach((row) => {
          if (!grouped[row.lead_id]) {
            grouped[row.lead_id] = {
              id: row.master_id,
              lead_id: row.lead_id,
              tax_type: row.tax_type,
              gst_percentage: row.gst_percentage,
              gst_amount: row.gst_amount,
              total_amount: row.total_amount,
              created_date: row.master_created_date,
              payment_trans: [],
            };
          }

          if (row.id) {
            grouped[row.lead_id].payment_trans.push({
              id: row.id,
              payment_master_id: row.payment_master_id,
              invoice_number: row.invoice_number,
              invoice_date: row.invoice_date,
              amount: row.amount,
              convenience_fees: row.convenience_fees,
              paid_amount: row.paid_amount,
              paymode_id: row.paymode_id,
              payment_mode: row.payment_mode,
              payment_screenshot: row.payment_screenshot,
              payment_status: row.payment_status,
              paid_date: row.paid_date,
              verified_date: row.verified_date,
              next_due_date: row.next_due_date,
              is_second_due: row.is_second_due,
              created_date: row.created_date,
              reason: row.reason,
              place_of_payment: row.place_of_payment,
            });
          }
        });

        // Calculate running balance per lead
        Object.values(grouped).forEach((master) => {
          let runningBalance = master.total_amount;

          master.payment_trans.forEach((item) => {
            runningBalance -= item.amount;
            item.balance_amount = parseFloat(runningBalance).toFixed(2);
          });

          master.payment_trans.reverse(); // Latest first
        });

        paymentHistoryMap = new Map(Object.entries(grouped));
      }

      // Add payment history (original functionality preserved)
      const formattedResult = result.map((item) => {
        return {
          ...item,
          // payment: await CommonModel.getPaymentHistory(item.lead_id),
          payment: paymentHistoryMap.get(String(item.lead_id)) || null,
        };
      });

      return {
        data: formattedResult,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
          overall_balance: parseFloat(overall_balance).toFixed(2),
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  pendingFeesListV1: async (
    from_date,
    to_date,
    search_filter,
    urgent_due,
    user_ids,
    page,
    limit,
    region_id,
    branch_id,
  ) => {
    try {
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      const baseConditionsNoRegionBranch = [];
      const queryParamsNoRegionBranch = [];

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          baseConditionsNoRegionBranch.push(
            `lm.assigned_to IN (${placeholders})`,
          );
          queryParamsNoRegionBranch.push(...user_ids);
        } else {
          baseConditionsNoRegionBranch.push(`lm.assigned_to = ?`);
          queryParamsNoRegionBranch.push(user_ids);
        }
      }

      if (urgent_due === "Urgent Due") {
        baseConditionsNoRegionBranch.push(`c.class_percentage >= 30`);
      }

      if (search_filter) {
        baseConditionsNoRegionBranch.push(
          `(c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR t.name LIKE ?)`,
        );
        queryParamsNoRegionBranch.push(
          `%${search_filter}%`,
          `%${search_filter}%`,
          `%${search_filter}%`,
          `%${search_filter}%`,
        );
      }

      const allConditionsNoRegionBranch = [
        ...baseConditionsNoRegionBranch,
        "c.status not in ( 'Demo Completed', 'Refund Request', 'Refund Ready to Pay','Refunded')",
        "(pm.total_amount - ps.total_paid) > 0",
      ];

      if (from_date && to_date) {
        allConditionsNoRegionBranch.push(
          `pt_latest.next_due_date >= ? AND pt_latest.next_due_date < DATE_ADD(?, INTERVAL 1 DAY)`,
        );
        queryParamsNoRegionBranch.push(`${from_date}`, `${to_date}`);
      }

      const allConditions = [...allConditionsNoRegionBranch];
      const queryParams = [...queryParamsNoRegionBranch];

      if (region_id) {
        allConditions.push(`r.id = ?`);
        queryParams.push(region_id);
      }

      if (branch_id) {
        allConditions.push(`b.id = ?`);
        queryParams.push(branch_id);
      }

      const summarySubquery = `
        SELECT 
          pt.payment_master_id,
          SUM(pt.amount) AS total_paid,
          MAX(pt.id) as latest_trans_id
        FROM payment_trans pt
        WHERE pt.payment_status IN ('Verified', 'Verify Pending')
        GROUP BY pt.payment_master_id
      `;

      const nextDueSubquery = `
        SELECT 
          pt2.id,
          pt2.next_due_date,
          pt2.is_second_due,
          pt2.is_last_pay_rejected
        FROM payment_trans pt2
      `;

      const whereClause =
        allConditions.length > 0 ? ` WHERE ${allConditions.join(" AND ")}` : "";
      const whereClauseNoRegionBranch =
        allConditionsNoRegionBranch.length > 0
          ? ` WHERE ${allConditionsNoRegionBranch.join(" AND ")}`
          : "";

      const baseFromSql = ` 
        FROM customers AS c
        INNER JOIN payment_master AS pm ON pm.lead_id = c.lead_id
        INNER JOIN lead_master AS lm ON c.lead_id = lm.id
        LEFT JOIN technologies AS t ON c.enrolled_course = t.id
        LEFT JOIN (${summarySubquery}) AS ps ON ps.payment_master_id = pm.id
        LEFT JOIN (
                        SELECT payment_master_id,
                        MAX(id) AS latest_trans_id,
                        SUM(amount) AS paid_amount,
                        MIN(invoice_date) AS first_payment_date,
                        MAX(invoice_date) AS last_payment_date,
                        COUNT(id) AS installment_count
                        FROM payment_trans
                        WHERE payment_status <> 'Rejected'
                        GROUP BY payment_master_id
                      ) AS latest ON latest.payment_master_id = pm.id
        LEFT JOIN (${nextDueSubquery}) AS pt_latest ON pt_latest.id = latest.latest_trans_id
        LEFT JOIN class_mode AS cm ON cm.id = c.mode_of_class
        LEFT JOIN branches AS ps ON ps.id = c.place_of_service
        LEFT JOIN users AS au ON au.user_id = lm.assigned_to
        LEFT JOIN trainer_mapping AS tm ON tm.customer_id = c.id AND tm.is_rejected = 0
        LEFT JOIN trainer AS tr ON tr.id = tm.trainer_id
        LEFT JOIN branches AS b ON b.id = au.branch_id
        LEFT JOIN region AS r ON r.id = b.region_id
      `;

      // Count Query
      const countQuery = `SELECT COUNT(DISTINCT c.id) as total, SUM(pm.total_amount - ps.total_paid) as overall_balance ${baseFromSql} ${whereClause}`;

      // Bucket + Branch Query (single pass grouped by branch)
      const bucketQuery = `
        SELECT 
          au.branch_id AS user_branch_id,
          b.region_id AS user_region_id,
          SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' THEN 1 ELSE 0 END) AS chennai,
          SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' THEN 1 ELSE 0 END) AS bangalore,
          SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%' THEN 1 ELSE 0 END) AS hub,
          SUM(
            CASE
              WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                OR lm.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                OR lm.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
              THEN 1
              ELSE 0
            END
          ) AS region_branch_count
        ${baseFromSql}
        ${whereClauseNoRegionBranch}
        GROUP BY au.branch_id, b.region_id
      `;

      // Data Query
      const dataQueryParams = [...queryParams];
      let getQuery = `
        SELECT
          c.id, c.lead_id, c.student_id, c.name, c.email, c.phonecode, c.phone, c.date_of_joining,
          c.enrolled_course, t.name AS course_name, c.status, c.created_date,
          lm.assigned_to AS lead_assigned_to_id, c.is_customer_updated, 
          au.user_name AS lead_assigned_to_name,
          au.view_user_id  as lead_assigned_to_view_user_id, 
          tr.name AS trainer_name, tr.mobile AS trainer_mobile, tr.email AS trainer_email,
          c.class_percentage,
          pm.id AS payment_master_id, pm.total_amount AS course_fees,
          ps.total_paid AS paid_amount,
          b.name AS branch_name,
          r.name AS region_name,
          cm.name AS mode_of_class,
          ps.name AS place_of_service_name,
          (pm.total_amount - ps.total_paid) AS balance_amount,
          IFNULL(pt_latest.next_due_date, '') AS next_due_date,
          IFNULL(pt_latest.is_second_due, 0) AS is_second_due,
          IFNULL(pt_latest.is_last_pay_rejected, 0) AS is_last_pay_rejected,
          DATEDIFF(
                            CASE
                              WHEN IFNULL(latest.paid_amount, 0) >= pm.total_amount
                                THEN latest.last_payment_date
                              ELSE CURDATE()
                            END,
                            latest.first_payment_date
                          ) AS total_days_taken,
                          latest.first_payment_date,
                          CASE
                            WHEN IFNULL(latest.paid_amount, 0) >= pm.total_amount
                              THEN latest.last_payment_date
                            ELSE CURDATE()
                          END AS end_date
        ${baseFromSql}
        ${whereClause}
        ORDER BY pt_latest.next_due_date DESC`;

      if (page && limit) {
        getQuery += ` LIMIT ? OFFSET ?`;
        dataQueryParams.push(limitNumber, offset);
      }

      const [[countResult], [bucketData], [result], branchCatalog] =
        await Promise.all([
          pool.query(countQuery, queryParams),
          pool.query(bucketQuery, queryParamsNoRegionBranch),
          pool.query(getQuery, dataQueryParams),
          getBranchCatalog(),
        ]);

      const total = countResult[0]?.total || 0;
      const overall_balance = countResult[0]?.overall_balance || 0;

      let chennaiCount = 0;
      let bangaloreCount = 0;
      let hubCount = 0;
      const branchCountMap = new Map();
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;

      (bucketData || []).forEach((row) => {
        const rowBranchId =
          row.user_branch_id != null ? Number(row.user_branch_id) : null;
        const rowRegionId =
          row.user_region_id != null ? Number(row.user_region_id) : null;

        if (rowBranchId !== null) {
          branchCountMap.set(
            rowBranchId,
            (branchCountMap.get(rowBranchId) || 0) +
              Number(row.region_branch_count || 0),
          );
        }

        const matchesRegion =
          filterRegionId === null || rowRegionId === filterRegionId;
        const matchesBranch =
          filterBranchId === null || rowBranchId === filterBranchId;

        if (matchesRegion && matchesBranch) {
          chennaiCount += Number(row.chennai || 0);
          bangaloreCount += Number(row.bangalore || 0);
          hubCount += Number(row.hub || 0);
        }
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      return {
        data: result,
        pagination: {
          total: parseInt(total),
          page: page ? pageNumber : null,
          limit: limit ? limitNumber : null,
          totalPages: page && limit ? Math.ceil(total / limitNumber) : null,
          overall_balance: parseFloat(overall_balance).toFixed(2),
        },
        bucketData: {
          chennai: parseInt(chennaiCount),
          bangalore: parseInt(bangaloreCount),
          hub: parseInt(hubCount),
        },
        branch_counts,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getPendingFeesCount: async (from_date, to_date, user_ids) => {
    try {
      let userCondition = "";
      const queryParams = [];

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          userCondition = ` AND l.assigned_to IN (${placeholders})`;
          queryParams.push(...user_ids);
        } else if (user_ids) {
          userCondition = ` AND l.assigned_to = ?`;
          queryParams.push(user_ids);
        }
      }

      let dateFilterOverall = "(1=1)";
      let dateFilterUrgent = "(1=1)";
      const dParamsOverall = [];
      const dParamsUrgent = [];

      // if (from_date && to_date) {
      //   dateFilterOverall = "CAST(ps.next_due_date AS DATE) BETWEEN ? AND ?";
      //   dateFilterUrgent = "CAST(ps.next_due_date AS DATE) BETWEEN ? AND ?";
      //   dParamsOverall.push(from_date, to_date);
      //   dParamsUrgent.push(from_date, to_date);
      // }

      const sql = `
        SELECT 
            COUNT(DISTINCT CASE 
                WHEN (pm.total_amount - ps_agg.total_paid) > 0 
                AND (${dateFilterOverall})
                THEN pm.lead_id 
            END) AS overall_count,

            COUNT(DISTINCT CASE 
                WHEN (pm.total_amount - ps_agg.total_paid) > 0 
                AND CAST(ps.next_due_date AS DATE) = CURRENT_DATE
                THEN pm.lead_id 
            END) AS today_count,

            COUNT(DISTINCT CASE 
                WHEN (pm.total_amount - ps_agg.total_paid) > 0 
                AND c.class_percentage >= 30
                AND (${dateFilterUrgent})
                THEN c.id 
            END) AS urgent_due_count
        FROM payment_master pm
        INNER JOIN lead_master l ON l.id = pm.lead_id
        LEFT JOIN customers c ON c.lead_id = pm.lead_id
        INNER JOIN (
            SELECT 
                pt.payment_master_id,
                SUM(pt.amount) AS total_paid,
                MAX(pt.id) as latest_id
            FROM payment_trans pt
            WHERE pt.payment_status IN ('Verified', 'Verify Pending')
            GROUP BY pt.payment_master_id
        ) ps_agg ON ps_agg.payment_master_id = pm.id
        INNER JOIN payment_trans ps ON ps.id = ps_agg.latest_id
        WHERE 1=1 ${userCondition}
      `;

      const finalParams = [...dParamsOverall, ...dParamsUrgent, ...queryParams];

      const [result] = await pool.query(sql, finalParams);

      return {
        today_count: result[0].today_count || 0,
        overall_count: result[0].overall_count || 0,
        urgent_due_count: result[0].urgent_due_count || 0,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  partPayment: async (
    payment_master_id,
    invoice_date,
    paid_amount,
    convenience_fees,
    paymode_id,
    bank_id,
    payment_screenshot,
    payment_status,
    next_due_date,
    created_date,
    paid_date,
    place_of_payment,
    collected_by,
  ) => {
    try {
      // Check whether the previous payment is still pending stage
      const [isPaymentCheck] = await pool.query(
        `SELECT COUNT(id) AS pending_count FROM payment_trans WHERE payment_status IN ('Verify Pending', 'Rejected') AND payment_master_id = ?`,
        [payment_master_id],
      );
      if (isPaymentCheck[0].pending_count > 0)
        throw new Error("Kindly verify the previous payment");

      const [getPendingFees] = await pool.query(
        `SELECT pm.total_amount, SUM(pt.amount) AS paid_amount, (pm.total_amount - SUM(pt.amount)) AS balance_amount FROM payment_master AS pm INNER JOIN payment_trans AS pt ON pm.id = pt.payment_master_id WHERE pt.payment_status IN ('Verified', 'Verify Pending') AND pm.id = ?`,
        [payment_master_id],
      );

      if (parseFloat(paid_amount) > getPendingFees[0].balance_amount)
        throw new Error("Amount should be equal to or less then pending fees");

      const [getUserId] = await pool.query(
        `SELECT id, user_id FROM users WHERE user_id = ?`,
        [collected_by],
      );

      const invoiceNo = generateInvoiceNumber();
      const paymentTransQuery = `INSERT INTO payment_trans(
                                      payment_master_id,
                                      invoice_number,
                                      invoice_date,
                                      amount,
                                      convenience_fees,
                                      paymode_id,
                                      bank_id,
                                      payment_screenshot,
                                      payment_status,
                                      next_due_date,
                                      created_date,
                                      paid_date,
                                      is_second_due,
                                      collected_by,
                                      place_of_payment
                                  )
                                  VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const transValues = [
        payment_master_id,
        invoiceNo,
        invoice_date,
        paid_amount,
        convenience_fees,
        paymode_id,
        bank_id,
        payment_screenshot,
        payment_status,
        next_due_date,
        created_date,
        paid_date,
        1,
        getUserId[0].id,
        place_of_payment,
      ];

      const [transInsert] = await pool.query(paymentTransQuery, transValues);

      const [getCustomer] = await pool.query(
        `SELECT c.id FROM payment_master AS pm INNER JOIN customers AS c ON c.lead_id = pm.lead_id WHERE pm.id = ?`,
        [payment_master_id],
      );

      await pool.query(`UPDATE customers SET payment_date = ? WHERE id = ?`, [
        created_date,
        getCustomer[0].id,
      ]);

      const [historyResult] = await pool.query(
        `INSERT INTO customer_status_history (customer_id, status, updated_at, updated_by) VALUES (?, ?, ?, ?)`,
        [getCustomer[0].id, "Part Payment", created_date, collected_by],
      );

      await pool.query(
        `UPDATE customers SET latest_status_history_id = ? WHERE id = ?`,
        [historyResult.insertId, getCustomer[0].id],
      );

      return transInsert.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  paymentReject: async (
    payment_trans_id,
    rejected_date,
    reason,
    updated_by,
  ) => {
    try {
      const [isIdExists] = await pool.query(
        `SELECT id FROM payment_trans WHERE id = ?`,
        [payment_trans_id],
      );
      if (isIdExists.length <= 0) throw new Error("Invalid payment Id");
      const [result] = await pool.query(
        `UPDATE payment_trans SET payment_status = 'Rejected', rejected_date = ?, reason = ?, is_second_due = 0, is_last_pay_rejected = 1 WHERE id = ?`,
        [rejected_date, reason, payment_trans_id],
      );

      const [getCus] = await pool.query(
        `SELECT c.id FROM payment_trans AS pt INNER JOIN payment_master AS pm ON pt.payment_master_id = pm.id INNER JOIN customers AS c ON c.lead_id = pm.lead_id WHERE pt.id = ? GROUP BY c.id`,
        [payment_trans_id],
      );

      const [historyResult] = await pool.query(
        `INSERT INTO customer_status_history (customer_id, status, updated_at, updated_by) VALUES (?, ?, ?, ?)`,
        [getCus[0].id, "Payment Rejected", rejected_date, updated_by],
      );

      await pool.query(
        `UPDATE customers SET latest_status_history_id = ? WHERE id = ?`,
        [historyResult.insertId, getCus[0].id],
      );
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updatePayment: async (
    invoice_date,
    amount,
    convenience_fees,
    paymode_id,
    bank_id,
    payment_screenshot,
    paid_date,
    next_due_date,
    payment_trans_id,
    place_of_payment,
  ) => {
    try {
      const [isIdExists] = await pool.query(
        `SELECT payment_master_id FROM payment_trans WHERE id = ?`,
        [payment_trans_id],
      );
      if (isIdExists.length <= 0) throw new Error("Invalid Id");
      const [getCount] = await pool.query(
        `SELECT COUNT(id) AS payment_count FROM payment_trans WHERE payment_master_id = ?`,
        [isIdExists[0].payment_master_id],
      );
      let sql = `UPDATE
                      payment_trans
                  SET
                      invoice_date = ?,
                      amount = ?,
                      convenience_fees = ?,
                      paymode_id = ?,
                      bank_id = ?,
                      payment_screenshot = ?,
                      payment_status = "Verify Pending",
                      paid_date = ?,
                      next_due_date = ?,
                      place_of_payment = ?,
                      is_last_pay_rejected = 0`;

      sql +=
        getCount[0].payment_count > 1
          ? `, is_second_due = 1`
          : `, is_second_due = 0`;

      sql += ` WHERE id = ?`;

      const values = [
        invoice_date,
        amount,
        convenience_fees,
        paymode_id,
        bank_id,
        payment_screenshot,
        paid_date,
        next_due_date,
        place_of_payment,
        payment_trans_id,
      ];

      // Update payment details
      const [result] = await pool.query(sql, values);
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updatePaymentMaster: async (
    tax_type,
    gst_percentage,
    gst_amount,
    discount_amount,
    total_amount,
    payment_master_id,
    contact_person,
    company_name,
    contact_number,
    location,
    gst_number,
    address,
    next_due_date,
  ) => {
    try {
      const [isIdExists] = await pool.query(
        `SELECT id, lead_id FROM payment_master WHERE id = ?`,
        [payment_master_id],
      );
      if (isIdExists.length <= 0) throw new Error("Invalid Id");

      const [paidAmount] = await pool.query(
        `SELECT SUM(amount) AS paid_amount FROM payment_trans WHERE payment_master_id = ? AND payment_status NOT IN ('Rejected')`,
        [payment_master_id],
      );

      if (parseFloat(total_amount) < parseFloat(paidAmount[0].paid_amount))
        throw new Error("Total amount cannot be less than paid amout!");
      const sql = `UPDATE
                      payment_master
                  SET
                      tax_type = ?,
                      gst_percentage = ?,
                      gst_amount = ?,
                      discount_amount = ?,
                      total_amount = ?,
                      contact_person = ?,
                      company_name = ?,
                      contact_number = ?,
                      location = ?,
                      gst_number = ?,
                      address = ?
                  WHERE
                      id = ?`;
      const values = [
        tax_type,
        gst_percentage,
        gst_amount,
        discount_amount,
        total_amount,
        contact_person,
        company_name,
        contact_number,
        location,
        gst_number,
        address,
        payment_master_id,
      ];

      const [result] = await pool.query(sql, values);

      if (discount_amount <= 0) {
        let course_fees = total_amount - gst_amount;

        await pool.query(
          `UPDATE lead_master SET primary_fees = ? WHERE id = ?`,
          [course_fees, isIdExists[0].lead_id],
        );
      }

      let balanceAmount = 0;
      balanceAmount =
        parseFloat(total_amount) - parseFloat(paidAmount[0].paid_amount || 0);
      const [latestTrans] = await pool.query(
        `SELECT id FROM payment_trans WHERE payment_master_id = ? ORDER BY id DESC LIMIT 1`,
        [payment_master_id],
      );
      if (latestTrans.length > 0) {
        if (balanceAmount <= 0) {
          await pool.query(
            `UPDATE payment_trans SET next_due_date = ? WHERE id = ?`,
            [null, latestTrans[0].id],
          );
        } else if (next_due_date) {
          await pool.query(
            `UPDATE payment_trans SET next_due_date = ? WHERE id = ?`,
            [next_due_date, latestTrans[0].id],
          );
        }
      }
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  recievedList1: async (
    start_date,
    end_date,
    search_filter,
    page,
    limit,
    user_ids,
    payment_type,
    region_id,
    branch_id,
  ) => {
    try {
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      const queryParams = [];
      const countParams = [];
      const paymentParams = [];
      let baseConditions = `pt.payment_status IN ('Rejected', 'Verify Pending')`;
      let paymentCondition = ``;

      if (start_date && end_date) {
        baseConditions += ` AND pt.invoice_date >= ? AND pt.invoice_date < DATE_ADD(?, INTERVAL 1 DAY)`;
        queryParams.push(start_date, end_date);
        countParams.push(start_date, end_date);
        paymentParams.push(start_date, end_date);
      }

      if (search_filter) {
        baseConditions += ` AND (c.name LIKE ? OR c.phone LIKE ? OR t.name LIKE ? OR c.email LIKE ?)`;
        const searchStr = `%${search_filter}%`;
        queryParams.push(searchStr, searchStr, searchStr, searchStr);
        countParams.push(searchStr, searchStr, searchStr, searchStr);
        paymentParams.push(searchStr, searchStr, searchStr, searchStr);
      }

      if (user_ids && Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");
        const userFilter = ` AND l.assigned_to IN (${placeholders})`;
        baseConditions += userFilter;

        queryParams.push(...user_ids);
        countParams.push(...user_ids);
        paymentParams.push(...user_ids);
      }

      if (region_id) {
        baseConditions += ` AND r.id = ?`;
        queryParams.push(region_id);
        countParams.push(region_id);
        paymentParams.push(region_id);
      }

      if (branch_id) {
        baseConditions += ` AND b.id = ?`;
        queryParams.push(branch_id);
        countParams.push(branch_id);
        paymentParams.push(branch_id);
      }

      const monthCondition = `(CASE WHEN DAY(c.created_date) >= 26 THEN DATE_FORMAT(c.created_date, '%Y-%m-26') ELSE DATE_FORMAT(DATE_SUB(c.created_date, INTERVAL 1 MONTH), '%Y-%m-26') END) >= (CASE WHEN DAY(pt.invoice_date) >= 26 THEN DATE_FORMAT(pt.invoice_date, '%Y-%m-26') ELSE DATE_FORMAT(DATE_SUB(pt.invoice_date, INTERVAL 1 MONTH), '%Y-%m-26') END)`;

      let isSecondDueCondition = `pt.is_second_due = 0 AND ${monthCondition}`;
      if (payment_type === "NEW") {
        paymentCondition += ` AND pt.is_second_due = 0 AND ${monthCondition}`;
      } else if (payment_type === "REPAYMENT") {
        paymentCondition += ` AND (pt.is_second_due = 1 OR (pt.is_second_due = 0 AND NOT ${monthCondition}))`;
        isSecondDueCondition = `(pt.is_second_due = 1 OR (pt.is_second_due = 0 AND NOT ${monthCondition}))`;
      }

      let baseQuery = `
          FROM payment_trans pt
          INNER JOIN payment_master pm ON pm.id = pt.payment_master_id
          INNER JOIN customers c ON c.lead_id = pm.lead_id
          INNER JOIN lead_master l ON l.id = c.lead_id
          INNER JOIN users u ON u.user_id = l.assigned_to
          LEFT JOIN (
                        SELECT payment_master_id,
                        SUM(amount) AS paid_amount,
                        MIN(invoice_date) AS first_payment_date,
                        MAX(invoice_date) AS last_payment_date
                        FROM payment_trans
                        WHERE payment_status <> 'Rejected'
                        GROUP BY payment_master_id
                      ) AS t ON t.payment_master_id = pm.id
          LEFT JOIN branches b ON b.id = u.branch_id
          LEFT JOIN region r ON r.id = b.region_id
          LEFT JOIN payment_mode p ON p.id = pt.paymode_id
          LEFT JOIN banks AS bnk ON bnk.id = pt.bank_id
          LEFT JOIN class_mode AS cm ON cm.id = c.mode_of_class
          LEFT JOIN technologies t ON t.id = c.enrolled_course
          LEFT JOIN users cu ON pt.collected_by = cu.id
          LEFT JOIN branches AS ps ON ps.id = c.place_of_service
          WHERE c.status <> 'Form Pending' AND  ${baseConditions}
      `;

      const countQuery = `SELECT COUNT(pt.id) AS total, SUM(pt.amount) as total_paid_amount ${baseQuery}${paymentCondition}`;
      const paymentQuery = `SELECT COUNT(pt.id) AS total,
                            SUM(CASE WHEN pt.is_second_due = 0 AND ${monthCondition} THEN 1 ELSE 0 END) AS new_payment,
                            SUM(CASE WHEN pt.is_second_due = 1 OR (pt.is_second_due = 0 AND NOT ${monthCondition}) THEN 1 ELSE 0 END) AS re_payment,
                            SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' AND ${isSecondDueCondition} THEN 1 ELSE 0 END) AS chennai,
                            SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' AND ${isSecondDueCondition} THEN 1 ELSE 0 END) AS bangalore,
                            SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%' AND ${isSecondDueCondition} THEN 1 ELSE 0 END) AS hub ${baseQuery}`;

      baseQuery += `${paymentCondition}`;
      const [countResult] = await pool.query(countQuery, countParams);
      const [paymentResult] = await pool.query(paymentQuery, paymentParams);
      const total = countResult[0].total;
      const total_paid_amount = countResult[0].total_paid_amount || 0;

      let getQuery = `SELECT
                              x.trans_id,
                              x.master_id,
                              x.entry_date,
                              x.paid_date,
                              x.region_name,
                              x.branch_name,
                              x.closed_by,
                              x.closed_by_id,
                              x.customer_id,
                              x.cus_name,
                              x.cus_phone,
                              x.course_name,
                              x.student_id,
                              x.place_of_payment,
                              x.mode_of_class,
                              x.place_of_service,
                              x.place_of_service_name,
                              x.course_fees,
                              x.gst_amount,
                              x.total_course_fees,
                              x.paid_amount,
                              (x.total_course_fees - x.paid_amount) AS balance_amount,
                              x.convenience_fees,
                              x.collected_fees,
                              x.transacted_to,
                              x.bank_name,
                              x.collected_by,
                              x.collected_user_id,
                              x.payment_status,
                              x.verified_date,
                              x.is_second_due,
                              x.cus_reg_date,
                              x.total_days_taken,
                              x.end_date,
                              CASE
                                  WHEN x.cus_month >= x.current_month
                                      AND x.is_second_due = 0
                                  THEN 'New'
                                  WHEN x.cus_month >= x.current_month
                                      AND x.is_second_due = 1
                                  THEN 'CMJ'
                                  WHEN x.cus_month = DATE_SUB(x.current_month, INTERVAL 1 MONTH)
                                  THEN 'LMJ'
                                  WHEN x.cus_month <= DATE_SUB(x.current_month, INTERVAL 2 MONTH)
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
                                  u.user_id AS closed_by_id,
                                  c.id AS customer_id,
                                  c.student_id,
                                  c.name AS cus_name,
                                  c.phone AS cus_phone,
                                  t.name AS course_name,
                                  IFNULL(pt.place_of_payment, '') AS place_of_payment,
                                  cm.name AS mode_of_class,
                                  c.place_of_service,
                                  ps.name AS place_of_service_name,
                                  l.primary_fees AS course_fees,
                                  pm.gst_amount,
                                  pm.total_amount AS total_course_fees,
                                  IFNULL(pt.amount, 0) AS paid_amount,
                                  IFNULL(pt.convenience_fees, 0) AS convenience_fees,
                                  (pt.amount + pt.convenience_fees) AS collected_fees,
                                  p.name AS transacted_to,
                                  bnk.bank_name,
                                  cu.user_name AS collected_by,
                                  cu.user_id AS collected_user_id,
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
                                  END AS current_month,
                                  DATEDIFF(
                                    CASE
                                      WHEN IFNULL(t.paid_amount, 0) >= pm.total_amount
                                      THEN t.last_payment_date
                                      ELSE CURDATE()
                                    END,
                                    t.first_payment_date
                                  ) AS total_days_taken,
                                  t.first_payment_date,
                                  CASE
                                    WHEN IFNULL(t.paid_amount, 0) >= pm.total_amount
                                    THEN t.last_payment_date
                                    ELSE CURDATE()
                                  END AS end_date
                              ${baseQuery}
                              ORDER BY CAST(pt.created_date AS DATE) DESC, pt.id DESC`;

      if (page && limit) {
        getQuery += ` LIMIT ? OFFSET ?`;
        queryParams.push(limitNumber, offset);
      }

      getQuery += ` ) x ORDER BY x.entry_date DESC, x.trans_id DESC`;

      const [result] = await pool.query(getQuery, queryParams);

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

      const page_total_paid_amount = formattedResult.reduce(
        (sum, item) => sum + Number(item.paid_amount || 0),
        0,
      );

      return {
        data: formattedResult,
        status_count: {
          new_payment: paymentResult[0].new_payment || 0,
          re_payment: paymentResult[0].re_payment || 0,
          chennai: paymentResult[0].chennai || 0,
          bangalore: paymentResult[0].bangalore || 0,
          hub: paymentResult[0].hub || 0,
        },
        total_paid_amount: total_paid_amount,
        page_total_paid_amount: page_total_paid_amount,
        pagination: {
          total: parseInt(total),
          page: page ? pageNumber : null,
          limit: limit ? limitNumber : null,
          totalPages: page && limit ? Math.ceil(total / limitNumber) : null,
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  recievedList: async (
    start_date,
    end_date,
    search_filter,
    page,
    limit,
    user_ids,
    payment_type,
    region_id,
    branch_id,
  ) => {
    try {
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      // =========================================================
      // PARAMETERS
      // =========================================================

      const queryParams = [];
      const countParams = [];
      const paymentParams = [];

      // =========================================================
      // PAYMENT TYPE
      // =========================================================

      const normalizedPaymentType = payment_type?.toUpperCase();

      // =========================================================
      // COMMON CONDITIONS
      //
      // These conditions are used by BOTH:
      // 1. data
      // 2. status_count
      //
      // payment_type is NOT added here.
      // =========================================================

      let commonConditions = ``;

      // =========================================================
      // DATA PAYMENT STATUS CONDITION
      //
      // This condition is ONLY for data/count/data total.
      // =========================================================

      let dataPaymentStatusCondition = ``;

      if (normalizedPaymentType === "REJECTED") {
        dataPaymentStatusCondition = `
        AND pt.payment_status = 'Rejected'
      `;
      } else {
        // NEW / REPAYMENT
        // Existing behavior:
        // only Verify Pending records
        dataPaymentStatusCondition = `
        AND pt.payment_status = 'Verify Pending'
      `;
      }

      // =========================================================
      // DATE FILTER
      // =========================================================

      if (start_date && end_date) {
        commonConditions += `
        AND pt.created_date >= ?
        AND pt.created_date < DATE_ADD(?, INTERVAL 1 DAY)
      `;

        queryParams.push(start_date, end_date);
        countParams.push(start_date, end_date);
        paymentParams.push(start_date, end_date);
      }

      // =========================================================
      // SEARCH FILTER
      // =========================================================

      if (search_filter) {
        commonConditions += `
        AND (
          c.name LIKE ?
          OR c.phone LIKE ?
          OR tech.name LIKE ?
          OR c.email LIKE ?
        )
      `;

        const searchStr = `%${search_filter}%`;

        queryParams.push(searchStr, searchStr, searchStr, searchStr);

        countParams.push(searchStr, searchStr, searchStr, searchStr);

        paymentParams.push(searchStr, searchStr, searchStr, searchStr);
      }

      // =========================================================
      // USER FILTER
      // =========================================================

      if (user_ids && Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");

        const userFilter = `
        AND l.assigned_to IN (${placeholders})
      `;

        commonConditions += userFilter;

        queryParams.push(...user_ids);
        countParams.push(...user_ids);
        paymentParams.push(...user_ids);
      }

      // =========================================================
      // REGION & BRANCH FILTER (for data / count only; paymentQuery groups by branch so branch_counts stays unfiltered by region_id/branch_id)
      // =========================================================

      let statusCommonConditions = commonConditions;

      if (region_id) {
        commonConditions += `
        AND r.id = ?
      `;

        queryParams.push(region_id);
        countParams.push(region_id);
      }

      if (branch_id) {
        commonConditions += `
        AND b.id = ?
      `;

        queryParams.push(branch_id);
        countParams.push(branch_id);
      }

      // =========================================================
      // MONTH CONDITION
      // =========================================================

      const monthCondition = `
      (
        CASE
          WHEN DAY(c.created_date) >= 26
          THEN DATE_FORMAT(
            c.created_date,
            '%Y-%m-26'
          )
          ELSE DATE_FORMAT(
            DATE_SUB(
              c.created_date,
              INTERVAL 1 MONTH
            ),
            '%Y-%m-26'
          )
        END
      )
      >=
      (
        CASE
          WHEN DAY(pt.invoice_date) >= 26
          THEN DATE_FORMAT(
            pt.invoice_date,
            '%Y-%m-26'
          )
          ELSE DATE_FORMAT(
            DATE_SUB(
              pt.invoice_date,
              INTERVAL 1 MONTH
            ),
            '%Y-%m-26'
          )
        END
      )
    `;

      // =========================================================
      // DATA PAYMENT TYPE CONDITION
      //
      // THIS IS THE IMPORTANT PART
      //
      // payment_type affects ONLY DATA.
      // =========================================================

      let dataPaymentCondition = ``;

      if (normalizedPaymentType === "NEW") {
        dataPaymentCondition += `
        AND pt.is_second_due = 0
        AND ${monthCondition}
      `;
      } else if (normalizedPaymentType === "REPAYMENT") {
        dataPaymentCondition += `
        AND (
          pt.is_second_due = 1
          OR (
            pt.is_second_due = 0
            AND NOT (${monthCondition})
          )
        )
      `;
      } else if (normalizedPaymentType === "REJECTED") {
        // REJECT DOES NOT use:
        // is_second_due
        // monthCondition
        //
        // It only uses:
        // pt.payment_status = 'Rejected'
        //
        // That condition is already added above.
        dataPaymentCondition += ``;
      }

      // =========================================================
      // LOCATION COUNT CONDITION
      // =========================================================

      let locationPaymentCondition = ``;

      if (normalizedPaymentType === "NEW") {
        locationPaymentCondition = `
    pt.payment_status = 'Verify Pending'
    AND pt.is_second_due = 0
    AND ${monthCondition}
  `;
      } else if (normalizedPaymentType === "REPAYMENT") {
        locationPaymentCondition = `
    pt.payment_status = 'Verify Pending'
    AND (
      pt.is_second_due = 1
      OR (
        pt.is_second_due = 0
        AND NOT (${monthCondition})
      )
    )
  `;
      } else if (normalizedPaymentType === "REJECTED") {
        locationPaymentCondition = `
    pt.payment_status = 'Rejected'
  `;
      }
      // =========================================================
      // BASE QUERY
      //
      // Used for DATA and DATA COUNT
      // =========================================================

      const dataBaseQuery = `
      FROM payment_trans pt

      INNER JOIN payment_master pm
        ON pm.id = pt.payment_master_id

      INNER JOIN customers c
        ON c.lead_id = pm.lead_id

      INNER JOIN lead_master l
        ON l.id = c.lead_id

      INNER JOIN users u
        ON u.user_id = l.assigned_to

      LEFT JOIN (
        SELECT
          payment_master_id,
          SUM(amount) AS paid_amount,
          MIN(invoice_date) AS first_payment_date,
          MAX(invoice_date) AS last_payment_date
        FROM payment_trans
        WHERE payment_status <> 'Rejected'
        GROUP BY payment_master_id
      ) AS pay
        ON pay.payment_master_id = pm.id

      LEFT JOIN branches b
        ON b.id = u.branch_id

      LEFT JOIN region r
        ON r.id = b.region_id

      LEFT JOIN payment_mode p
        ON p.id = pt.paymode_id

      LEFT JOIN banks AS bnk
        ON bnk.id = pt.bank_id

      LEFT JOIN class_mode AS cm
        ON cm.id = c.mode_of_class

      LEFT JOIN technologies AS tech
        ON tech.id = c.enrolled_course

      LEFT JOIN users cu
        ON pt.collected_by = cu.id

      LEFT JOIN branches AS ps
        ON ps.id = c.place_of_service

      WHERE c.status <> 'Form Pending'

      ${dataPaymentStatusCondition}

      ${commonConditions}

      ${dataPaymentCondition}
    `;

      // =========================================================
      // STATUS COUNT BASE QUERY
      //
      // IMPORTANT:
      //
      // NO payment_type condition here.
      //
      // It contains BOTH:
      // Rejected
      // Verify Pending
      //
      // Therefore status_count is independent.
      // =========================================================

      const statusBaseQuery = `
      FROM payment_trans pt

      INNER JOIN payment_master pm
        ON pm.id = pt.payment_master_id

      INNER JOIN customers c
        ON c.lead_id = pm.lead_id

      INNER JOIN lead_master l
        ON l.id = c.lead_id

      INNER JOIN users u
        ON u.user_id = l.assigned_to

      LEFT JOIN (
        SELECT
          payment_master_id,
          SUM(amount) AS paid_amount,
          MIN(invoice_date) AS first_payment_date,
          MAX(invoice_date) AS last_payment_date
        FROM payment_trans
        WHERE payment_status <> 'Rejected'
        GROUP BY payment_master_id
      ) AS pay
        ON pay.payment_master_id = pm.id

      LEFT JOIN branches b
        ON b.id = u.branch_id

      LEFT JOIN region r
        ON r.id = b.region_id

      LEFT JOIN payment_mode p
        ON p.id = pt.paymode_id

      LEFT JOIN banks AS bnk
        ON bnk.id = pt.bank_id

      LEFT JOIN class_mode AS cm
        ON cm.id = c.mode_of_class

      LEFT JOIN technologies AS tech
        ON tech.id = c.enrolled_course

      LEFT JOIN users cu
        ON pt.collected_by = cu.id

      LEFT JOIN branches AS ps
        ON ps.id = c.place_of_service

      WHERE c.status <> 'Form Pending'

      AND pt.payment_status IN (
        'Rejected',
        'Verify Pending'
      )

      ${statusCommonConditions}
    `;

      // =========================================================
      // COUNT QUERY
      //
      // payment_type DOES affect this.
      // =========================================================

      const countQuery = `
      SELECT
        COUNT(pt.id) AS total,
        SUM(pt.amount) AS total_paid_amount

      ${dataBaseQuery}
    `;

      // =========================================================
      // STATUS COUNT + BRANCH COUNT QUERY (single pass)
      //
      // payment_type DOES NOT affect status_count; locationPaymentCondition affects region & branch counts.
      // =========================================================

      const locationCondSql = locationPaymentCondition
        ? `AND (${locationPaymentCondition})`
        : "";

      const paymentQuery = `
    SELECT
        u.branch_id AS user_branch_id,
        b.region_id AS user_region_id,

        COUNT(pt.id) AS total,

        SUM(
            CASE
                WHEN pt.payment_status = 'Verify Pending'
                AND pt.is_second_due = 0
                AND ${monthCondition}
                THEN 1
                ELSE 0
            END
        ) AS new_payment,

        SUM(
            CASE
                WHEN pt.payment_status = 'Verify Pending'
                AND (
                    pt.is_second_due = 1
                    OR (
                        pt.is_second_due = 0
                        AND NOT (${monthCondition})
                    )
                )
                THEN 1
                ELSE 0
            END
        ) AS re_payment,

        SUM(
            CASE
                WHEN pt.payment_status = 'Rejected'
                THEN 1
                ELSE 0
            END
        ) AS rejects,

        SUM(
    CASE
        WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
        ${locationCondSql}
        THEN 1
        ELSE 0
    END
) AS chennai,
SUM(
    CASE
        WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
        ${locationCondSql}
        THEN 1
        ELSE 0
    END
) AS bangalore,

      SUM(
    CASE
        WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
        ${locationCondSql}
        THEN 1
        ELSE 0
    END
) AS hub,

      SUM(
    CASE
        WHEN (
          l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
          OR l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
          OR l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
        )
        ${locationCondSql}
        THEN 1
        ELSE 0
    END
) AS region_branch_count

    ${statusBaseQuery}
    GROUP BY u.branch_id, b.region_id
    `;

      // =========================================================
      // EXECUTE COUNT, STATUS/BRANCH COUNT & CATALOG IN PARALLEL
      // =========================================================

      const [[countResult], [paymentResult], branchCatalog] = await Promise.all(
        [
          pool.query(countQuery, countParams),
          pool.query(paymentQuery, paymentParams),
          getBranchCatalog(),
        ],
      );

      let newPaymentCount = 0;
      let rePaymentCount = 0;
      let rejectsCount = 0;
      let chennaiCount = 0;
      let bangaloreCount = 0;
      let hubCount = 0;
      const branchCountMap = new Map();
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;

      (paymentResult || []).forEach((row) => {
        const rowBranchId =
          row.user_branch_id != null ? Number(row.user_branch_id) : null;
        const rowRegionId =
          row.user_region_id != null ? Number(row.user_region_id) : null;

        if (rowBranchId !== null) {
          branchCountMap.set(
            rowBranchId,
            (branchCountMap.get(rowBranchId) || 0) +
              Number(row.region_branch_count || 0),
          );
        }

        const matchesRegion =
          filterRegionId === null || rowRegionId === filterRegionId;
        const matchesBranch =
          filterBranchId === null || rowBranchId === filterBranchId;

        if (matchesRegion && matchesBranch) {
          newPaymentCount += Number(row.new_payment || 0);
          rePaymentCount += Number(row.re_payment || 0);
          rejectsCount += Number(row.rejects || 0);
          chennaiCount += Number(row.chennai || 0);
          bangaloreCount += Number(row.bangalore || 0);
          hubCount += Number(row.hub || 0);
        }
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      const total = countResult[0].total;

      const total_paid_amount = countResult[0].total_paid_amount || 0;

      // =========================================================
      // MAIN DATA QUERY
      // =========================================================

      let getQuery = `
      SELECT

        x.trans_id,
        x.master_id,
        x.entry_date,
        x.paid_date,
        x.region_name,
        x.branch_name,
        x.closed_by,
        x.closed_by_view_user_id,
        x.closed_by_id,
        x.customer_id,
        x.cus_name,
        x.cus_phone,
        x.course_name,
        x.student_id,
        x.place_of_payment,
        x.mode_of_class,
        x.place_of_service,
        x.place_of_service_name,
        x.course_fees,
        x.gst_amount,
        x.total_course_fees,
        x.paid_amount,

        (
          x.total_course_fees - x.paid_amount
        ) AS balance_amount,

        x.convenience_fees,
        x.collected_fees,
        x.transacted_to,
        x.bank_name,
        x.collected_by,
        x.collected_by_view_user_id,
        x.collected_user_id,
        x.payment_status,
        x.verified_date,
        x.is_second_due,
        x.cus_reg_date,
        x.total_days_taken,
        x.end_date,

        CASE

          WHEN x.cus_month >= x.current_month
            AND x.is_second_due = 0
          THEN 'New'

          WHEN x.cus_month >= x.current_month
            AND x.is_second_due = 1
          THEN 'CMJ'

          WHEN x.cus_month =
            DATE_SUB(
              x.current_month,
              INTERVAL 1 MONTH
            )
          THEN 'LMJ'

          WHEN x.cus_month <=
            DATE_SUB(
              x.current_month,
              INTERVAL 2 MONTH
            )
          THEN 'PMJ'

          ELSE 'Other'

        END AS collection_type

      FROM (

        SELECT

          pt.id AS trans_id,

          pt.payment_master_id AS master_id,

          CAST(
            pt.created_date AS DATE
          ) AS entry_date,

          pt.invoice_date AS paid_date,

          r.name AS region_name,

          b.name AS branch_name,

          u.user_name AS closed_by,
          u.view_user_id as closed_by_view_user_id,

          u.user_id AS closed_by_id,

          c.id AS customer_id,

          c.student_id,

          c.name AS cus_name,

          c.phone AS cus_phone,

          tech.name AS course_name,

          IFNULL(
            pt.place_of_payment,
            ''
          ) AS place_of_payment,

          cm.name AS mode_of_class,

          c.place_of_service,

          ps.name AS place_of_service_name,

          l.primary_fees AS course_fees,

          pm.gst_amount,

          pm.total_amount AS total_course_fees,

          IFNULL(
            pt.amount,
            0
          ) AS paid_amount,

          IFNULL(
            pt.convenience_fees,
            0
          ) AS convenience_fees,

          (
            pt.amount + pt.convenience_fees
          ) AS collected_fees,

          p.name AS transacted_to,

          bnk.bank_name,

          cu.user_name AS collected_by,
          cu.view_user_id as collected_by_view_user_id,

          cu.user_id AS collected_user_id,

          pt.payment_status,

          pt.verified_date,

          pt.is_second_due,

          CAST(
            c.created_date AS DATE
          ) AS cus_reg_date,

          CASE
            WHEN DAY(pt.invoice_date) >= 26
            THEN DATE_FORMAT(
              pt.invoice_date,
              '%Y-%m-26'
            )
            ELSE DATE_FORMAT(
              DATE_SUB(
                pt.invoice_date,
                INTERVAL 1 MONTH
              ),
              '%Y-%m-26'
            )
          END AS paid_month,

          CASE
            WHEN DAY(c.created_date) >= 26
            THEN DATE_FORMAT(
              c.created_date,
              '%Y-%m-26'
            )
            ELSE DATE_FORMAT(
              DATE_SUB(
                c.created_date,
                INTERVAL 1 MONTH
              ),
              '%Y-%m-26'
            )
          END AS cus_month,

          CASE
            WHEN DAY(pt.invoice_date) >= 26
            THEN DATE_FORMAT(
              pt.invoice_date,
              '%Y-%m-26'
            )
            ELSE DATE_FORMAT(
              DATE_SUB(
                pt.invoice_date,
                INTERVAL 1 MONTH
              ),
              '%Y-%m-26'
            )
          END AS current_month,

          DATEDIFF(

            CASE
              WHEN IFNULL(
                pay.paid_amount,
                0
              ) >= pm.total_amount

              THEN pay.last_payment_date

              ELSE CURDATE()

            END,

            pay.first_payment_date

          ) AS total_days_taken,

          pay.first_payment_date,

          CASE

            WHEN IFNULL(
              pay.paid_amount,
              0
            ) >= pm.total_amount

            THEN pay.last_payment_date

            ELSE CURDATE()

          END AS end_date

        ${dataBaseQuery}

        ORDER BY
          CAST(
            pt.created_date AS DATE
          ) DESC,
          pt.id DESC
      `;

      // =========================================================
      // PAGINATION
      // =========================================================

      if (page && limit) {
        getQuery += `
        LIMIT ?
        OFFSET ?
      `;

        queryParams.push(limitNumber, offset);
      }

      getQuery += `
        ) x

      ORDER BY
        x.entry_date DESC,
        x.trans_id DESC
    `;

      // =========================================================
      // GET DATA
      // =========================================================

      const [result] = await pool.query(getQuery, queryParams);

      // =========================================================
      // CALCULATE BALANCE
      // =========================================================

      const formattedResult = await Promise.all(
        result.map(async (item) => {
          let feesBalance = 0;
          let balance = 0;

          const [paidAmount] = await pool.query(
            `
            SELECT
              IFNULL(
                SUM(amount),
                0
              ) AS paid_amount

            FROM payment_trans

            WHERE payment_master_id = ?

            AND id < ?

            AND payment_status <> 'Rejected'
          `,
            [item.master_id, item.trans_id],
          );

          feesBalance =
            Number(item.total_course_fees) - Number(paidAmount[0].paid_amount);

          balance = feesBalance - Number(item.paid_amount);

          return {
            ...item,

            fees_balance: feesBalance,

            balance_due: balance,
          };
        }),
      );

      // =========================================================
      // PAGE TOTAL PAID AMOUNT
      // =========================================================

      const page_total_paid_amount = formattedResult.reduce(
        (sum, item) => sum + Number(item.paid_amount || 0),
        0,
      );

      // =========================================================
      // FINAL RESPONSE
      // =========================================================

      return {
        data: formattedResult,

        // =======================================================
        // STATUS COUNT IS COMPLETELY INDEPENDENT
        // FROM payment_type
        // =======================================================

        status_count: {
          new_payment: newPaymentCount,

          re_payment: rePaymentCount,

          rejected: rejectsCount,

          chennai: chennaiCount,

          bangalore: bangaloreCount,

          hub: hubCount,
        },

        branch_counts,

        // =======================================================
        // THESE ARE BASED ON payment_type
        // =======================================================

        total_paid_amount: total_paid_amount,

        page_total_paid_amount: page_total_paid_amount,

        pagination: {
          total: parseInt(total),

          page: page ? pageNumber : null,

          limit: limit ? limitNumber : null,

          totalPages: page && limit ? Math.ceil(total / limitNumber) : null,
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },
  feeHistory: async (
    start_date,
    end_date,
    search_filter,
    page,
    limit,
    bucket,
    user_ids,
    region_id,
    branch_id,
    date_type,
  ) => {
    try {
      const queryParams = [];
      const countParams = [];
      const bucketParams = [];

      const pageNumber = parseInt(page) || 1;
      const limitNumber = parseInt(limit) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      let bucketQuery = `SELECT
                        su.branch_id AS user_branch_id,
                        b.region_id AS user_region_id,
                        COUNT(*) AS total,
                        SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' THEN 1 ELSE 0 END) AS chennai,
                        SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' THEN 1 ELSE 0 END) AS bangalore,
                        SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%' THEN 1 ELSE 0 END) AS hub,
                        SUM(
                          CASE
                            WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                              OR lm.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                              OR lm.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
                            THEN 1
                            ELSE 0
                          END
                        ) AS region_branch_count
                        FROM
                          lead_master AS lm
                      LEFT JOIN customers AS c ON c.lead_id = lm.id
                      LEFT JOIN class_mode AS cm ON cm.id = c.mode_of_class
                      LEFT JOIN branches AS ps ON ps.id = c.place_of_service
                      LEFT JOIN technologies AS t ON t.id = c.enrolled_course
                      LEFT JOIN payment_master AS pm ON pm.lead_id = c.lead_id
                  LEFT JOIN (
    SELECT 
        payment_master_id,
        SUM(amount) AS paid_amount,
        MIN(invoice_date) AS first_payment_date,
        MAX(invoice_date) AS last_payment_date,
        (
            SELECT pt2.verified_date
            FROM payment_trans pt2
            WHERE pt2.payment_master_id = pt.payment_master_id
              AND pt2.payment_status <> 'Rejected'
            ORDER BY pt2.id DESC
            LIMIT 1
        ) AS last_payment_verified_date,
        COUNT(id) AS installment_count
    FROM payment_trans pt
    WHERE payment_status <> 'Rejected'
    GROUP BY payment_master_id
) AS t ON t.payment_master_id = pm.id
                      LEFT JOIN users AS su ON su.user_id = lm.assigned_to
                      LEFT JOIN branches AS b ON b.id = su.branch_id
                      LEFT JOIN region AS r ON r.id = b.region_id
                      WHERE 1 = 1`;

      let baseCondition = `FROM
                          lead_master AS lm
                      LEFT JOIN customers AS c ON c.lead_id = lm.id
                      LEFT JOIN class_mode AS cm ON cm.id = c.mode_of_class
                      LEFT JOIN branches AS ps ON ps.id = c.place_of_service
                      LEFT JOIN technologies AS t ON t.id = c.enrolled_course
                      LEFT JOIN payment_master AS pm ON pm.lead_id = c.lead_id
                      LEFT JOIN (
    SELECT 
        payment_master_id,
        SUM(amount) AS paid_amount,
        MIN(invoice_date) AS first_payment_date,
        MAX(invoice_date) AS last_payment_date,
        (
            SELECT pt2.verified_date
            FROM payment_trans pt2
            WHERE pt2.payment_master_id = pt.payment_master_id
              AND pt2.payment_status <> 'Rejected'
            ORDER BY pt2.id DESC
            LIMIT 1
        ) AS last_payment_verified_date,
        COUNT(id) AS installment_count
    FROM payment_trans pt
    WHERE payment_status <> 'Rejected'
    GROUP BY payment_master_id
) AS t ON t.payment_master_id = pm.id
                      LEFT JOIN users AS su ON su.user_id = lm.assigned_to
                      LEFT JOIN branches AS b ON b.id = su.branch_id
                      LEFT JOIN region AS r ON r.id = b.region_id
                      WHERE 1 = 1`;

      if (search_filter) {
        baseCondition += ` AND (c.name LIKE '%${search_filter}%' OR c.phone LIKE '%${search_filter}%' OR c.email LIKE '%${search_filter}%' OR t.name LIKE '%${search_filter}%' OR c.student_id LIKE '%${search_filter}%')`;
      }

      if (region_id) {
        baseCondition += ` AND r.id = ?`;
        countParams.push(region_id);
        queryParams.push(region_id);
      }

      if (branch_id) {
        baseCondition += ` AND b.id = ?`;
        countParams.push(branch_id);
        queryParams.push(branch_id);
      }

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");
          baseCondition += ` AND lm.assigned_to IN (${placeholders})`;
          bucketQuery += ` AND lm.assigned_to IN (${placeholders})`;
          countParams.push(...user_ids);
          bucketParams.push(...user_ids);
          queryParams.push(...user_ids);
        } else {
          baseCondition += ` AND lm.assigned_to = ?`;
          bucketQuery += ` AND lm.assigned_to = ?`;
          countParams.push(user_ids);
          bucketParams.push(user_ids);
          queryParams.push(user_ids);
        }
      }

      if (start_date && end_date) {
        if (date_type == "joining_date") {
          baseCondition += ` AND COALESCE(c.date_of_joining, c.created_date) >= ? AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
          bucketQuery += ` AND COALESCE(c.date_of_joining, c.created_date) >= ? AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
          queryParams.push(start_date, end_date);
          countParams.push(start_date, end_date);
          bucketParams.push(start_date, end_date);
        } else if (date_type == "last_payment_verified_date") {
          baseCondition += ` AND COALESCE(t.last_payment_verified_date) >= ? AND COALESCE(t.last_payment_verified_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
          bucketQuery += ` AND COALESCE(t.last_payment_verified_date) >= ? AND COALESCE(t.last_payment_verified_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
          queryParams.push(start_date, end_date);
          countParams.push(start_date, end_date);
          bucketParams.push(start_date, end_date);
        }
      }
      if (bucket) {
        baseCondition += ` AND r.name = ?`;
        queryParams.push(bucket);
        countParams.push(bucket);
      }

      let countQuery = `SELECT COUNT(*) AS total, SUM(pm.total_amount - t.paid_amount) AS total_balance ${baseCondition}`;
      let getQuery = `SELECT
                          c.id AS customer_id,
                          c.name AS customer_name,
                          c.phone AS customer_phone,
                          c.email AS customer_email,
                          c.student_id,
                          t.name AS course_name,
                          c.date_of_joining,
                          lm.primary_fees,
                          pm.gst_amount,
                          pm.discount_amount,
                          pm.total_amount,
                          t.paid_amount,
                          (pm.total_amount - t.paid_amount) AS balance_amount,
                          b.name AS branch_name,
                          r.name AS region_name,
                          cm.name AS mode_of_class,
                          ps.name AS place_of_service_name,
                          pm.id AS payment_master_id,
                          lm.id AS lead_id,
                          lm.assigned_to,
                          t.last_payment_verified_date , 
                          su.user_name AS assigned_to_name,
                          su.view_user_id  as assigned_to_view_user_id,
                          DATEDIFF(
                            CASE
                              WHEN IFNULL(t.paid_amount, 0) >= pm.total_amount
                                THEN t.last_payment_date
                              ELSE CURDATE()
                            END,
                            t.first_payment_date
                          ) AS total_days_taken,
                          t.first_payment_date,
                          CASE
                            WHEN IFNULL(t.paid_amount, 0) >= pm.total_amount
                              THEN t.last_payment_date
                            ELSE CURDATE()
                          END AS end_date,
                          t.installment_count
                      ${baseCondition}`;

      if (date_type && date_type == "joining_date") {
        getQuery += ` ORDER BY c.date_of_joining DESC`;
      } else if (date_type && date_type == "last_payment_verified_date") {
        getQuery += ` ORDER BY t.last_payment_verified_date DESC`;
      }

      if (page && limit) {
        getQuery += ` LIMIT ? OFFSET ?`;
        queryParams.push(limitNumber, offset);
      }

      bucketQuery += ` GROUP BY su.branch_id, b.region_id`;

      const [[countData], [result], [bucketData], branchCatalog] =
        await Promise.all([
          pool.query(countQuery, countParams),
          pool.query(getQuery, queryParams),
          pool.query(bucketQuery, bucketParams),
          getBranchCatalog(),
        ]);

      const total = countData[0].total || 0;
      const totalBalance = countData[0].total_balance || 0;

      let chennaiCount = 0;
      let bangaloreCount = 0;
      let hubCount = 0;
      const branchCountMap = new Map();
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;

      (bucketData || []).forEach((row) => {
        const rowBranchId =
          row.user_branch_id != null ? Number(row.user_branch_id) : null;
        const rowRegionId =
          row.user_region_id != null ? Number(row.user_region_id) : null;

        if (rowBranchId !== null) {
          branchCountMap.set(
            rowBranchId,
            (branchCountMap.get(rowBranchId) || 0) +
              Number(row.region_branch_count || 0),
          );
        }

        const matchesRegion =
          filterRegionId === null || rowRegionId === filterRegionId;
        const matchesBranch =
          filterBranchId === null || rowBranchId === filterBranchId;

        if (matchesRegion && matchesBranch) {
          chennaiCount += Number(row.chennai || 0);
          bangaloreCount += Number(row.bangalore || 0);
          hubCount += Number(row.hub || 0);
        }
      });

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      return {
        data: result,
        pagination: {
          total: parseInt(total),
          page: page ? parseInt(page) : null,
          limit: limit ? parseInt(limit) : null,
          totalPages: page && limit ? Math.ceil(total / limitNumber) : null,
          totalBalance: parseInt(totalBalance),
        },
        bucketData: {
          chennai: parseInt(chennaiCount),
          bangalore: parseInt(bangaloreCount),
          hub: parseInt(hubCount),
        },
        branch_counts,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  refundList: async (
    start_date,
    end_date,
    status,
    search_filter,
    user_ids,
    page,
    limit,
    region_id,
    branch_id,
  ) => {
    try {
      const queryParams = [];
      const countParams = [];
      const countQueryParams = [];
      const refundQueryParams = [];

      let getQuery = `SELECT
                      c.id,
                      c.lead_id,
                      c.student_id,
                      c.name,
                      c.email,
                      c.phonecode,
                      cm.name as mode_of_class,
                      c.phone,
                      c.whatsapp,
                      c.whatsapp_phone_code,
                      cshy.status_date as last_updated_at, 
                      re.id AS region_id,
                      b.id AS branch_id,
                      re.name AS region_name,
                      b.name AS branch_name,
                      c.date_of_joining,
                      c.is_certificate_generated,
                      CASE WHEN c.enrolled_course IS NOT NULL THEN c.enrolled_course ELSE l.primary_course_id END AS enrolled_course,
                      CASE WHEN c.enrolled_course IS NOT NULL THEN t.name ELSE tg.name END AS course_name,
                      l.primary_fees,
                      c.status,
                      c.is_form_sent,
                      c.is_customer_updated,
                      c.created_date,
                      l.assigned_to AS lead_assigned_to_id,
                      au.user_name AS lead_assigned_to_name,
                      au.view_user_id as lead_assigned_to_view_user_id,
                      c.linkedin_review,
                      c.google_review,
                      c.payment_date AS last_payment_date,
                      c.class_percentage,
                      c.class_scheduled_at,
                      pt1.is_second_due AS is_second_due,
                      pt1.is_last_pay_rejected,
                      COALESCE(ps.total_paid, 0) AS paid_amount,
                      pm.total_amount AS total_course_amount,
                      pm.discount_amount,
                      l.ra_id,
                      l.hr_id,
                       'yes' AS user_edit_access,
                      ra_user.user_name AS ra_name,
                      ra_user.view_user_id as ra_view_user_id,
                      hr_user.user_name AS hr_name,
                      hr_user.view_user_id as hr_view_user_id,
                      c.is_linkedin_verified,
                      c.is_google_verified
                      
                    FROM
                        customers AS c
                    LEFT JOIN customer_status_history AS csh
                        ON csh.id = c.latest_status_history_id
                    LEFT JOIN technologies AS t ON
                        c.enrolled_course = t.id
                    LEFT JOIN region AS r ON
                        r.id = c.region_id
                    LEFT JOIN lead_master AS l ON
                        l.id = c.lead_id
                    LEFT JOIN payment_master AS pm ON
                      pm.lead_id = c.lead_id
                    LEFT JOIN technologies AS tg ON
                        l.primary_course_id = tg.id
                    LEFT JOIN users AS au ON
                        au.user_id = l.assigned_to
                    LEFT JOIN branches AS b ON
                        au.branch_id = b.id
                    LEFT JOIN region AS re ON
                        b.region_id = re.id
                    LEFT JOIN users AS ra_user ON
                        ra_user.user_id = l.ra_id
                    LEFT JOIN users AS hr_user ON
                        hr_user.user_id = l.hr_id
                    LEFT JOIN class_mode AS cm ON
                            c.mode_of_class = cm.id
                    LEFT JOIN(
                      SELECT
                          payment_master_id,
                          MAX(id) AS latest_trans_id,
                          SUM(amount) AS total_paid
                        FROM payment_trans
                        WHERE payment_status IN ('Verified', 'Verify Pending')
                        GROUP BY payment_master_id
                    ) AS ps ON ps.payment_master_id = pm.id
                    LEFT JOIN payment_trans AS pt ON
                      pt.id = ps.latest_trans_id
                    LEFT JOIN(
                      SELECT
                          payment_master_id,
                          MAX(id) AS latest_trans_id
                        FROM payment_trans
                        GROUP BY payment_master_id
                    ) AS ps1 ON ps1.payment_master_id = pm.id
                    LEFT JOIN payment_trans AS pt1 ON
                      pt1.id = ps1.latest_trans_id
                    left join(
                    select  customer_id, max(id) as latest_status_history_id  from customer_track
                    group by customer_id) as latest_status on latest_status.customer_id = c.id
                    LEFT JOIN customer_track AS cshy ON cshy.id = latest_status.latest_status_history_id
                    WHERE 1 = 1 and c.status in ('Refund Request','Refund Ready to Pay','Refunded') `;

      // Get pagination count query
      let countQuery = `SELECT
                            COUNT(c.id) AS total,
                           SUM(rc.refund_amount) as overall_refunded_amount 
                        FROM customers AS c
                        LEFT JOIN customer_status_history AS csh
                            ON csh.id = c.latest_status_history_id
                        left join refund_customers as rc 
                        on rc.customer_id = c.id 
                        LEFT JOIN technologies AS t
                            ON c.enrolled_course = t.id
                        LEFT JOIN region AS r
                            ON r.id = c.region_id
                        LEFT JOIN lead_master AS l
                            ON l.id = c.lead_id
                        LEFT JOIN payment_master AS pm
                            ON pm.lead_id = c.lead_id
                        LEFT JOIN technologies AS tg
                            ON l.primary_course_id = tg.id
                        LEFT JOIN class_mode AS cm ON
                            c.mode_of_class = cm.id
                        LEFT JOIN users AS au
                            ON au.user_id = l.assigned_to
                        LEFT JOIN branches AS b ON
                        au.branch_id = b.id
                    LEFT JOIN region AS re ON
                        b.region_id = re.id
                        LEFT JOIN (
                            SELECT
                                MAX(id) AS trainer_map_id,
                                customer_id
                            FROM trainer_mapping
                            GROUP BY customer_id
                        ) AS latest_map
                            ON latest_map.customer_id = c.id
                        LEFT JOIN trainer_mapping map
                            ON map.id = latest_map.trainer_map_id
                        LEFT JOIN trainer AS tr
                            ON tr.id = map.trainer_id
                        LEFT JOIN users AS tus
                            ON tr.created_by = tus.user_id
                        LEFT JOIN (
                            SELECT
                                payment_master_id,
                                MAX(id) AS latest_trans_id,
                                SUM(amount) AS total_paid
                            FROM payment_trans
                            WHERE payment_status IN ('Verified', 'Verify Pending')
                            GROUP BY payment_master_id
                        ) AS ps
                            ON ps.payment_master_id = pm.id
                        LEFT JOIN payment_trans AS pt
                            ON pt.id = ps.latest_trans_id
                        LEFT JOIN(
                          SELECT
                            payment_master_id,
                            MAX(id) AS latest_trans_id
                            FROM payment_trans
                            GROUP BY payment_master_id
                        ) AS ps1 ON ps1.payment_master_id = pm.id
                        LEFT JOIN payment_trans AS pt1 ON
                          pt1.id = ps1.latest_trans_id
                        WHERE 1 = 1 and c.status in ('Refund Request','Refund Ready to Pay','Refunded') `;

      // All your existing count queries remain unchanged (getCountQuery grouped by branch for single-pass branch_counts)
      let getCountQuery = `SELECT
                            au.branch_id AS user_branch_id,
                            b.region_id AS user_region_id,
                            SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'  THEN 1 ELSE 0 END) AS chennai_region,
                            SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'  THEN 1 ELSE 0 END) AS bangalore_region,
                            SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'  THEN 1 ELSE 0 END) AS hub_region,
                            SUM(
                              CASE
                                WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                                  OR l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                                  OR l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
                                THEN 1
                                ELSE 0
                              END
                            ) AS region_branch_count

                             
                        FROM customers AS c
                        LEFT JOIN lead_master AS l ON
                            c.lead_id = l.id
                        LEFT JOIN users AS au ON
                        l.assigned_to = au.user_id
                        LEFT JOIN branches AS b ON
                        au.branch_id = b.id
                    LEFT JOIN region AS re ON
                        b.region_id = re.id
                        LEFT JOIN region AS r ON
                            r.id = c.region_id
                        LEFT JOIN payment_master AS pm ON
                            c.lead_id = pm.lead_id
                        LEFT JOIN class_mode AS cm ON
                            c.mode_of_class = cm.id
                        LEFT JOIN customer_status_history AS csh
                            ON csh.id = c.latest_status_history_id
                        LEFT JOIN technologies AS t ON
                        c.enrolled_course = t.id
                        WHERE
                            1 = 1 and c.status in ('Refund Request','Refund Ready to Pay','Refunded') `;

      let refundquery = `SELECT
      count(c.id) as overall_refund_count,
                          COUNT(CASE WHEN c.status IN('Refund Request') THEN 1 END) AS total_refund_request_count,
                          COUNT(CASE WHEN c.status IN('Refund Ready to Pay') THEN 1 END) AS total_refund_ready_to_pay_count,
                          COUNT(CASE WHEN c.status IN('Refunded') THEN 1 END) AS total_refunded_count

                             
                        FROM customers AS c
                        LEFT JOIN lead_master AS l ON
                            c.lead_id = l.id
                        LEFT JOIN users AS au ON
                        l.assigned_to = au.user_id
                        LEFT JOIN branches AS b ON
                        au.branch_id = b.id
                    LEFT JOIN region AS re ON
                        b.region_id = re.id
                        LEFT JOIN region AS r ON
                            r.id = c.region_id
                        LEFT JOIN payment_master AS pm ON
                            c.lead_id = pm.lead_id
                        LEFT JOIN class_mode AS cm ON
                            c.mode_of_class = cm.id
                        LEFT JOIN customer_status_history AS csh
                            ON csh.id = c.latest_status_history_id
                        LEFT JOIN technologies AS t ON
                        c.enrolled_course = t.id
                        WHERE
                            1 = 1 and c.status in ('Refund Request','Refund Ready to Pay','Refunded') `;

      // Handle user_ids parameter for both queries
      // Handle user_ids parameter for both queries
      if (user_ids && Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");

        const userFilter = `
    AND (
      l.assigned_to IN (${placeholders})
      OR l.ra_id IN (${placeholders})
      OR l.hr_id IN (${placeholders})
    )
  `;

        getQuery += userFilter;
        countQuery += userFilter;
        getCountQuery += userFilter;
        refundquery += userFilter;

        // IMPORTANT:
        // userFilter contains 3 IN (...) sections,
        // therefore user_ids must be supplied 3 times.
        const userFilterParams = [...user_ids, ...user_ids, ...user_ids];

        queryParams.push(...userFilterParams);
        countQueryParams.push(...userFilterParams);
        countParams.push(...userFilterParams);
        refundQueryParams.push(...userFilterParams);
      }

      if (region_id) {
        getQuery += `
        AND re.id = ?
      `;
        countQuery += `  AND re.id = ?
      `;
        refundquery += `  AND re.id = ?
      `;

        queryParams.push(region_id);
        countQueryParams.push(region_id);
        refundQueryParams.push(region_id);
      }

      if (branch_id) {
        getQuery += `
        AND b.id = ?
      `;
        countQuery += `  AND b.id = ?
      `;
        refundquery += `  AND b.id = ?
      `;

        queryParams.push(branch_id);
        countQueryParams.push(branch_id);
        refundQueryParams.push(branch_id);
      }

      // Add region filter
      let commonConditions = "";
      // Add date range filter
      if (start_date && end_date) {
        commonConditions += ` 
    AND COALESCE(c.date_of_joining, c.created_date) >= ?
    AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)
  `;
        getQuery += commonConditions;
        countQuery += commonConditions;
        getCountQuery += commonConditions;
        refundquery += commonConditions;

        queryParams.push(start_date, end_date);
        countQueryParams.push(start_date, end_date);
        countParams.push(start_date, end_date);
        refundQueryParams.push(start_date, end_date);
      }

      // Add status filter

      if (status) {
        // Special handling for Awaiting Finance status
        getQuery += ` AND (c.status = ?)`;
        countQuery += ` AND (c.status = ?)`;
        getCountQuery += ` AND (c.status = ?)`;
        queryParams.push(status);
        countQueryParams.push(status);
        countParams.push(status);
      }

      if (search_filter) {
        const filterQuery = `
    AND (
      c.student_id LIKE ?
      OR c.name LIKE ?
      OR c.phone LIKE ?
      OR c.email LIKE ?
      OR t.name LIKE ?
    )
  `;

        getQuery += filterQuery;
        countQuery += filterQuery;
        getCountQuery += filterQuery;
        refundquery += filterQuery;

        const searchValue = `%${search_filter}%`;

        queryParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );

        countQueryParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );

        countParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );
        refundQueryParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );
      }

      const pageNumber = parseInt(page, 10);
      const limitNumber = parseInt(limit, 10);
      const offset =
        pageNumber && limitNumber ? (pageNumber - 1) * limitNumber : 0;

      let result;

      getQuery += `
  ORDER BY COALESCE(c.date_of_joining, c.created_date) DESC, c.id DESC
`;

      if (page && limit) {
        getQuery += `
    LIMIT ? OFFSET ?
  `;

        queryParams.push(limitNumber, offset);
      }

      [result] = await pool.query(getQuery, queryParams);

      getCountQuery += ` GROUP BY au.branch_id, b.region_id`;

      const [[countResult], [getStatus], [refundResult], branchCatalog] =
        await Promise.all([
          pool.query(countQuery, countQueryParams),
          pool.query(getCountQuery, countParams),
          pool.query(refundquery, refundQueryParams),
          getBranchCatalog(),
        ]);

      // Get total count
      const total = countResult[0]?.total || 0;
      const overallRefundedAmount =
        countResult[0]?.overall_refunded_amount || 0;

      let res = result.map((item) => {
        const totalAmount = parseFloat(item.total_course_amount || 0);
        const paidAmount = parseFloat(item.paid_amount || 0);

        // Format customer result
        return {
          ...item,
          balance_amount: parseFloat((totalAmount - paidAmount).toFixed(2)),
          total_amount: totalAmount,
          paid_amount: paidAmount,
          // commercial_percentage: item.primary_fees
          //   ? parseFloat(
          //       ((item.commercial / item.primary_fees) * 100).toFixed(2),
          //     )
          //   : 0,
        };
      });
      const refund_counts = {
        refund_request_count: refundResult[0].total_refund_request_count ?? 0,
        refund_ready_to_pay_count:
          refundResult[0].total_refund_ready_to_pay_count ?? 0,
        refunded_count: refundResult[0].total_refunded_count ?? 0,
        overall_refund_count: refundResult[0].overall_refund_count ?? 0,
      };

      let chennaiRegion = 0;
      let bangaloreRegion = 0;
      let hubRegion = 0;
      const branchCountMap = new Map();
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;

      (getStatus || []).forEach((row) => {
        const rowBranchId =
          row.user_branch_id != null ? Number(row.user_branch_id) : null;
        const rowRegionId =
          row.user_region_id != null ? Number(row.user_region_id) : null;

        if (rowBranchId !== null) {
          branchCountMap.set(
            rowBranchId,
            (branchCountMap.get(rowBranchId) || 0) +
              Number(row.region_branch_count || 0),
          );
        }

        const matchesRegion =
          filterRegionId === null || rowRegionId === filterRegionId;
        const matchesBranch =
          filterBranchId === null || rowBranchId === filterBranchId;

        if (matchesRegion && matchesBranch) {
          chennaiRegion += Number(row.chennai_region || 0);
          bangaloreRegion += Number(row.bangalore_region || 0);
          hubRegion += Number(row.hub_region || 0);
        }
      });

      const regoinstatuscount = {
        chennai_region: chennaiRegion,
        bangalore_region: bangaloreRegion,
        hub_region: hubRegion,
      };

      const branch_counts = buildBranchCounts(
        branchCatalog,
        branchCountMap,
        region_id,
      );

      return {
        customers: res,
        region_counts: regoinstatuscount,
        branch_counts,
        refund_counts: refund_counts,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
          overall_refunded_amount: overallRefundedAmount,
        },
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  accountsOverallCounts: async (start_date, end_date, user_ids) => {
    try {
      // =========================================================
      // 1. PENDING FEES TOTAL
      // Same logic as pendingFeesListV1
      // =========================================================

      const pendingParams = [];
      const pendingConditions = [];

      // user_ids filter
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");

          pendingConditions.push(`lm.assigned_to IN (${placeholders})`);

          pendingParams.push(...user_ids);
        } else {
          pendingConditions.push(`lm.assigned_to = ?`);

          pendingParams.push(user_ids);
        }
      }

      // Same mandatory condition
      pendingConditions.push(`c.status <> 'Demo Completed'`);

      // Same Pending Fees condition
      pendingConditions.push(`(pm.total_amount - ps.total_paid) > 0`);

      // Same date logic as pendingFeesListV1
      if (start_date && end_date) {
        pendingConditions.push(`
        pt_latest.next_due_date >= ?
        AND pt_latest.next_due_date < DATE_ADD(?, INTERVAL 1 DAY)
      `);

        pendingParams.push(start_date, end_date);
      }

      // Same payment summary logic
      const pendingSummarySubquery = `
      SELECT
        pt.payment_master_id,
        SUM(pt.amount) AS total_paid,
        MAX(pt.id) AS latest_trans_id
      FROM payment_trans pt
      WHERE pt.payment_status IN ('Verified', 'Verify Pending')
      GROUP BY pt.payment_master_id
    `;

      // Same latest transaction logic
      const pendingLatestSubquery = `
      SELECT
        payment_master_id,
        MAX(id) AS latest_trans_id
      FROM payment_trans
      WHERE payment_status <> 'Rejected'
      GROUP BY payment_master_id
    `;

      // Same next due logic
      const pendingNextDueSubquery = `
      SELECT
        pt2.id,
        pt2.next_due_date
      FROM payment_trans pt2
    `;

      const pendingQuery = `
      SELECT COUNT(DISTINCT c.id) AS total

      FROM customers AS c

      INNER JOIN payment_master AS pm
        ON pm.lead_id = c.lead_id

      INNER JOIN lead_master AS lm
        ON c.lead_id = lm.id

      LEFT JOIN technologies AS t
        ON c.enrolled_course = t.id

      LEFT JOIN (${pendingSummarySubquery}) AS ps
        ON ps.payment_master_id = pm.id

      LEFT JOIN (${pendingLatestSubquery}) AS latest
        ON latest.payment_master_id = pm.id

      LEFT JOIN (${pendingNextDueSubquery}) AS pt_latest
        ON pt_latest.id = latest.latest_trans_id

      LEFT JOIN trainer_mapping AS tm
        ON tm.customer_id = c.id
        AND tm.is_rejected = 0

      LEFT JOIN trainer AS tr
        ON tr.id = tm.trainer_id

      WHERE ${pendingConditions.join(" AND ")}
    `;

      // =========================================================
      // 2. FEE HISTORY TOTAL
      // Same logic as feeHistory
      // date_type = joining_date
      // =========================================================

      const historyParams = [];
      const historyConditions = [];

      // user_ids filter
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");

          historyConditions.push(`lm.assigned_to IN (${placeholders})`);

          historyParams.push(...user_ids);
        } else {
          historyConditions.push(`lm.assigned_to = ?`);

          historyParams.push(user_ids);
        }
      }

      // Default feeHistory date_type = joining_date
      if (start_date && end_date) {
        historyConditions.push(`
        COALESCE(c.date_of_joining, c.created_date) >= ?
        AND COALESCE(c.date_of_joining, c.created_date)
            < DATE_ADD(?, INTERVAL 1 DAY)
      `);

        historyParams.push(start_date, end_date);
      }

      // Same payment history logic as feeHistory
      const historyPaymentSubquery = `
      SELECT
        payment_master_id,
        SUM(amount) AS paid_amount,
        MIN(invoice_date) AS first_payment_date,
        MAX(invoice_date) AS last_payment_date,

        (
          SELECT pt2.verified_date
          FROM payment_trans pt2
          WHERE pt2.payment_master_id = pt.payment_master_id
            AND pt2.payment_status <> 'Rejected'
          ORDER BY pt2.id DESC
          LIMIT 1
        ) AS last_payment_verified_date,

        COUNT(id) AS installment_count

      FROM payment_trans pt

      WHERE payment_status <> 'Rejected'

      GROUP BY payment_master_id
    `;

      const historyQuery = `
      SELECT COUNT(*) AS total

      FROM lead_master AS lm

      LEFT JOIN customers AS c
        ON c.lead_id = lm.id

      LEFT JOIN class_mode AS cm
        ON cm.id = c.mode_of_class

      LEFT JOIN branches AS ps
        ON ps.id = c.place_of_service

      LEFT JOIN technologies AS t
        ON t.id = c.enrolled_course

      LEFT JOIN payment_master AS pm
        ON pm.lead_id = c.lead_id

      LEFT JOIN (${historyPaymentSubquery}) AS payment_history
        ON payment_history.payment_master_id = pm.id

      LEFT JOIN users AS su
        ON su.user_id = lm.assigned_to

      WHERE ${historyConditions.join(" AND ")}
    `;

      // =========================================================
      // 3. REFUND TOTAL
      // Same refundList logic
      //
      // Request parameters ONLY:
      // start_date
      // end_date
      // user_ids
      // =========================================================

      const refundParams = [];
      const refundConditions = [];

      // Same mandatory refund statuses
      refundConditions.push(`
      c.status IN (
        'Refund Request',
        'Refund Ready to Pay',
        'Refunded'
      )
    `);

      // Same user_ids logic as refundList
      //
      // refundList checks:
      // assigned_to
      // OR ra_id
      // OR hr_id
      //
      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");

          refundConditions.push(`
          (
            l.assigned_to IN (${placeholders})
            OR l.ra_id IN (${placeholders})
            OR l.hr_id IN (${placeholders})
          )
        `);

          // Three IN (...) sections
          refundParams.push(...user_ids, ...user_ids, ...user_ids);
        } else {
          refundConditions.push(`
          (
            l.assigned_to = ?
            OR l.ra_id = ?
            OR l.hr_id = ?
          )
        `);

          refundParams.push(user_ids, user_ids, user_ids);
        }
      }

      // Same date logic as refundList
      if (start_date && end_date) {
        refundConditions.push(`
        COALESCE(c.date_of_joining, c.created_date) >= ?
        AND COALESCE(c.date_of_joining, c.created_date)
            < DATE_ADD(?, INTERVAL 1 DAY)
      `);

        refundParams.push(start_date, end_date);
      }

      const refundQuery = `
      SELECT COUNT(DISTINCT c.id) AS total

      FROM customers AS c

      LEFT JOIN customer_status_history AS csh
        ON csh.id = c.latest_status_history_id

      LEFT JOIN technologies AS t
        ON c.enrolled_course = t.id

      LEFT JOIN region AS r
        ON r.id = c.region_id

      LEFT JOIN lead_master AS l
        ON l.id = c.lead_id

      LEFT JOIN payment_master AS pm
        ON pm.lead_id = c.lead_id

      LEFT JOIN technologies AS tg
        ON l.primary_course_id = tg.id

      LEFT JOIN users AS au
        ON au.user_id = l.assigned_to

      LEFT JOIN branches AS b
        ON au.branch_id = b.id

      LEFT JOIN region AS re
        ON b.region_id = re.id

      LEFT JOIN class_mode AS cm
        ON c.mode_of_class = cm.id

      WHERE ${refundConditions.join(" AND ")}
    `;

      const approveParams = [];
      const approveConditions = [];

      if (user_ids) {
        if (Array.isArray(user_ids) && user_ids.length > 0) {
          const placeholders = user_ids.map(() => "?").join(", ");

          approveConditions.push(`
          (
            l.assigned_to IN (${placeholders})
            OR l.ra_id IN (${placeholders})
           
          )
        `);

          // Three IN (...) sections
          approveParams.push(...user_ids, ...user_ids);
        } else {
          approveConditions.push(`
          (
            l.assigned_to = ?
            OR l.ra_id = ?
            
          )
        `);

          approveParams.push(user_ids, user_ids);
        }
      }

      if (start_date && end_date) {
        approveConditions.push(`
          CAST(s.server_raise_date AS DATE) BETWEEN ? AND ?
      `);

        approveParams.push(start_date, end_date);
      }

      const statusQuery = ` SELECT 
              IFNULL(SUM(CASE WHEN s.status in ( 'Approved', 'Awaiting Approval') THEN 1 ELSE 0 END), 0) AS server_approved_counts
                FROM server_master AS s INNER JOIN customers AS c ON c.id = s.customer_id
                INNER JOIN technologies AS t ON t.id = c.enrolled_course INNER JOIN lead_master AS l ON l.id = c.lead_id INNER JOIN users AS u ON u.user_id = l.assigned_to
                         LEFT JOIN branches AS b ON
                      u.branch_id = b.id
                    LEFT JOIN region AS r ON
                        b.region_id = r.id
                         WHERE ${approveConditions.join(" AND ")} `;

      // =========================================================
      // 4. EXECUTE ALL THREE QUERIES
      // =========================================================

      const [
        [pendingResult],
        [historyResult],
        [refundResult],
        [approveResult],
      ] = await Promise.all([
        pool.query(pendingQuery, pendingParams),

        pool.query(historyQuery, historyParams),

        pool.query(refundQuery, refundParams),
        pool.query(statusQuery, approveParams),
      ]);

      // =========================================================
      // 5. RETURN ONLY THREE TOTALS
      // =========================================================

      return {
        pending_fees_total: parseInt(pendingResult[0]?.total || 0, 10),

        fee_history_total: parseInt(historyResult[0]?.total || 0, 10),

        refund_total: parseInt(refundResult[0]?.total || 0, 10),
        server_approved_counts: parseInt(
          approveResult[0]?.server_approved_counts || 0,
          10,
        ),
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  addRefundCustomers: async (
    customer_id,
    payment_mode,
    transaction_id,
    paid_date,
    refund_amount,
    paid_by,
    created_date,
  ) => {
    try {
      let affectedRows = 0;

      const [getCustomer] = await pool.query(
        `SELECT * FROM refund_customers WHERE customer_id = ?`,
        [customer_id],
      );

      if (getCustomer.length > 0) {
        throw new Error("Customer already exists in refund list");
      }
      const [inserrefunds] = await pool.query(
        `INSERT INTO refund_customers (customer_id, payment_mode, transaction_id, paid_date, refund_amount,  paid_by, created_date) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          customer_id,
          payment_mode,
          transaction_id,
          paid_date,
          refund_amount,
          paid_by,
          created_date,
        ],
      );

      affectedRows += inserrefunds.affectedRows;
      return affectedRows > 0 ? true : false;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getRefundCustomer: async (customer_id) => {
    try {
      const [result] = await pool.query(
        `SELECT 
    rc.customer_id,
    rc.payment_mode,
    rc.transaction_id,
    rc.paid_date,
    rc.refund_amount,
    rc.paid_by AS paid_by_user_id,
    u.user_name AS paid_by_name,
    u.view_user_id AS paid_by_view_user_id,
    rc.created_date
   FROM refund_customers rc
   LEFT JOIN users u 
     ON u.user_id = rc.paid_by
   WHERE rc.customer_id = ?
   LIMIT 1`,
        [customer_id],
      );

      return result[0] || null;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  revertCustomerPaymentTrans: async (
    payment_trans_id,
    customer_id,
    created_date,
    updated_by,
  ) => {
    try {
      await pool.query(
        `UPDATE payment_trans SET payment_status = 'Verify Pending', verified_date=null WHERE id = ?`,
        [payment_trans_id],
      );

      const data = await pool.query(
        `INSERT INTO customer_track (customer_id, status, status_date, updated_by) VALUES(?, ?, ?, ?)`,
        [
          customer_id,
          "Payment Verification Reverted",
          created_date,
          updated_by,
        ],
      );
      console.log(payment_trans_id);
      console.log(data);
      return data;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getBanks: async (region_id, payment_mode) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT id, bank_name, region_id, is_convenience, payment_mode FROM banks WHERE is_active = 1`;
      if (region_id) {
        getQuery += ` AND region_id = ?`;
        queryParams.push(region_id);
      }

      if (payment_mode) {
        getQuery += ` AND payment_mode = ?`;
        queryParams.push(payment_mode);
      }
      getQuery += ` ORDER BY bank_name`;

      const [rows] = await pool.query(getQuery, queryParams);
      return rows;
    } catch (error) {
      throw new Error(error.message);
    }
  },
};

function generateInvoiceNumber(date = new Date(), timeZone) {
  const opts = timeZone ? { timeZone } : {};

  // Day (DD)
  const day = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    ...opts,
  }).format(date);

  // Month (MON - 3 letters uppercase)
  const month = new Intl.DateTimeFormat("en-US", { month: "short", ...opts })
    .format(date)
    .toUpperCase();

  // Year (YY - last 2 digits)
  const yearFull = new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    ...opts,
  }).format(date);
  const year = yearFull.slice(-2);

  // Hours, Minutes, Seconds (24-hour format)
  const hours = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    hour12: false,
    ...opts,
  })
    .format(date)
    .padStart(2, "0");
  const minutes = new Intl.DateTimeFormat("en-GB", {
    minute: "2-digit",
    ...opts,
  }).format(date);
  const seconds = new Intl.DateTimeFormat("en-GB", {
    second: "2-digit",
    ...opts,
  }).format(date);

  return `${day}${month}${year}${hours}${minutes}${seconds}`;
}

module.exports = PaymentModel;
