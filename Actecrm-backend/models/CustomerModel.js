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

const CustomerModel = {
  updateCustomer: async (
    name,
    email,
    phonecode,
    phone,
    whatsapp_phone_code,
    whatsapp,
    date_of_birth,
    gender,
    enrolled_course,
    region_id,
    branch_id,
    batch_track_id,
    batch_timing_id,
    current_location,
    signature_image,
    profile_image,
    placement_support,
    id,
    country,
    state,
    area,
    is_server_required,
    is_customer_updated,
    place_of_supply,
    address,
    state_code,
    gst_number,
    lead_id,
    ra_id,
    hr_id,
    mode_of_class,
    place_of_service,
    pincode,
    lms_access,
  ) => {
    try {
      let affectedRows = 0;
      const [isCusExists] = await pool.query(
        `SELECT id FROM customers WHERE id = ?`,
        [id],
      );
      if (isCusExists.length <= 0) throw new Error("Invalid customer");

      const [isCus] = await pool.query(
        `SELECT id FROM customers WHERE (email = ? OR phone = ?) AND enrolled_course = ? AND id != ?`,
        [email, phone, enrolled_course, id],
      );
      if (isCus.length > 0) throw new Error("Customer already exists");

      const queryParams = [];
      const queryLeadParm = [];
      let updateQuery = `UPDATE
                                customers
                            SET
                                name = ?,
                                email = ?,
                                phonecode = ?,
                                phone = ?,
                                whatsapp_phone_code = ?,
                                whatsapp = ?,
                                date_of_birth = ?,
                                gender = ?,
                                enrolled_course = ?,
                                branch_id = ?,
                                batch_track_id = ?,
                                batch_timing_id = ?,
                                current_location = ?,
                                signature_image = ?,
                                profile_image = ?,
                                placement_support = ?,
                                region_id = ?,
                                country = ?,
                                state = ?,
                                current_location = ?,
                                is_server_required = ?,
                                place_of_supply = ?,
                                address = ?,
                                state_code = ?,
                                gst_number = ?,
                                mode_of_class = ?,
                                place_of_service = ?,
                                pincode = ?,
                                lms_access = ?`;
      queryParams.push(
        name,
        email,
        phonecode,
        phone,
        whatsapp_phone_code,
        whatsapp,
        date_of_birth,
        gender,
        enrolled_course,
        branch_id,
        batch_track_id,
        batch_timing_id,
        current_location,
        signature_image,
        profile_image,
        placement_support,
        region_id,
        country,
        state,
        area,
        is_server_required,
        place_of_supply,
        address,
        state_code,
        gst_number,
        mode_of_class,
        place_of_service,
        pincode,
        lms_access,
      );

      let updateLeadQuery = `UPDATE
                                lead_master
                            SET
                                name = ?,
                                email = ?,
                                phone_code = ?,
                                phone  = ?,
                                whatsapp_phone_code = ?,
                                whatsapp = ?,
                                country = ?,
                                state = ?,
                                district  = ?,
                                primary_course_id = ? 
                                WHERE id = ? `;

      queryLeadParm.push(
        name,
        email,
        phonecode,
        phone,
        whatsapp_phone_code,
        whatsapp,
        country,
        state,
        area,
        enrolled_course,
        lead_id,
      );

      if (is_customer_updated) {
        updateQuery += ` , is_customer_updated = ?`;
        queryParams.push(is_customer_updated);
      }

      updateQuery += ` WHERE id = ?`;
      queryParams.push(id);

      const [result] = await pool.query(updateQuery, queryParams);
      const [resultLead] = await pool.query(updateLeadQuery, queryLeadParm);
      affectedRows += result.affectedRows;

      const raId = ra_id != null ? ra_id : null;

      await pool.query(`UPDATE lead_master SET ra_id = ? WHERE id = ?`, [
        raId,
        lead_id,
      ]);

      const hrId = hr_id != null ? hr_id : null;

      await pool.query(`UPDATE lead_master SET hr_id = ? WHERE id = ?`, [
        hrId,
        lead_id,
      ]);

      if (is_server_required === true || is_server_required === 1) {
        const [isServerExists] = await pool.query(
          `SELECT id FROM server_master WHERE customer_id = ?`,
          [id],
        );
        if (isServerExists.length <= 0) {
          const [insertServer] = await pool.query(
            `INSERT INTO server_master (customer_id, status, created_date) VALUES(?, ?, CURRENT_TIMESTAMP)`,
            [id, "Requested"],
          );
          affectedRows += insertServer.affectedRows;
        }
      }
      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getCustomers: async (
    from_date,
    to_date,
    status,
    name,
    email,
    mobile,
    course,
    user_ids,
    page,
    limit,
    region,
  ) => {
    try {
      const queryParams = [];
      const countParams = [];
      const countQueryParams = [];
      const paymentParams = [];
      const rejectedPaymentParams = [];
      const financeParams = [];

      // Get customers query
      let getQuery = `SELECT
                            c.id,
                            ROW_NUMBER() OVER (ORDER BY c.created_date DESC) AS row_num,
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
                            c.is_certificate_generated,
                            c.is_server_required,
                            CASE WHEN c.enrolled_course IS NOT NULL THEN c.enrolled_course ELSE l.primary_course_id END AS enrolled_course,
                            CASE WHEN c.enrolled_course IS NOT NULL THEN t.name ELSE tg.name END AS course_name,
                            l.primary_fees,
                            c.branch_id,
                            b.name AS branch_name,
                            c.batch_track_id,
                            bt.name AS batch_tracking,
                            c.batch_timing_id,
                            bs.name AS batch_timing,
                            CASE WHEN c.country IS NOT NULL THEN c.country ELSE l.country END AS country,
                            CASE WHEN c.state IS NOT NULL THEN c.state ELSE l.state END AS state,
                            CASE WHEN c.current_location IS NOT NULL THEN c.current_location ELSE l.district END AS current_location,
                            c.signature_image,
                            c.profile_image,
                            c.placement_support,
                            c.status,
                            c.is_form_sent,
                            c.is_customer_updated,
                            c.class_start_date,
                            c.created_date,
                            l.user_id AS lead_by_id,
                            u.user_name AS lead_by,
                            l.assigned_to AS lead_assigned_to_id,
                            au.user_name AS lead_assigned_to_name,
                            tr.name AS trainer_name,
                            tr.trainer_id AS trainer_code,
                            tr.mobile_phone_code AS trainer_mobile_code,
                            tr.mobile AS trainer_mobile,
                            tr.email AS trainer_email,
                            tr.overall_exp_year,
                            tus.user_id AS trainer_hr_id,
                            tus.user_name AS trainer_hr_name,
                            map.id AS training_map_id,
                            map.trainer_id,
                            map.commercial,
                            map.mode_of_class,
                            map.trainer_type,
                            map.proof_communication,
                            map.comments,
                            map.is_verified AS is_trainer_verified,
                            map.verified_date AS trainer_verified_date,
                            map.is_rejected AS is_trainer_rejected,
                            map.rejected_date AS trainer_rejected_date,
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
                            c.payment_date AS last_payment_date,
                            CASE WHEN r.name = 'Hub' THEN 'Online' ELSE 'Offline' END AS invoice_type,
                            IFNULL(c.place_of_supply, '') AS place_of_supply,
                            IFNULL(c.address, '') AS address,
                            IFNULL(c.state_code, '') AS state_code,
                            IFNULL(c.gst_number, '') AS gst_number,
                            r.name AS region_name,
                            r.id AS region_id,
                            cer.customer_name AS cer_customer_name,
                            cer.course_name AS cer_course_name,
                            cer.course_duration AS cer_course_duration,
                            cer.course_completion_month AS cer_course_completion_month,
                            cer.certificate_number,
                            cer.location AS cer_location,
                            payment_next.next_due_date,
							              payment_info.is_second_due AS is_second_due,
                            payment_rejected.is_last_pay_rejected
                        FROM
                            customers AS c
                        LEFT JOIN (
                          SELECT x.customer_id, x.status, x.updated_at AS status_updated_at
                          FROM customer_status_history AS x
                          INNER JOIN (
                            SELECT customer_id, MAX(id) AS max_id
                            FROM customer_status_history
                            GROUP BY customer_id
                          ) AS y ON y.max_id = x.id
                        ) AS csh ON csh.customer_id = c.id AND csh.status = c.status
                        LEFT JOIN technologies AS t ON
                            c.enrolled_course = t.id
                        LEFT JOIN region AS r ON
                            r.id = c.region_id
                        LEFT JOIN branches AS b ON
                            b.id = c.branch_id
                        LEFT JOIN batch_track AS bt ON
                            bt.id = c.batch_track_id
                        LEFT JOIN batches AS bs ON
                            bs.id = c.batch_timing_id
                        LEFT JOIN lead_master AS l ON
                        	l.id = c.lead_id
                        LEFT JOIN technologies AS tg ON
                        	l.primary_course_id = tg.id
                        LEFT JOIN users AS u ON
                        	u.user_id = l.user_id
                        LEFT JOIN users AS au ON
                          au.user_id = l.assigned_to
                        LEFT JOIN (
                          SELECT *
                          FROM (
                            SELECT
                              tm.*,
                              ROW_NUMBER() OVER (PARTITION BY tm.customer_id ORDER BY tm.id DESC) AS rn
                            FROM trainer_mapping tm
                          ) x
                          WHERE rn = 1
                        ) AS map ON map.customer_id = c.id
                       	LEFT JOIN trainer AS tr ON
                        	tr.id = map.trainer_id
                        LEFT JOIN users AS tus ON
                          tr.created_by = tus.user_id
                        LEFT JOIN class_schedule AS cs ON
                          c.class_schedule_id = cs.id
                        LEFT JOIN certificates AS cer ON
                          cer.customer_id = c.id
                        LEFT JOIN (
                          SELECT lead_id, next_due_date
                          FROM (
                            SELECT pm.lead_id,
                                   p2.next_due_date,
                                   ROW_NUMBER() OVER (PARTITION BY pm.lead_id ORDER BY p2.id DESC) AS rn
                            FROM payment_trans p2
                            JOIN payment_master pm ON p2.payment_master_id = pm.id
                            WHERE p2.payment_status IN ('Verified', 'Verify Pending')
                          ) q
                          WHERE rn = 1
                        ) AS payment_next ON payment_next.lead_id = c.lead_id
                        LEFT JOIN (
                          SELECT lead_id, is_second_due
                          FROM (
                            SELECT pm.lead_id,
                                   p2.is_second_due,
                                   ROW_NUMBER() OVER (PARTITION BY pm.lead_id ORDER BY p2.id DESC) AS rn
                            FROM payment_trans p2
                            JOIN payment_master pm ON p2.payment_master_id = pm.id
                          ) q
                          WHERE rn = 1
                        ) AS payment_info ON payment_info.lead_id = c.lead_id
                        LEFT JOIN (
                          SELECT lead_id, is_last_pay_rejected
                          FROM (
                            SELECT pm.lead_id,
                                   p2.is_last_pay_rejected,
                                   ROW_NUMBER() OVER (PARTITION BY pm.lead_id ORDER BY p2.id DESC) AS rn
                            FROM payment_trans p2
                            JOIN payment_master pm ON p2.payment_master_id = pm.id
                          ) q
                          WHERE rn = 1
                        ) AS payment_rejected ON payment_rejected.lead_id = c.lead_id
                        WHERE 1 = 1`;

      // Get pagination count query
      let countQuery = `SELECT COUNT(DISTINCT c.id) as total
                        FROM customers AS c
                        LEFT JOIN (
                          SELECT x.customer_id, x.status, x.updated_at AS status_updated_at
                          FROM customer_status_history AS x
                          INNER JOIN (
                            SELECT customer_id, MAX(id) AS max_id
                            FROM customer_status_history
                            GROUP BY customer_id
                          ) AS y ON y.max_id = x.id
                        ) AS csh ON csh.customer_id = c.id AND csh.status = c.status
                        LEFT JOIN lead_master AS l ON l.id = c.lead_id
                        LEFT JOIN technologies AS tg ON l.primary_course_id = tg.id
                        LEFT JOIN region AS r ON r.id = c.region_id
                        LEFT JOIN (
                          SELECT lead_id, next_due_date
                          FROM (
                            SELECT pm.lead_id,
                                   p2.next_due_date,
                                   ROW_NUMBER() OVER (PARTITION BY pm.lead_id ORDER BY p2.id DESC) AS rn
                            FROM payment_trans p2
                            JOIN payment_master pm ON p2.payment_master_id = pm.id
                            WHERE p2.payment_status IN ('Verified', 'Verify Pending')
                          ) q
                          WHERE rn = 1
                        ) AS payment_next ON payment_next.lead_id = c.lead_id
                        LEFT JOIN (
                          SELECT lead_id, is_second_due
                          FROM (
                            SELECT pm.lead_id,
                                   p2.is_second_due,
                                   ROW_NUMBER() OVER (PARTITION BY pm.lead_id ORDER BY p2.id DESC) AS rn
                            FROM payment_trans p2
                            JOIN payment_master pm ON p2.payment_master_id = pm.id
                          ) q
                          WHERE rn = 1
                        ) AS payment_info ON payment_info.lead_id = c.lead_id
                        LEFT JOIN (
                          SELECT lead_id, is_last_pay_rejected
                          FROM (
                            SELECT pm.lead_id,
                                   p2.is_last_pay_rejected,
                                   ROW_NUMBER() OVER (PARTITION BY pm.lead_id ORDER BY p2.id DESC) AS rn
                            FROM payment_trans p2
                            JOIN payment_master pm ON p2.payment_master_id = pm.id
                          ) q
                          WHERE rn = 1
                        ) AS payment_rejected ON payment_rejected.lead_id = c.lead_id
                        WHERE 1 = 1`;

      // All your existing count queries remain unchanged
      let getCountQuery = `SELECT
                          COUNT(c.id) AS total_count,
                          COUNT(CASE WHEN c.status IN('Form Pending') THEN 1 END) AS form_pending,
                          COUNT(CASE WHEN c.status = 'Awaiting Verify' THEN 1 END) AS awaiting_verify,
                          COUNT(CASE WHEN c.status = 'Awaiting Trainer' THEN 1 END) AS awaiting_trainer,
                          COUNT(CASE WHEN c.status = 'Trainer Rejected' THEN 1 END) AS trainer_rejected,
                          COUNT(CASE WHEN c.status = 'Awaiting Trainer Verify' THEN 1 END) AS awaiting_trainer_verify,
                          COUNT(CASE WHEN c.status = 'Awaiting Class' THEN 1 END) AS awaiting_class,
                          COUNT(CASE WHEN c.status = 'Class Going' THEN 1 END) AS class_going,
                          COUNT(CASE WHEN c.status = 'Class Scheduled' THEN 1 END) AS class_scheduled,
                          COUNT(CASE WHEN c.status = 'Passedout process' THEN 1 END) AS passedout_process,
                          COUNT(CASE WHEN c.status = 'Completed' THEN 1 END) AS completed,
                          COUNT(CASE WHEN c.status = 'Escalated' THEN 1 END) AS escalated,
                          COUNT(CASE WHEN c.status = 'Demo Completed' THEN 1 END) AS demo_completed,
                          COUNT(CASE WHEN c.status = 'Videos Given' THEN 1 END) AS videos_given,
                          COUNT(CASE WHEN c.status IN(
                                'Hold',
                                'Partially Closed',
                                'Discontinued',
                                'Refund'
                            ) THEN 1 END) AS Others
                        FROM customers AS c
                        INNER JOIN lead_master AS l ON
                            c.lead_id = l.id
                        INNER JOIN region AS r ON
                            r.id = c.region_id
                        LEFT JOIN payment_master AS pm ON
                            c.lead_id = pm.lead_id
                        LEFT JOIN (
                          SELECT x.customer_id, x.status, x.updated_at AS status_updated_at
                          FROM customer_status_history AS x
                          INNER JOIN (
                            SELECT customer_id, MAX(id) AS max_id
                            FROM customer_status_history
                            GROUP BY customer_id
                          ) AS y ON y.max_id = x.id
                        ) AS csh ON csh.customer_id = c.id AND csh.status = c.status
                        WHERE
                            1 = 1`;

      let financeQuery = `SELECT COUNT(CASE WHEN c.status IN ('Awaiting Finance') AND COALESCE(pf.has_verify_pending, 0) = 1 THEN 1 END) AS awaiting_finance FROM customers AS c INNER JOIN lead_master AS l ON c.lead_id = l.id INNER JOIN region AS r ON r.id = c.region_id LEFT JOIN payment_master AS pm ON c.lead_id = pm.lead_id LEFT JOIN (SELECT pm.lead_id, MAX(pt.payment_status = 'Verify Pending') AS has_verify_pending FROM payment_master pm JOIN payment_trans pt ON pm.id = pt.payment_master_id GROUP BY pm.lead_id) AS pf ON pf.lead_id = c.lead_id WHERE 1 = 1`;

      // Get second due payments count query
      let paymentQuery = `SELECT COUNT(pt.id) AS awaiting_finance FROM customers AS c INNER JOIN lead_master AS l ON c.lead_id = l.id INNER JOIN payment_master AS pm ON pm.lead_id = c.lead_id INNER JOIN payment_trans AS pt ON pt.payment_master_id = pm.id WHERE pt.is_second_due = 1 AND pt.payment_status = 'Verify Pending'`;

      let rejectedPaymentQuery = `SELECT SUM(CASE WHEN pt.payment_status = 'Rejected' THEN 1 ELSE 0 END) AS payment_rejected FROM customers AS c INNER JOIN lead_master AS l ON c.lead_id = l.id INNER JOIN payment_master AS pm ON pm.lead_id = c.lead_id INNER JOIN payment_trans AS pt ON pt.payment_master_id = pm.id WHERE 1 = 1`;

      // Handle user_ids parameter for both queries
      if (user_ids && Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");
        getQuery += ` AND l.assigned_to IN (${placeholders})`;
        countQuery += ` AND l.assigned_to IN (${placeholders})`;
        getCountQuery += ` AND l.assigned_to IN (${placeholders})`;
        paymentQuery += ` AND l.assigned_to IN (${placeholders})`;
        rejectedPaymentQuery += ` AND l.assigned_to IN (${placeholders})`;
        financeQuery += ` AND l.assigned_to IN (${placeholders})`;
        queryParams.push(...user_ids);
        countQueryParams.push(...user_ids);
        countParams.push(...user_ids);
        paymentParams.push(...user_ids);
        rejectedPaymentParams.push(...user_ids);
        financeParams.push(...user_ids);
      }

      // Add region filter
      if (region) {
        if (region === "Classroom") {
          getQuery += ` AND r.name IN ('Chennai', 'Bangalore')`;
          countQuery += ` AND r.name IN ('Chennai', 'Bangalore')`;
          getCountQuery += ` AND r.name IN ('Chennai', 'Bangalore')`;
          financeQuery += ` AND r.name IN ('Chennai', 'Bangalore')`;
        } else if (region === "Online") {
          getQuery += ` AND r.name IN ('Hub')`;
          countQuery += ` AND r.name IN ('Hub')`;
          getCountQuery += ` AND r.name IN ('Hub')`;
          financeQuery += ` AND r.name IN ('Hub')`;
        }
      }

      // Add date range filter
      if (from_date && to_date) {
        getQuery += ` AND CAST(${status === "Awaiting Finance" || status === "Payment Rejected" ? "c.payment_date" : "csh.status_updated_at"} AS DATE) BETWEEN ? AND ?`;
        countQuery += ` AND CAST(csh.status_updated_at AS DATE) BETWEEN ? AND ?`;
        getCountQuery += ` AND CAST(csh.status_updated_at AS DATE) BETWEEN ? AND ?`;
        financeQuery += ` AND CAST(c.payment_date AS DATE) BETWEEN ? AND ?`;
        paymentQuery += ` AND CAST(c.payment_date AS DATE) BETWEEN ? AND ?`;
        rejectedPaymentQuery += ` AND CAST(c.payment_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(from_date, to_date);
        countQueryParams.push(from_date, to_date);
        countParams.push(from_date, to_date);
        paymentParams.push(from_date, to_date);
        rejectedPaymentParams.push(from_date, to_date);
        financeParams.push(from_date, to_date);
      }

      // Add status filter
      if (status && status.length > 0) {
        if (status === "Awaiting Finance") {
          // Special handling for Awaiting Finance status
          getQuery += ` AND (c.status = ? OR payment_info.is_second_due = 1) AND payment_rejected.is_last_pay_rejected = 0`;
          countQuery += ` AND (c.status = ? OR payment_info.is_second_due = 1) AND payment_rejected.is_last_pay_rejected = 0`;
          queryParams.push(status);
          countQueryParams.push(status);
        } else if (Array.isArray(status)) {
          const placeholders = status.map(() => "?").join(", ");
          getQuery += ` AND c.status IN (${placeholders})`;
          countQuery += ` AND c.status IN (${placeholders})`;
          queryParams.push(...status);
          countQueryParams.push(...status);
        } else if (status !== "Others" && status !== "Payment Rejected") {
          getQuery += ` AND c.status = ?`;
          countQuery += ` AND c.status = ?`;
          queryParams.push(status);
          countQueryParams.push(status);
        }
      }

      if (status === "Payment Rejected") {
        getQuery += ` AND payment_rejected.is_last_pay_rejected = 1`;
        countQuery += ` AND payment_rejected.is_last_pay_rejected = 1`;
      }

      // Add status filter for others
      if (status === "Others") {
        getQuery += ` AND c.status IN ('Partially Closed', 'Discontinued', 'Hold', 'Refund')`;
        countQuery += ` AND c.status IN ('Partially Closed', 'Discontinued', 'Hold', 'Refund')`;
      }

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
        getQuery += ` AND (c.phone LIKE '%${mobile}%' OR c.whatsapp LIKE '%${mobile}%')`;
        countQuery += ` AND (c.phone LIKE '%${mobile}%' OR c.whatsapp LIKE '%${mobile}%')`;
      }

      // Add course filter
      if (course) {
        getQuery += ` AND tg.name LIKE '%${course}%'`;
        countQuery += ` AND tg.name LIKE '%${course}%'`;
      }

      // Get total count
      const [countResult] = await pool.query(countQuery, countQueryParams);
      const total = countResult[0]?.total || 0;

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      // Add pagination to main query
      getQuery += ` ORDER BY c.created_date DESC LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      // Fetch customers
      const [result] = await pool.query(getQuery, queryParams);

      const leadIds = [...new Set(result.map((x) => x.lead_id))];
      const trainerIds = [
        ...new Set(result.map((x) => x.trainer_id).filter(Boolean)),
      ];

      let paidMap = new Map();
      if (leadIds.length > 0) {
        const [paidResult] = await pool.query(
          `SELECT 
          pm.lead_id,
          COALESCE(pm.total_amount,0) total_amount,
          COALESCE(SUM(pt.amount),0) paid_amount
       FROM payment_master pm
       LEFT JOIN payment_trans pt
         ON pm.id = pt.payment_master_id
         AND pt.payment_status IN ('Verified','Verify Pending')
       WHERE pm.lead_id IN (?)
       GROUP BY pm.lead_id, pm.total_amount`,
          [leadIds],
        );

        paidResult.forEach((r) => paidMap.set(r.lead_id, r));
      }

      let studentMap = new Map();
      if (trainerIds.length > 0) {
        const [studentResult] = await pool.query(
          `SELECT 
            tm.trainer_id,
            SUM(CASE WHEN IFNULL(c.class_percentage, 0) < 100 AND c.status = 'Class Going' THEN 1 ELSE 0 END) AS on_going_student,
            SUM(CASE WHEN c.class_percentage = 100 THEN 1 ELSE 0 END) AS completed_student_count
         FROM trainer_mapping tm
         INNER JOIN customers c ON tm.customer_id = c.id
         WHERE tm.trainer_id IN (?)
         AND tm.is_rejected = 0
         GROUP BY tm.trainer_id`,
          [trainerIds],
        );

        studentResult.forEach((r) => studentMap.set(r.trainer_id, r));
      }

      let paymentMap = new Map();
      if (leadIds.length > 0) {
        const [paymentStatusResult] = await pool.query(
          `SELECT 
              pm.lead_id,
              pt.is_second_due,
              pt.is_last_pay_rejected
          FROM payment_master pm
          JOIN payment_trans pt ON pm.id = pt.payment_master_id
          WHERE pm.lead_id IN (?)
          AND pt.id IN (
              SELECT MAX(id)
              FROM payment_trans
              GROUP BY payment_master_id
          )`,
          [leadIds],
        );
        paymentStatusResult.forEach((r) => paymentMap.set(r.lead_id, r));
      }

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

      let res = result.map((item) => {
        const paid = paidMap.get(item.lead_id) || {};
        const student = studentMap.get(item.trainer_id) || {};
        const payment = paymentMap.get(item.lead_id) || {};

        const totalAmount = paid.total_amount || 0;
        const paidAmount = paid.paid_amount || 0;
        // Format customer result
        return {
          ...item,
          placement_welcome_message: Number(
            item.placement_welcome_message || 0,
          ),
          placement_registration_link: Number(
            item.placement_registration_link || 0,
          ),
          add_on_course: Number(item.add_on_course || 0),
          placement_add_on_course: Number(
            item.placement_add_on_course || item.add_on_course || 0,
          ),
          welcome_message_sent_at: item.welcome_message_sent_at || null,
          registration_link_sent_at: item.registration_link_sent_at || null,
          add_on_course_sent_at: item.add_on_course_sent_at || null,
          balance_amount: parseFloat((totalAmount - paidAmount).toFixed(2)),
          total_amount: totalAmount,
          paid_amount: paidAmount,
          commercial_percentage: item.primary_fees
            ? parseFloat(
                ((item.commercial / item.primary_fees) * 100).toFixed(2),
              )
            : 0,
          // payments: await CommonModel.getPaymentHistory(item.lead_id),
          payments: paymentHistoryMap.get(String(item.lead_id)) || null,
          ongoing_student_count: student.on_going_student ?? 0,
          completed_student_count: student.completed_student_count ?? 0,
          is_second_due: payment.is_second_due ?? 0,
          is_last_pay_rejected: payment.is_last_pay_rejected ?? 0,
        };
      });
      // Fetch customer count by status
      const [getStatus] = await pool.query(getCountQuery, countParams);

      const [financeResult] = await pool.query(financeQuery, financeParams);

      // Fetch customer payment status count
      const [paymentStatus] = await pool.query(paymentQuery, paymentParams);

      const [rejectedPaymentCount] = await pool.query(
        rejectedPaymentQuery,
        rejectedPaymentParams,
      );

      const cusStatusCount = {
        ...getStatus[0],
        awaiting_finance:
          financeResult[0].awaiting_finance + paymentStatus[0].awaiting_finance,
        rejected_payment: rejectedPaymentCount[0]?.payment_rejected ?? 0,
      };

      // Return customer result
      return {
        customers: res,
        customer_status_count: cusStatusCount,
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

  getCustomerById: async (customer_id) => {
    try {
      const getQuery = `SELECT
    c.id,
    c.lead_id,
    c.student_id,
    c.name,
    c.email,
    c.phonecode,
    c.phone,
    c.whatsapp_phone_code,
    c.whatsapp,
    c.date_of_birth,
    c.gender,
    c.date_of_joining,
    c.is_certificate_generated,
    c.is_server_required,
    c.welcome_call_status,
    c.explained_next_process,
    c.verified_contactdetails_and_expectation,
    c.technology_verified,
    c.preferred_language,
    c.trainer_fixation_call,
    c.mode_of_class,
    cm.name as mode_of_class_name,
    c.batch_track_id,
    c.batch_timing_id,
    c.proof_communication as customer_proof_communication,
    c.comments as customer_comments,
    c.lms_access,
    c.is_videos_only,
    ctk.status_date as classGoing_start_date,
   

    CASE
        WHEN c.enrolled_course IS NOT NULL
        THEN c.enrolled_course
        ELSE l.primary_course_id
    END AS enrolled_course,

    CASE
        WHEN c.enrolled_course IS NOT NULL
        THEN t.name
        ELSE tg.name
    END AS course_name,

    l.primary_fees,
    c.branch_id,
    b.name AS branch_name,
    c.batch_track_id,
    bt.name AS batch_tracking,
    c.batch_timing_id,
    bs.name AS batch_timing,

    CASE
        WHEN c.country IS NOT NULL
        THEN c.country
        ELSE l.country
    END AS country,

    CASE
        WHEN c.state IS NOT NULL
        THEN c.state
        ELSE l.state
    END AS state,

    CASE
        WHEN c.current_location IS NOT NULL
        THEN c.current_location
        ELSE l.district
    END AS current_location,

    c.signature_image,
    c.profile_image,
    c.placement_support,
    c.status,
    c.is_form_sent,
    c.is_customer_updated,
    c.class_start_date,
    c.created_date,
    c.pincode,

    l.user_id AS lead_by_id,
    u.user_name AS lead_by,
    u.view_user_id as lead_by_view_user_id,

    l.assigned_to AS lead_assigned_to_id,
    au.user_name AS lead_assigned_to_name,
    au.view_user_id as lead_assigned_to_view_user_id,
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
    c.payment_date AS last_payment_date,

    CASE
        WHEN r.name = 'Hub'
        THEN 'Online'
        ELSE 'Offline'
    END AS invoice_type,

    IFNULL(c.place_of_supply, '') AS place_of_supply,
    IFNULL(c.address, '') AS address,
    IFNULL(c.state_code, '') AS state_code,
    IFNULL(c.gst_number, '') AS gst_number,

    r.name AS region_name,
    r.id AS region_id,

    cer.id AS certificate_id,
    cer.customer_name AS cer_customer_name,
    cer.course_name AS cer_course_name,
    cer.course_duration AS cer_course_duration,
    cer.course_completion_month AS cer_course_completion_month,
    cer.certificate_number,
    cer.location AS cer_location,

    pt.next_due_date,
    pt1.is_second_due AS is_second_due,
    pt1.is_last_pay_rejected,

    pm.total_amount AS total_course_amount,
    pm.discount_amount,

    COALESCE(
      (
        SELECT SUM(pt_s.amount)
        FROM payment_trans AS pt_s
        WHERE pt_s.payment_master_id = pm.id
          AND pt_s.payment_status IN ('Verified', 'Verify Pending')
      ),
      0
    ) AS paid_amount,

    l.ra_id,
    ra.user_name AS ra_name,
    ra.view_user_id as ra_view_user_id,
    l.hr_id,
    hr.user_name AS hr_name,
    hr.view_user_id as hr_view_user_id,
 
    c.is_linkedin_verified,
    c.is_google_verified,

    c.mode_of_class,
    cm.name AS mode_of_class_name,

    c.place_of_service,
    pb.name AS place_of_service_name,

    -- Place of sale based on lead assigned user's branch
    posb.name AS place_of_sale_name

FROM customers AS c

LEFT JOIN class_mode AS cm
    ON c.mode_of_class = cm.id

LEFT JOIN branches AS pb
    ON pb.id = c.place_of_service

LEFT JOIN technologies AS t
    ON c.enrolled_course = t.id

LEFT JOIN region AS r
    ON r.id = c.region_id

LEFT JOIN branches AS b
    ON b.id = c.branch_id

LEFT JOIN batch_track AS bt
    ON bt.id = c.batch_track_id

LEFT JOIN batches AS bs
    ON bs.id = c.batch_timing_id

LEFT JOIN class_schedule AS cs
    ON c.class_schedule_id = cs.id

LEFT JOIN certificates AS cer
    ON cer.customer_id = c.id

LEFT JOIN lead_master AS l
    ON l.id = c.lead_id

LEFT JOIN users AS ra
    ON l.ra_id = ra.user_id
LEFT JOIN users AS hr
    ON l.hr_id = hr.user_id

LEFT JOIN payment_master AS pm
    ON pm.lead_id = c.lead_id

LEFT JOIN technologies AS tg
    ON l.primary_course_id = tg.id

LEFT JOIN users AS u
    ON u.user_id = l.user_id

LEFT JOIN users AS au
    ON au.user_id = l.assigned_to

-- Get place of sale from assigned user's branch
LEFT JOIN branches AS posb
    ON posb.id = au.branch_id

LEFT JOIN customer_track AS ctk
    ON ctk.id = (
      SELECT MIN(ct_cg.id)
      FROM customer_track AS ct_cg
      WHERE ct_cg.customer_id = c.id AND ct_cg.status = 'Class Going'
    )

LEFT JOIN payment_trans AS pt
    ON pt.id = (
      SELECT MAX(pt_m.id)
      FROM payment_trans AS pt_m
      WHERE pt_m.payment_master_id = pm.id
        AND pt_m.payment_status IN ('Verified', 'Verify Pending')
    )

LEFT JOIN payment_trans AS pt1
    ON pt1.id = (
      SELECT MAX(pt_a.id)
      FROM payment_trans AS pt_a
      WHERE pt_a.payment_master_id = pm.id
    )

WHERE c.id = ?`;

      const trainerMapQuery = `
  SELECT
    map.id AS training_map_id,
    map.trainer_id,
    map.commercial,
    map.mode_of_class AS trainer_mode_of_class,
    map.trainer_type,
    map.proof_communication,
    map.comments,
    map.is_verified AS is_trainer_verified,
    map.verified_date AS trainer_verified_date,
    map.is_rejected AS is_trainer_rejected,
    map.rejected_date AS trainer_rejected_date,
    map.whatsapp_group_creation,
    map.hr_welcome_message,
    map.shared_attendance_link,
    map.first_class_monitoring,
    map.trainer_confirmation,
    map.whatsapp_invite_link,
    map.attendance_sheet_link,
    map.attendance_screenshot,

    tr.name AS trainer_name,
    tr.trainer_id AS trainer_code,
    tr.mobile_phone_code AS trainer_mobile_code,
    tr.mobile AS trainer_mobile,
    tr.email AS trainer_email,
    tr.overall_exp_year,

    tus.user_id AS trainer_hr_id,
    tus.user_name AS trainer_hr_name

  FROM trainer_mapping AS map

  LEFT JOIN trainer AS tr
    ON tr.id = map.trainer_id

  LEFT JOIN users AS tus
    ON tr.created_by = tus.user_id

  WHERE map.customer_id = ? AND map.is_rejected = 0

  ORDER BY map.id DESC
  `;

      const [[result], [trainerMapData]] = await Promise.all([
        pool.query(getQuery, [customer_id]),
        pool.query(trainerMapQuery, [customer_id]),
      ]);

      if (result.length === 0) {
        return null; // Or handle as needed
      }

      const row = result[0];
      const preferred_language = row.preferred_language
        ? JSON.parse(row.preferred_language)
        : [];

      const trainers = trainerMapData.map((trainer) => ({
        ...trainer,

        commercial_percentage: row.primary_fees
          ? parseFloat(
              (
                (parseFloat(trainer.commercial || 0) /
                  parseFloat(row.primary_fees)) *
                100
              ).toFixed(2),
            )
          : 0,
      }));

      const totalAmount = parseFloat(row.total_course_amount || 0);
      const paidAmount = parseFloat(row.paid_amount || 0);

      return {
        ...row,
        trainer_data: trainers,
        preferred_language: preferred_language,
        total_amount: totalAmount,
        paid_amount: paidAmount,
        balance_amount: parseFloat((totalAmount - paidAmount).toFixed(2)),
        ongoing_student_count: 0,
        completed_student_count: 0,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  verifyStudent: async (
    customer_id,
    proof_communication,
    comments,
    is_satisfied,
    welcome_call_status,
    explained_next_process,
    verified_contactdetails_and_expectation,
    technology_verified,
    preferred_language,
    batch_track_id,
    batch_timing_id,
    mode_of_class,
    place_of_service,
    trainer_fixation_call,
  ) => {
    try {
      // const [is_verified_customer] = await pool.query(
      //   `SELECT id FROM customers WHERE id = ? AND is_customer_verified = 1`,
      //   [customer_id],
      // );
      // if (is_verified_customer.length > 0)
      //   throw new Error("Student has already been verified");
      const updateQuery = `UPDATE customers SET proof_communication = ?, comments = ?, is_satisfied = ?, is_customer_verified = 1, welcome_call_status = ?, explained_next_process = ?, verified_contactdetails_and_expectation = ?, technology_verified = ?, preferred_language = ?, batch_track_id = ?,
      batch_timing_id = ?, mode_of_class = ?, place_of_service = ?, trainer_fixation_call = ?  WHERE id = ?`;
      const values = [
        proof_communication,
        comments,
        is_satisfied,
        welcome_call_status,
        explained_next_process,
        verified_contactdetails_and_expectation,
        technology_verified,
        JSON.stringify(preferred_language),
        batch_track_id,
        batch_timing_id,
        mode_of_class,
        place_of_service,
        trainer_fixation_call,
        customer_id,
      ];
      const [result] = await pool.query(updateQuery, values);
      console.log("result==>", result);
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getPlacementSupport: async (
    from_date,
    to_date,
    search_filter,
    user_ids,
    course_ids,
    page,
    limit,
    bucket,
    region_id,
    branch_id,
    status,
    class_going_sub_bucket,
  ) => {
    try {
      const hasUserIds = Array.isArray(user_ids) && user_ids.length > 0;
      const hasCourseIds = Array.isArray(course_ids) && course_ids.length > 0;
      const hasDateRange = Boolean(from_date && to_date);
      const needsOnlineMode = bucket === "Online";
      const needsClassroomMode = bucket === "Classroom";
      const needsModeJoin = needsOnlineMode || needsClassroomMode;
      const needsBranchHierarchy = Boolean(region_id || branch_id);
      const needsLeadJoin = hasUserIds || needsBranchHierarchy;

      // Build shared base filter (applies to page IDs, counts, and buckets)
      const buildBaseFilter = ({ includeCourseAndSearch = true } = {}) => {
        let joins = "";
        let where = "";
        const params = [];

        if (needsModeJoin) {
          joins += ` LEFT JOIN class_mode AS cm ON c.mode_of_class = cm.id`;
          where += ` AND cm.name = ?`;
          params.push(bucket);
        }

        if (needsLeadJoin) {
          joins += ` LEFT JOIN lead_master AS l ON c.lead_id = l.id`;
        }

        if (needsBranchHierarchy) {
          joins += ` LEFT JOIN users AS au ON l.assigned_to = au.user_id`;
          joins += ` LEFT JOIN branches AS b ON au.branch_id = b.id`;
          if (region_id) {
            joins += ` LEFT JOIN region AS re ON b.region_id = re.id`;
          }
        }

        if (hasUserIds) {
          const placeholders = user_ids.map(() => "?").join(", ");
          where += ` AND l.assigned_to IN (${placeholders})`;
          params.push(...user_ids);
        }

        if (includeCourseAndSearch && hasCourseIds) {
          const placeholders = course_ids.map(() => "?").join(", ");
          where += ` AND c.enrolled_course IN (${placeholders})`;
          params.push(...course_ids);
        }

        if (hasDateRange) {
          where += ` AND COALESCE(c.date_of_joining, c.created_date) >= ? AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
          params.push(from_date, to_date);
        }

        if (region_id) {
          where += ` AND re.id = ?`;
          params.push(region_id);
        }

        if (branch_id) {
          where += ` AND b.id = ?`;
          params.push(branch_id);
        }

        if (includeCourseAndSearch && search_filter) {
          where += ` AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR c.student_id LIKE ?)`;
          const searchLike = `%${search_filter}%`;
          params.push(searchLike, searchLike, searchLike, searchLike);
        }

        return { joins, where, params };
      };

      // Build status & Class Going sub-bucket filter (used in Phase 1 IDs, total, and regionQuery)
      const statusParams = [];
      let statusWhere = "";
      if (status && status.length > 0) {
        if (Array.isArray(status)) {
          const placeholders = status.map(() => "?").join(", ");
          statusWhere += ` AND c.status IN (${placeholders})`;
          statusParams.push(...status);
        } else if (status !== "Others") {
          statusWhere += ` AND c.status = ?`;
          statusParams.push(status);
        }
      }
      if (status === "Others") {
        statusWhere += ` AND c.status IN ('Partially Closed', 'Discontinued')`;
      }
      if (status === "Class Going" && class_going_sub_bucket) {
        if (class_going_sub_bucket === "under_25") {
          statusWhere += ` AND ((c.class_percentage >= 0 AND c.class_percentage <= 25) OR c.class_percentage IS NULL)`;
        } else if (class_going_sub_bucket === "under_50") {
          statusWhere += ` AND c.class_percentage > 25 AND c.class_percentage <= 50`;
        } else if (class_going_sub_bucket === "under_75") {
          statusWhere += ` AND c.class_percentage > 50 AND c.class_percentage <= 75`;
        } else if (class_going_sub_bucket === "under_99") {
          statusWhere += ` AND c.class_percentage > 75 AND c.class_percentage <= 99`;
        }
      }

      const placementStatusCondition = `c.placement_support = 'Need' AND c.status IN ('Class Going', 'Passedout process', 'Completed', 'Escalated', 'Hold', 'Partially Closed', 'Discontinued')`;

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      // 1. Phase 1: Lightweight Page IDs + Sort Keys query (avoids heavy joins & full-table GROUP BYs across unreturned rows)
      const pageFilter = buildBaseFilter({ includeCourseAndSearch: true });
      const pageIdsQuery = `
        SELECT c.id, c.lead_id
        FROM customers AS c
        ${pageFilter.joins}
        WHERE 1 = 1 AND ${placementStatusCondition}
        ${pageFilter.where}
        ${statusWhere}
        ORDER BY COALESCE(c.date_of_joining, c.created_date) DESC, c.id DESC
        LIMIT ? OFFSET ?
      `;
      const pageIdsParams = [
        ...pageFilter.params,
        ...statusParams,
        limitNumber,
        offset,
      ];

      // 2. Single-pass Combined Count + Buckets query (and Class Going sub-buckets when course/search filters are inactive)
      const canFoldSubBuckets = !hasCourseIds && !search_filter;
      const activeTotalCond = statusWhere
        ? `1 = 1 ${statusWhere}`
        : `1 = 1`;
      const bucketsCountSelect = `
        SELECT
          COUNT(CASE WHEN ${activeTotalCond} THEN 1 END) AS filtered_total,
          COUNT(c.id) AS total_count,
          COUNT(CASE WHEN c.status = 'Class Going' THEN 1 END) AS class_going,
          COUNT(CASE WHEN c.status = 'Passedout process' THEN 1 END) AS passedout_process,
          COUNT(CASE WHEN c.status = 'Completed' THEN 1 END) AS completed,
          COUNT(CASE WHEN c.status = 'Escalated' THEN 1 END) AS escalated,
          COUNT(CASE WHEN c.status = 'Hold' THEN 1 END) AS hold,
          COUNT(CASE WHEN c.status IN ('Partially Closed', 'Discontinued') THEN 1 END) AS Others
          ${
            canFoldSubBuckets
              ? `,
          COUNT(CASE WHEN c.status = 'Class Going' AND ((c.class_percentage >= 0 AND c.class_percentage <= 25) OR c.class_percentage IS NULL) THEN 1 END) AS under_25,
          COUNT(CASE WHEN c.status = 'Class Going' AND c.class_percentage > 25 AND c.class_percentage <= 50 THEN 1 END) AS under_50,
          COUNT(CASE WHEN c.status = 'Class Going' AND c.class_percentage > 50 AND c.class_percentage <= 75 THEN 1 END) AS under_75,
          COUNT(CASE WHEN c.status = 'Class Going' AND c.class_percentage > 75 AND c.class_percentage <= 99 THEN 1 END) AS under_99`
              : ""
          }
        FROM customers AS c
        ${pageFilter.joins}
        WHERE 1 = 1 AND ${placementStatusCondition}
        ${pageFilter.where}
      `;
      const bucketsCountParams = [...statusParams, ...pageFilter.params];

      // 3. Slimmed Region, Mode & Branch query (single pass grouped by branch; retains INNER JOIN technologies & lead_master semantics)
      const regionParams = [];
      const cmRegionCond = bucket ? ` AND cm.name = ?` : "";
      if (bucket) {
        regionParams.push(bucket, bucket, bucket, bucket);
      }
      let regionQuery = `
        SELECT
          su.branch_id AS user_branch_id,
          b.region_id AS user_region_id,
          COUNT(c.id) AS total_count,
          SUM(CASE WHEN cm.name = 'Online' THEN 1 ELSE 0 END) AS online_mode,
          SUM(CASE WHEN cm.name = 'Classroom' THEN 1 ELSE 0 END) AS classroom_mode,
          SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'${cmRegionCond} THEN 1 ELSE 0 END) AS chennai_region,
          SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'${cmRegionCond} THEN 1 ELSE 0 END) AS bangalore_region,
          SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'${cmRegionCond} THEN 1 ELSE 0 END) AS hub_region,
          SUM(
            CASE
              WHEN (
                l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                OR l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                OR l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
              )${cmRegionCond}
              THEN 1
              ELSE 0
            END
          ) AS region_branch_count
        FROM customers AS c
        INNER JOIN technologies AS t ON t.id = c.enrolled_course
        INNER JOIN lead_master AS l ON l.id = c.lead_id
        LEFT JOIN users AS su ON su.user_id = l.assigned_to
        LEFT JOIN branches AS b ON su.branch_id = b.id
        LEFT JOIN class_mode AS cm ON c.mode_of_class = cm.id
        WHERE 1 = 1 AND ${placementStatusCondition}
      `;

      if (hasUserIds) {
        const placeholders = user_ids.map(() => "?").join(", ");
        regionQuery += ` AND l.assigned_to IN (${placeholders})`;
        regionParams.push(...user_ids);
      }
      if (hasCourseIds) {
        const placeholders = course_ids.map(() => "?").join(", ");
        regionQuery += ` AND c.enrolled_course IN (${placeholders})`;
        regionParams.push(...course_ids);
      }
      if (hasDateRange) {
        regionQuery += ` AND COALESCE(c.date_of_joining, c.created_date) >= ? AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
        regionParams.push(from_date, to_date);
      }
      if (search_filter) {
        regionQuery += ` AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR c.student_id LIKE ?)`;
        const searchLike = `%${search_filter}%`;
        regionParams.push(searchLike, searchLike, searchLike, searchLike);
      }
      if (statusWhere) {
        regionQuery += statusWhere;
        regionParams.push(...statusParams);
      }
      regionQuery += ` GROUP BY su.branch_id, b.region_id`;

      // Execute Phase 1 + Aggregation queries concurrently
      const parallelQueries = [
        pool.query(pageIdsQuery, pageIdsParams),
        pool.query(bucketsCountSelect, bucketsCountParams),
        pool.query(regionQuery, regionParams),
        getBranchCatalog(),
      ];

      if (!canFoldSubBuckets) {
        const subFilter = buildBaseFilter({ includeCourseAndSearch: false });
        const classGoingSubBucketQuery = `
          SELECT
            COUNT(CASE WHEN (c.class_percentage >= 0 AND c.class_percentage <= 25) OR c.class_percentage IS NULL THEN 1 END) AS under_25,
            COUNT(CASE WHEN c.class_percentage > 25 AND c.class_percentage <= 50 THEN 1 END) AS under_50,
            COUNT(CASE WHEN c.class_percentage > 50 AND c.class_percentage <= 75 THEN 1 END) AS under_75,
            COUNT(CASE WHEN c.class_percentage > 75 AND c.class_percentage <= 99 THEN 1 END) AS under_99
          FROM customers AS c
          ${subFilter.joins}
          WHERE 1 = 1
            AND c.status = 'Class Going'
            AND c.placement_support = 'Need'
            ${subFilter.where}
        `;
        parallelQueries.push(
          pool.query(classGoingSubBucketQuery, subFilter.params),
        );
      }

      const [
        [pageIdRows],
        [bucketsCountRows],
        [regionResult],
        branchCatalog,
        separateSubBucketTuple,
      ] = await Promise.all(parallelQueries);

      const bucketRow = bucketsCountRows[0] || {};
      const subBucketRow = canFoldSubBuckets
        ? bucketRow
        : separateSubBucketTuple?.[0]?.[0] || {};

      // 4. Phase 2: Hydrate ONLY the paginated rows + scoped payment & status track lookups
      const pageCustomerIds = pageIdRows.map((r) => r.id).filter(Boolean);
      const pageLeadIds = [
        ...new Set(pageIdRows.map((r) => r.lead_id).filter(Boolean)),
      ];

      let result = [];
      if (pageCustomerIds.length > 0) {
        const hydrateQuery = `
          SELECT
            c.id,
            c.lead_id,
            c.student_id,
            c.name,
            c.status,
            c.placement_support,
            c.email,
            c.phonecode,
            cm.name AS mode_of_class,
            c.phone,
            c.whatsapp,
            c.whatsapp_phone_code,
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
            au.view_user_id AS lead_assigned_to_view_user_id,
            c.linkedin_review,
            c.google_review,
            c.payment_date AS last_payment_date,
            c.class_percentage,
            c.class_scheduled_at,
            pm.id AS _pm_id,
            pm.total_amount AS total_course_amount,
            pm.discount_amount,
            l.ra_id,
            l.hr_id,
            'yes' AS user_edit_access,
            ra_user.user_name AS ra_name,
            ra_user.view_user_id AS ra_view_user_id,
            hr_user.user_name AS hr_name,
            hr_user.view_user_id AS hr_view_user_id,
            c.is_linkedin_verified,
            c.is_google_verified,
            COALESCE(cpts.placement_welcome_message, 0) AS placement_welcome_message,
            COALESCE(cpts.placement_registration_link, 0) AS placement_registration_link,
            COALESCE(cpts.add_on_course, 0) AS add_on_course,
            COALESCE(cpts.placement_add_on_course, 0) AS placement_add_on_course,
            cpts.welcome_message_sent_at,
            cpts.registration_link_sent_at,
            cpts.add_on_course_sent_at
          FROM customers AS c
          LEFT JOIN customer_placement_template_status AS cpts
            ON cpts.customer_id = c.id
          LEFT JOIN technologies AS t
            ON c.enrolled_course = t.id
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
          LEFT JOIN users AS ra_user
            ON ra_user.user_id = l.ra_id
          LEFT JOIN users AS hr_user
            ON hr_user.user_id = l.hr_id
          LEFT JOIN class_mode AS cm
            ON c.mode_of_class = cm.id
          WHERE c.id IN (?)
          ORDER BY COALESCE(c.date_of_joining, c.created_date) DESC, c.id DESC
        `;

        const trackPromise = pool.query(
          `SELECT ct.customer_id, ct.status_date
           FROM customer_track AS ct
           INNER JOIN (
             SELECT customer_id, MAX(id) AS latest_id
             FROM customer_track
             WHERE customer_id IN (?)
             GROUP BY customer_id
           ) AS latest ON latest.latest_id = ct.id`,
          [pageCustomerIds],
        );

        const paymentStatsPromise =
          pageLeadIds.length > 0
            ? pool.query(
                `SELECT
                   pm.id AS payment_master_id,
                   COALESCE(SUM(CASE WHEN pt.payment_status IN ('Verified', 'Verify Pending') THEN pt.amount ELSE 0 END), 0) AS total_paid,
                   MAX(pt.id) AS latest_trans_id
                 FROM payment_master AS pm
                 LEFT JOIN payment_trans AS pt
                   ON pt.payment_master_id = pm.id
                 WHERE pm.lead_id IN (?)
                 GROUP BY pm.id`,
                [pageLeadIds],
              )
            : Promise.resolve([[]]);

        const [
          [hydratedRows],
          [trackRows],
          [paymentStatsRows],
        ] = await Promise.all([
          pool.query(hydrateQuery, [pageCustomerIds]),
          trackPromise,
          paymentStatsPromise,
        ]);

        const trackMap = new Map(
          trackRows.map((tr) => [tr.customer_id, tr.status_date]),
        );

        const pmStatsMap = new Map();
        const latestTransIds = [];
        paymentStatsRows.forEach((psRow) => {
          pmStatsMap.set(psRow.payment_master_id, psRow);
          if (psRow.latest_trans_id) {
            latestTransIds.push(psRow.latest_trans_id);
          }
        });

        let latestTransMap = new Map();
        if (latestTransIds.length > 0) {
          const [latestTransRows] = await pool.query(
            `SELECT id, is_second_due, is_last_pay_rejected
             FROM payment_trans
             WHERE id IN (?)`,
            [latestTransIds],
          );
          latestTransMap = new Map(latestTransRows.map((lt) => [lt.id, lt]));
        }

        result = hydratedRows.map((row) => {
          const { _pm_id, ...cleanRow } = row;
          const pmStats = _pm_id ? pmStatsMap.get(_pm_id) : null;
          const latestTrans = pmStats?.latest_trans_id
            ? latestTransMap.get(pmStats.latest_trans_id)
            : null;
          return {
            ...cleanRow,
            last_updated_at: trackMap.has(cleanRow.id)
              ? trackMap.get(cleanRow.id)
              : null,
            is_second_due: latestTrans ? latestTrans.is_second_due : null,
            is_last_pay_rejected: latestTrans
              ? latestTrans.is_last_pay_rejected
              : null,
            paid_amount: pmStats ? pmStats.total_paid : 0,
          };
        });
      }

      const classGoingSubBucketCount = {
        under_25: subBucketRow?.under_25 ?? 0,
        under_50: subBucketRow?.under_50 ?? 0,
        under_75: subBucketRow?.under_75 ?? 0,
        under_99: subBucketRow?.under_99 ?? 0,
      };

      const cusStatusCount = {
        total_count: bucketRow?.total_count ?? 0,
        class_going: bucketRow?.class_going ?? 0,
        passedout_process: bucketRow?.passedout_process ?? 0,
        completed: bucketRow?.completed ?? 0,
        escalated: bucketRow?.escalated ?? 0,
        hold: bucketRow?.hold ?? 0,
        Others: bucketRow?.Others ?? 0,
      };

      // Roll up filtered mode/region totals + unfiltered per-branch counts from single pass
      const total = bucketRow?.filtered_total || 0;
      let onlineMode = 0;
      let classroomMode = 0;
      let chennai = 0;
      let bangalore = 0;
      let hub = 0;
      let total_count = 0;
      const branchCountMap = new Map();
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;

      (regionResult || []).forEach((row) => {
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
          total_count += Number(row.total_count || 0);
          onlineMode += Number(row.online_mode || 0);
          classroomMode += Number(row.classroom_mode || 0);
          chennai += Number(row.chennai_region || 0);
          bangalore += Number(row.bangalore_region || 0);
          hub += Number(row.hub_region || 0);
        }
      });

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
      const region_branch_counts = Object.values(regionBranchMap);

      // Return customer result
      const res = result.map((item) => {
        const totalAmount = parseFloat(item.total_course_amount || 0);
        const paidAmount = parseFloat(item.paid_amount || 0);

        return {
          ...item,
          balance_amount: parseFloat((totalAmount - paidAmount).toFixed(2)),
          total_amount: totalAmount,
          paid_amount: paidAmount,
        };
      });
      return {
        customers: res,
        class_going_sub_bucket: classGoingSubBucketCount,
        customer_status_count: cusStatusCount,
        pagination: {
          total: parseInt(total),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.ceil(total / limitNumber),
        },
        online_mode: parseInt(onlineMode),
        classroom_mode: parseInt(classroomMode),
        chennai_region: parseInt(chennai),
        bangalore_region: parseInt(bangalore),
        hub_region: parseInt(hub),
        total_count: parseInt(total_count),
        branch_counts: region_branch_counts,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  // trainerAssign: async (
  //   customer_id,
  //   trainer_id,
  //   commercial,
  //   mode_of_class,
  //   trainer_type,
  //   proof_communication,
  //   comments,
  //   created_date,
  // ) => {
  //   try {
  //     const [isCusExists] = await pool.query(
  //       `SELECT id FROM customers WHERE id = ?`,
  //       [customer_id],
  //     );
  //     if (isCusExists.length <= 0) throw new Error("Invalid customer");

  //     const [isTrainerExists] = await pool.query(
  //       `SELECT id FROM trainer_mapping WHERE customer_id = ? AND is_rejected = 0`,
  //       [customer_id],
  //     );

  //     if (isTrainerExists.length > 0)
  //       throw new Error("Trainer has already been assigned this customer");
  //     const insertQuery = `INSERT INTO trainer_mapping(
  //                             customer_id,
  //                             trainer_id,
  //                             commercial,
  //                             mode_of_class,
  //                             trainer_type,
  //                             proof_communication,
  //                             comments,
  //                             created_date
  //                         )
  //                         VALUES(?, ?, ?, ?, ?, ?, ?, ?)`;
  //     const values = [
  //       customer_id,
  //       trainer_id,
  //       commercial,
  //       mode_of_class,
  //       trainer_type,
  //       proof_communication,
  //       comments,
  //       created_date,
  //     ];

  //     const [result] = await pool.query(insertQuery, values);

  //     return result.affectedRows;
  //   } catch (error) {
  //     throw new Error(error.message);
  //   }
  // },

  trainerAssign: async (customer_id, trainers) => {
    const connection = await pool.getConnection();

    try {
      // 1. Check customer exists
      const [isCusExists] = await connection.query(
        `SELECT id
       FROM customers
       WHERE id = ?`,
        [customer_id],
      );

      if (isCusExists.length <= 0) {
        throw new Error("Invalid customer");
      }

      await connection.beginTransaction();

      // 2. Loop through every trainer
      for (const trainer of trainers) {
        const {
          trainer_id,
          commercial,
          mode_of_class,
          trainer_type,
          proof_communication,
          comments,
          created_date,
          updated_by,
        } = trainer;

        // Validate trainer_id
        if (!trainer_id) {
          throw new Error("Trainer ID is required");
        }

        // 3. Check duplicate active assignment
        const [isTrainerExists] = await connection.query(
          `SELECT id
         FROM trainer_mapping
         WHERE customer_id = ?
           AND trainer_id = ?
           AND is_rejected = 0`,
          [customer_id, trainer_id],
        );

        if (isTrainerExists.length > 0) {
          throw new Error(
            `Trainer ${trainer_id} has already been assigned to this customer`,
          );
        }

        // 4. Insert new trainer mapping
        const insertQuery = `
        INSERT INTO trainer_mapping (
          customer_id,
          trainer_id,
          commercial,
          mode_of_class,
          trainer_type,
          proof_communication,
          comments,
          created_date,
          updated_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;

        await connection.query(insertQuery, [
          customer_id,
          trainer_id,
          commercial,
          mode_of_class,
          trainer_type,
          proof_communication,
          comments,
          created_date,
          updated_by,
        ]);
      }

      // 5. Commit all trainer assignments
      await connection.commit();

      return {
        customer_id,
        trainer_count: trainers.length,
      };
    } catch (error) {
      // If any trainer fails,
      // rollback all previously inserted trainers
      await connection.rollback();

      throw new Error(error.message);
    } finally {
      connection.release();
    }
  },
  updateTrainerCoordination: async (
    whatsapp_group_creation,
    whatsapp_invite_link,
    hr_welcome_message,
    shared_attendance_link,
    attendance_sheet_link,
    first_class_monitoring,
    trainer_confirmation,
    trainer_mapping_id,
    attendance_screenshot,
  ) => {
    try {
      const [result] = await pool.query(
        `UPDATE trainer_mapping SET whatsapp_group_creation = ?, whatsapp_invite_link = ?, hr_welcome_message = ?, shared_attendance_link = ?, attendance_sheet_link = ?,
         first_class_monitoring = ?, trainer_confirmation = ?, attendance_screenshot = ?  WHERE id = ?`,
        [
          whatsapp_group_creation,
          whatsapp_invite_link,
          hr_welcome_message,
          shared_attendance_link,
          attendance_sheet_link,
          first_class_monitoring,
          trainer_confirmation,
          attendance_screenshot,
          trainer_mapping_id,
        ],
      );

      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  verifyTrainer: async (id, verified_date) => {
    try {
      const [result] = await pool.query(
        `UPDATE trainer_mapping SET is_verified = 1, verified_date = ? WHERE id = ?`,
        [verified_date, id],
      );

      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  rejectTrainer: async (id, rejected_date, comments, is_escalated) => {
    try {
      const [result] = await pool.query(
        `UPDATE trainer_mapping 
   SET is_rejected = 1, 
       comments = COALESCE(?, comments),
       rejected_date = ? 
   WHERE id = ?`,
        [comments ?? null, rejected_date, id],
      );

      if (is_escalated) {
        await pool.query(
          `UPDATE trainer_mapping SET is_escalated = 1  WHERE id = ?`,
          [id],
        );
      }

      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateCustomerStatus: async (customer_ids) => {
    try {
      let affectedRows = 0;

      if (Array.isArray(customer_ids)) {
        for (const customer of customer_ids) {
          if (customer.status && customer.status === "Completed") {
            console.log("Completed===>", customer.status);
            const [getFeesDetails] = await pool.query(
              `SELECT pm.total_amount, SUM(pt.amount) AS paid_amount, (pm.total_amount - SUM(pt.amount)) AS pending_fees FROM customers AS c INNER JOIN payment_master AS pm ON c.lead_id = pm.lead_id INNER JOIN payment_trans AS pt ON pm.id = pt.payment_master_id AND pt.payment_status IN ('Verified', 'Verify Pending') WHERE c.id = ? GROUP BY pm.total_amount`,
              [customer.customer_id],
            );

            if (getFeesDetails.length > 0 && getFeesDetails[0].pending_fees > 0)
              throw new Error(
                "The candidate has pending due, Kindly collect the pending fees",
              );
          }
          if (customer.status === "Escalated" || customer.status === "Hold") {
            console.log("Escalated===>", customer.status);
            const [result] = await pool.query(
              `UPDATE customers SET class_percentage = 0, trainer_fixation_call = 0, status = ? WHERE id = ?`,
              [customer.status, customer.customer_id],
            );

            console.log("result==>", result);
          } else {
            const [result] = await pool.query(
              `UPDATE customers SET status = ? WHERE id = ?`,
              [customer.status, customer.customer_id],
            );

            console.log("else===>", customer.status);

            affectedRows += result.affectedRows;
          }

          // const [isExists] = await pool.query(
          //   `SELECT id FROM customer_status_history WHERE customer_id = ? AND status = ?`,
          //   [customer.customer_id, customer.status],
          // );

          // if (isExists.length === 0) {
          //   await pool.query(
          //     `INSERT INTO customer_status_history (customer_id, status, updated_at, updated_by) VALUES (?, ?, ?, ?)`,
          //     [
          //       customer.customer_id,
          //       customer.status,
          //       customer.updated_at,
          //       customer.updated_by,
          //     ],
          //   );
          //   affectedRows += 1;
          // } else {
          //   await pool.query(
          //     `UPDATE customer_status_history SET updated_at = ?, updated_by = ? WHERE customer_id = ? AND status = ?`,
          //     [
          //       customer.updated_at,
          //       customer.updated_by,
          //       customer.customer_id,
          //       customer.status,
          //     ],
          //   );
          //   affectedRows += 1;
          // }
          const [historyResult] = await pool.query(
            `INSERT INTO customer_status_history (customer_id, status, updated_at, updated_by) VALUES (?, ?, ?, ?)`,
            [
              customer.customer_id,
              customer.status,
              customer.updated_at,
              customer.updated_by,
            ],
          );

          await pool.query(
            `UPDATE customers SET latest_status_history_id = ? WHERE id = ?`,
            [historyResult.insertId, customer.customer_id],
          );
          if (
            customer.status == "Approval Rejected" &&
            customer.trainer_mapping_id
          ) {
            await pool.query(
              `UPDATE trainer_mapping SET approval_rejected_reason = ? WHERE id = ?`,
              [customer.approval_rejected_reason, customer.trainer_mapping_id],
            );
          }
        }
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getClassSchedules: async () => {
    try {
      const [result] = await pool.query(
        `SELECT id, name FROM class_schedule WHERE is_deleted = 0`,
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  classSchedule: async (customers) => {
    try {
      let affectedRows = 0;

      if (Array.isArray(customers)) {
        for (const customer of customers) {
          const [result] = await pool.query(
            `UPDATE customers SET class_schedule_id = ?, class_start_date = ?, class_scheduled_at = ?, class_comments = ? WHERE id = ?`,
            [
              customer.schedule_id,
              customer.class_start_date,
              customer.schedule_at,
              customer.comments,
              customer.customer_id,
            ],
          );

          affectedRows += result.affectedRows;
        }
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateClassGiong: async (customers) => {
    try {
      let affectedRows = 0;

      if (Array.isArray(customers)) {
        for (const customer of customers) {
          if (customer.class_percentage === 100) {
            const [getFeesDetails] = await pool.query(
              `SELECT pm.total_amount, SUM(pt.amount) AS paid_amount, (pm.total_amount - SUM(pt.amount)) AS pending_fees FROM customers AS c INNER JOIN payment_master AS pm ON c.lead_id = pm.lead_id INNER JOIN payment_trans AS pt ON pm.id = pt.payment_master_id AND pt.payment_status IN ('Verified', 'Verify Pending') WHERE c.id = ? GROUP BY pm.total_amount`,
              [customer.customer_id],
            );

            if (getFeesDetails.length > 0 && getFeesDetails[0].pending_fees > 0)
              throw new Error(
                `The candidate has pending due (${getFeesDetails[0].pending_fees}), Kindly collect the pending fees`,
              );
          }
          const [result] = await pool.query(
            `UPDATE customers SET class_schedule_id = ?, class_percentage = ?, class_comments = ?, class_attachment = ? WHERE id = ?`,
            [
              customer.schedule_id,
              customer.class_percentage,
              customer.class_comments,
              customer.class_attachment,
              customer.customer_id,
            ],
          );

          affectedRows += result.affectedRows;

          const [getTrainer] = await pool.query(
            `SELECT tm.trainer_id FROM trainer_mapping AS tm WHERE tm.customer_id = ? AND tm.is_rejected = 0`,
            [customer.customer_id],
          );

          if (getTrainer.length > 0) {
            const [getStudentCount] = await pool.query(
              `SELECT SUM(CASE WHEN c.class_percentage = 100 THEN 1 ELSE 0 END) AS student_count 
          FROM trainer_mapping AS tm 
          INNER JOIN customers AS c ON tm.customer_id = c.id 
          WHERE tm.trainer_id = ?`,
              [getTrainer[0].trainer_id],
            );

            if (getStudentCount[0].student_count === 1) {
              await pool.query(
                `UPDATE trainer SET is_onboarding = 1 WHERE id = ?`,
                [getTrainer[0].trainer_id],
              );
            }
          }
        }
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateReview: async (customers) => {
    try {
      let affectedRows = 0;

      if (Array.isArray(customers)) {
        for (const customer of customers) {
          const updateQuery = `UPDATE customers SET linkedin_review = ?, google_review = ?, course_duration = ?, course_completion_date = ?, review_updated_date = ? WHERE id = ?`;
          const values = [
            customer.linkedin_review,
            customer.google_review,
            customer.course_duration,
            customer.course_completed_date,
            customer.review_updated_date,
            customer.customer_id,
          ];
          const result = await pool.query(updateQuery, values);

          affectedRows += result.affectedRows;
        }
      }
      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  insertCusTrack: async (customers) => {
    try {
      let affectedRows = 0;

      if (Array.isArray(customers)) {
        for (const customer of customers) {
          const insertQuery = `INSERT INTO customer_track(
                              customer_id,
                              status,
                              status_date,
                              details,
                              updated_by
                          )
                          VALUES(?, ?, ?, ?, ?)`;
          const values = [
            customer.customer_id,
            customer.status,
            customer.status_date,
            JSON.stringify(customer.details),
            customer.updated_by,
          ];
          const [res] = await pool.query(insertQuery, values);

          affectedRows += res.affectedRows;
        }
      }
      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getCustomerHistory: async (customer_id) => {
    try {
      const sql = `SELECT
                      ct.id,
                      ct.customer_id,
                      c.name AS customer_name,
                      ct.status,
                      ct.status_date,
                      ct.details,
                      ct.updated_by AS updated_by_id,
                      u.user_name AS updated_by,
                      u.view_user_id as updated_by_view_user_id
                  FROM
                      customer_track AS ct
                  INNER JOIN customers AS c ON
                    c.id = ct.customer_id
                  LEFT JOIN users AS u ON
                    ct.updated_by = u.user_id
                  WHERE
                      ct.customer_id = ?
                  ORDER BY ct.id ASC`;
      const [result] = await pool.query(sql, [customer_id]);

      const formattedResult = result.map((item) => {
        return {
          ...item,
          details: JSON.parse(item.details),
        };
      });
      return formattedResult;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  checkIsCustomerReg: async (email) => {
    try {
      const [result] = await pool.query(
        `SELECT id FROM customers WHERE email = ?`,
        [email],
      );

      return result.length > 0 ? true : false;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getCustomersV1: async (
    from_date,
    to_date,
    status,
    search_filter,
    user_ids,
    page,
    limit,
    region,
    date_type,
    domain,
    bucket_status,
    region_id,
    branch_id,
    bucket,
    class_going_sub_bucket,
    logged_in_user_id,
  ) => {
    try {
      const baseParamsNoRegionBranch = [];
      let baseWhereNoRegionBranch = "";

      const hasUsers = Array.isArray(user_ids) && user_ids.length > 0;
      if (hasUsers) {
        const placeholders = user_ids.map(() => "?").join(", ");
        baseWhereNoRegionBranch += ` AND (l.assigned_to IN (${placeholders}) OR l.ra_id IN (${placeholders}) OR l.hr_id IN (${placeholders}))`;
        baseParamsNoRegionBranch.push(...user_ids, ...user_ids, ...user_ids);
      }

      if (bucket === "Online") {
        baseWhereNoRegionBranch += ` AND cm.name = 'Online'`;
      } else if (bucket === "Classroom") {
        baseWhereNoRegionBranch += ` AND cm.name = 'Classroom'`;
      }

      if (region === "Classroom") {
        baseWhereNoRegionBranch += ` AND r.name IN ('Chennai', 'Bangalore')`;
      } else if (region === "Online") {
        baseWhereNoRegionBranch += ` AND r.name IN ('Hub')`;
      }

      if (domain) {
        baseWhereNoRegionBranch += ` AND l.domain_origin LIKE ?`;
        baseParamsNoRegionBranch.push(`%${domain}%`);
      }

      const hasDateRange = Boolean(from_date && to_date);
      const isUpdatedDate = hasDateRange && date_type === "Updated";
      if (hasDateRange) {
        const dateCol = isUpdatedDate
          ? "csh.updated_at"
          : "COALESCE(c.date_of_joining, c.created_date)";
        baseWhereNoRegionBranch += ` AND ${dateCol} >= ? AND ${dateCol} < DATE_ADD(?, INTERVAL 1 DAY)`;
        baseParamsNoRegionBranch.push(from_date, to_date);
      }

      const baseParams = [...baseParamsNoRegionBranch];
      let baseWhere = baseWhereNoRegionBranch;

      if (region_id) {
        baseWhere += ` AND re.id = ?`;
        baseParams.push(region_id);
      }

      if (branch_id) {
        baseWhere += ` AND b.id = ?`;
        baseParams.push(branch_id);
      }

      // Status + bucket_status + Class Going sub-bucket filters (only for idQuery, countQuery, getCountQuery)
      const statusParams = [];
      let statusWhere = "";

      if (bucket_status === "Student Onboarding") {
        statusWhere += ` AND c.status IN ('Form Pending','Awaiting Verify','Awaiting Trainer','Trainer Rejected','Awaiting Trainer Verify','Trainer Approval','Approval Rejected','Payment Rejected','Awaiting Finance')`;
      } else if (bucket_status === "Training Coordination") {
        statusWhere += ` AND c.status IN ('Awaiting Class')`;
      } else if (bucket_status === "Progress Monitoring") {
        statusWhere += ` AND c.status IN ('Class Scheduled','Class Going','Escalated','Hold')`;
      } else if (bucket_status === "Course completion") {
        statusWhere += ` AND c.status IN ('Passedout process')`;
      } else if (bucket_status === "Reviews & Certification") {
        statusWhere += ` AND c.status IN ('Completed','Demo Completed','Videos Given','Partially Closed','Discontinued','Refund Request','Refund Ready to Pay','Refunded')`;
      }

      if (status && status.length > 0) {
        if (Array.isArray(status)) {
          const placeholders = status.map(() => "?").join(", ");
          statusWhere += ` AND c.status IN (${placeholders})`;
          statusParams.push(...status);
        } else if (
          status !== "Others" &&
          status !== "assign_trainer" &&
          status !== "Refund"
        ) {
          statusWhere += ` AND c.status = ?`;
          statusParams.push(status);
        }
      }

      if (status === "Others") {
        statusWhere += ` AND c.status IN ('Partially Closed', 'Discontinued')`;
      }

      if (status === "Class Going" && class_going_sub_bucket) {
        if (class_going_sub_bucket === "under_25") {
          statusWhere += ` AND ((c.class_percentage >= 0 AND c.class_percentage <= 25) OR c.class_percentage IS NULL)`;
        } else if (class_going_sub_bucket === "under_50") {
          statusWhere += ` AND c.class_percentage > 25 AND c.class_percentage <= 50`;
        } else if (class_going_sub_bucket === "under_75") {
          statusWhere += ` AND c.class_percentage > 50 AND c.class_percentage <= 75`;
        } else if (class_going_sub_bucket === "under_99") {
          statusWhere += ` AND c.class_percentage > 75 AND c.class_percentage <= 99`;
        }
      }

      if (status === "assign_trainer") {
        statusWhere += ` AND c.status IN ('Awaiting Trainer', 'Trainer Rejected', 'Awaiting Trainer Verify', 'Trainer Approval', 'Approval Rejected')`;
      }
      if (status == "Refund") {
        statusWhere += ` AND c.status IN ('Refund Request','Refund Ready to Pay','Refunded')`;
      }

      // Search filter (applied to idQuery, countQuery, getCountQuery, bucketsCountQuery; intentionally not classGoingSubBucketQuery)
      const searchParams = [];
      let searchWhere = "";
      if (search_filter) {
        const searchValue = `%${search_filter}%`;
        searchWhere = ` AND (c.student_id LIKE ? OR c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR t.name LIKE ?)`;
        searchParams.push(
          searchValue,
          searchValue,
          searchValue,
          searchValue,
          searchValue,
        );
      }

      // Minimal dynamic joins based on active filters
      const needsBranchJoin = Boolean(region_id || branch_id);
      const needsLeadJoin = Boolean(hasUsers || domain || needsBranchJoin);
      const needsClassModeJoin = Boolean(
        bucket === "Online" || bucket === "Classroom",
      );
      const needsCustomerRegionJoin = Boolean(
        region === "Classroom" || region === "Online",
      );
      const needsTechJoin = Boolean(search_filter);

      const buildMinimalJoins = ({
        forceLead = false,
        forceBranch = false,
        forceCm = false,
      } = {}) => {
        let j = "";
        if (isUpdatedDate) {
          j += ` LEFT JOIN customer_status_history AS csh ON csh.id = c.latest_status_history_id`;
        }
        if (needsTechJoin) {
          j += ` LEFT JOIN technologies AS t ON c.enrolled_course = t.id`;
        }
        if (needsCustomerRegionJoin) {
          j += ` LEFT JOIN region AS r ON r.id = c.region_id`;
        }
        if (forceLead || forceBranch || needsLeadJoin) {
          j += ` LEFT JOIN lead_master AS l ON l.id = c.lead_id`;
        }
        if (forceBranch || needsBranchJoin) {
          j += ` LEFT JOIN users AS au ON au.user_id = l.assigned_to
                 LEFT JOIN branches AS b ON au.branch_id = b.id
                 LEFT JOIN region AS re ON b.region_id = re.id`;
        }
        if (forceCm || needsClassModeJoin) {
          j += ` LEFT JOIN class_mode AS cm ON c.mode_of_class = cm.id`;
        }
        return j;
      };

      const countQuery = `SELECT COUNT(c.id) AS total
                          FROM customers AS c
                          ${buildMinimalJoins()}
                          WHERE 1 = 1 ${baseWhere} ${statusWhere} ${searchWhere}`;
      const countQueryParams = [
        ...baseParams,
        ...statusParams,
        ...searchParams,
      ];

      const cmCondition = bucket ? ` AND cm.name = '${bucket}'` : "";
      const getCountQuery = `SELECT
                               au.branch_id AS user_branch_id,
                               b.region_id AS user_region_id,
                               SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' ${cmCondition} THEN 1 ELSE 0 END) AS chennai_region,
                               SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' ${cmCondition} THEN 1 ELSE 0 END) AS bangalore_region,
                               SUM(CASE WHEN l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%' ${cmCondition} THEN 1 ELSE 0 END) AS hub_region,
                               SUM(
                                 CASE
                                   WHEN (
                                     l.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                                     OR l.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                                     OR l.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
                                   ) ${cmCondition}
                                   THEN 1
                                   ELSE 0
                                 END
                               ) AS region_branch_count
                             FROM customers AS c
                             ${buildMinimalJoins({ forceLead: true, forceBranch: true, forceCm: Boolean(bucket) })}
                             WHERE 1 = 1 ${baseWhereNoRegionBranch} ${statusWhere} ${searchWhere}
                             GROUP BY au.branch_id, b.region_id`;
      const getCountQueryParams = [
        ...baseParamsNoRegionBranch,
        ...statusParams,
        ...searchParams,
      ];

      const bucketsCountQuery = `SELECT
                                   COUNT(c.id) AS total_count,
                                   COUNT(CASE WHEN c.status IN('Form Pending') THEN 1 END) AS form_pending,
                                   COUNT(CASE WHEN c.status = 'Awaiting Verify' THEN 1 END) AS awaiting_verify,
                                   COUNT(CASE WHEN c.status in ('Awaiting Trainer', 'Trainer Rejected', 'Awaiting Trainer Verify','Trainer Approval', 'Approval Rejected') THEN 1 END) AS assign_trainer,
                                   COUNT(CASE WHEN c.status = 'Awaiting Trainer' THEN 1 END) AS awaiting_trainer,
                                   COUNT(CASE WHEN c.status = 'Trainer Rejected' THEN 1 END) AS trainer_rejected,
                                   COUNT(CASE WHEN c.status = 'Payment Rejected' THEN 1 END) AS payment_rejected,
                                   COUNT(CASE WHEN c.status = 'Awaiting Finance' THEN 1 END) AS awaiting_finance,
                                   COUNT(CASE WHEN c.status = 'Awaiting Trainer Verify' THEN 1 END) AS awaiting_trainer_verify,
                                   COUNT(CASE WHEN c.status = 'Approval Rejected' THEN 1 END) AS approval_rejected,
                                   COUNT(CASE WHEN c.status = 'Trainer Approval' THEN 1 END) AS trainer_approval,
                                   COUNT(CASE WHEN c.status = 'Awaiting Class' THEN 1 END) AS awaiting_class,
                                   COUNT(CASE WHEN c.status = 'Class Going' THEN 1 END) AS class_going,
                                   COUNT(CASE WHEN c.status = 'Class Scheduled' THEN 1 END) AS class_scheduled,
                                   COUNT(CASE WHEN c.status = 'Passedout process' THEN 1 END) AS passedout_process,
                                   COUNT(CASE WHEN c.status = 'Completed' THEN 1 END) AS completed,
                                   COUNT(CASE WHEN c.status = 'Escalated' THEN 1 END) AS escalated,
                                   COUNT(CASE WHEN c.status = 'Hold' THEN 1 END) AS hold,
                                   COUNT(CASE WHEN c.status in('Refund Request','Refund Ready to Pay','Refunded') THEN 1 END) AS refund,
                                   COUNT(CASE WHEN c.status = 'Demo Completed' THEN 1 END) AS demo_completed,
                                   COUNT(CASE WHEN c.status = 'Videos Given' THEN 1 END) AS videos_given,
                                   COUNT(CASE WHEN c.status IN('Partially Closed','Discontinued') THEN 1 END) AS Others,
                                   COUNT(CASE WHEN c.status IN ('Form Pending','Awaiting Verify','Awaiting Trainer','Trainer Rejected','Awaiting Trainer Verify','Trainer Approval','Approval Rejected','Payment Rejected','Awaiting Finance') THEN 1 END) AS student_onboarding_count,
                                   COUNT(CASE WHEN c.status IN ('Awaiting Class') THEN 1 END) AS training_coordination_count,
                                   COUNT(CASE WHEN c.status IN ('Class Scheduled','Class Going','Escalated','Hold') THEN 1 END) AS progress_monitoring_count,
                                   COUNT(CASE WHEN c.status = 'Passedout process' THEN 1 END) AS course_completion_count,
                                   COUNT(CASE WHEN c.status in ('Completed','Demo Completed','Videos Given','Partially Closed','Discontinued','Refund Request','Refund Ready to Pay','Refunded') THEN 1 END) AS reviews_certification_count
                                 FROM customers AS c
                                 ${buildMinimalJoins()}
                                 WHERE 1 = 1 ${baseWhere} ${searchWhere}`;
      const bucketsCountQueryParams = [...baseParams, ...searchParams];

      const classGoingSubBucketQuery = `SELECT
                                          COUNT(CASE WHEN (c.class_percentage >= 0 AND c.class_percentage <= 25) OR c.class_percentage IS NULL THEN 1 END) AS under_25,
                                          COUNT(CASE WHEN c.class_percentage > 25 AND c.class_percentage <= 50 THEN 1 END) AS under_50,
                                          COUNT(CASE WHEN c.class_percentage > 50 AND c.class_percentage <= 75 THEN 1 END) AS under_75,
                                          COUNT(CASE WHEN c.class_percentage > 75 AND c.class_percentage <= 99 THEN 1 END) AS under_99
                                        FROM customers AS c
                                        ${buildMinimalJoins()}
                                        WHERE 1 = 1 AND c.status = 'Class Going' ${baseWhere}`;

      const pageNumber = parseInt(page, 10);
      const limitNumber = parseInt(limit, 10);
      const usePagination = Boolean(page && limit);
      const offset =
        pageNumber && limitNumber ? (pageNumber - 1) * limitNumber : 0;

      const buildDetailSelectSql = (scopeIds = null) => {
        const hasScope = Array.isArray(scopeIds) && scopeIds.length > 0;
        const scopePh = hasScope ? scopeIds.map(() => "?").join(", ") : "";
        return `SELECT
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
                  c.trainer_fixation_call,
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
                  c.is_google_verified,
                  c.is_videos_only,
                  tmg.comments as last_trainer_rejected_reason,
                  trn.name as last_rejected_trainer_name,
                  tmg.commercial as last_rejected_trainer_commercial
                FROM customers AS c
                ${!hasScope && isUpdatedDate ? "LEFT JOIN customer_status_history AS csh ON csh.id = c.latest_status_history_id" : ""}
                LEFT JOIN technologies AS t ON c.enrolled_course = t.id
                ${!hasScope && needsCustomerRegionJoin ? "LEFT JOIN region AS r ON r.id = c.region_id" : ""}
                LEFT JOIN lead_master AS l ON l.id = c.lead_id
                LEFT JOIN payment_master AS pm ON pm.lead_id = c.lead_id
                LEFT JOIN technologies AS tg ON l.primary_course_id = tg.id
                LEFT JOIN users AS au ON au.user_id = l.assigned_to
                LEFT JOIN branches AS b ON au.branch_id = b.id
                LEFT JOIN region AS re ON b.region_id = re.id
                LEFT JOIN users AS ra_user ON ra_user.user_id = l.ra_id
                LEFT JOIN users AS hr_user ON hr_user.user_id = l.hr_id
                LEFT JOIN class_mode AS cm ON c.mode_of_class = cm.id
                LEFT JOIN (
                  SELECT customer_id, MAX(id) AS latest_mapId
                  FROM trainer_mapping
                  WHERE is_rejected = 1
                  ${hasScope ? `AND customer_id IN (${scopePh})` : ""}
                  GROUP BY customer_id
                ) AS latest_maps ON latest_maps.customer_id = c.id
                LEFT JOIN trainer_mapping AS tmg ON tmg.id = latest_maps.latest_mapId
                LEFT JOIN trainer AS trn ON trn.id = tmg.trainer_id
                LEFT JOIN (
                  SELECT pt_p.payment_master_id, SUM(pt_p.amount) AS total_paid
                  FROM payment_trans AS pt_p
                  ${hasScope ? `INNER JOIN payment_master pm_p ON pm_p.id = pt_p.payment_master_id INNER JOIN customers c_p ON c_p.lead_id = pm_p.lead_id` : ""}
                  WHERE pt_p.payment_status IN ('Verified', 'Verify Pending')
                  ${hasScope ? `AND c_p.id IN (${scopePh})` : ""}
                  GROUP BY pt_p.payment_master_id
                ) AS ps ON ps.payment_master_id = pm.id
                LEFT JOIN (
                  SELECT pt_a.payment_master_id, MAX(pt_a.id) AS latest_trans_id
                  FROM payment_trans AS pt_a
                  ${hasScope ? `INNER JOIN payment_master pm_a ON pm_a.id = pt_a.payment_master_id INNER JOIN customers c_a ON c_a.lead_id = pm_a.lead_id WHERE c_a.id IN (${scopePh})` : ""}
                  GROUP BY pt_a.payment_master_id
                ) AS ps1 ON ps1.payment_master_id = pm.id
                LEFT JOIN payment_trans AS pt1 ON pt1.id = ps1.latest_trans_id
                LEFT JOIN (
                  SELECT customer_id, MAX(id) AS latest_status_history_id
                  FROM customer_track
                  ${hasScope ? `WHERE customer_id IN (${scopePh})` : ""}
                  GROUP BY customer_id
                ) AS latest_status ON latest_status.customer_id = c.id
                LEFT JOIN customer_track AS cshy ON cshy.id = latest_status.latest_status_history_id`;
      };

      const fetchTrainerMap = async (customerIds) => {
        if (!customerIds || customerIds.length === 0) return [];
        const placeholders = customerIds.map(() => "?").join(", ");
        const [rows] = await pool.query(
          `SELECT
            map.customer_id,
            map.id AS training_map_id,
            map.trainer_id,
            map.commercial,
            map.comments AS trainer_mapping_comments,
            map.approval_rejected_reason,
            map.is_verified,
            map.is_rejected,
            tr.name AS trainer_name,
            tr.trainer_id AS trainer_code,
            tr.mobile_phone_code AS trainer_mobile_code,
            tr.mobile AS trainer_mobile,
            tr.email AS trainer_email,
            tus.user_id AS trainer_hr_id,
            tus.user_name AS trainer_hr_name,
            tus.view_user_id AS trainer_hr_view_user_id
          FROM trainer_mapping AS map
          LEFT JOIN trainer AS tr ON tr.id = map.trainer_id
          LEFT JOIN users AS tus ON tr.created_by = tus.user_id
          WHERE map.customer_id IN (${placeholders}) AND map.is_rejected = 0
          ORDER BY map.customer_id, map.id`,
          customerIds,
        );
        return rows;
      };

      let result = [];
      let trainerMapData = [];
      let countResult;
      let getStatus;
      let classGoingSubBucketResult;
      let bucketsCountResult;
      let branchCatalog = [];

      if (usePagination) {
        const idQuery = `SELECT c.id
                         FROM customers AS c
                         ${buildMinimalJoins()}
                         WHERE 1 = 1 ${baseWhere} ${statusWhere} ${searchWhere}
                         ORDER BY COALESCE(c.date_of_joining, c.created_date) DESC, c.id DESC
                         LIMIT ? OFFSET ?`;

        const [[idRows], [cRes], [sRes], [subRes], [bRes], catalog] =
          await Promise.all([
            pool.query(idQuery, [...countQueryParams, limitNumber, offset]),
            pool.query(countQuery, countQueryParams),
            pool.query(getCountQuery, getCountQueryParams),
            pool.query(classGoingSubBucketQuery, baseParams),
            pool.query(bucketsCountQuery, bucketsCountQueryParams),
            getBranchCatalog(),
          ]);
        countResult = cRes;
        getStatus = sRes;
        classGoingSubBucketResult = subRes;
        bucketsCountResult = bRes;
        branchCatalog = catalog;

        if (idRows.length > 0) {
          const customerIds = idRows.map((r) => r.id);
          const idPh = customerIds.map(() => "?").join(", ");
          const detailSql = `${buildDetailSelectSql(customerIds)}
                             WHERE c.id IN (${idPh})
                             ORDER BY FIELD(c.id, ${idPh})`;
          const detailParams = [
            ...customerIds,
            ...customerIds,
            ...customerIds,
            ...customerIds,
            ...customerIds,
            ...customerIds,
          ];
          const [[detailRows], tMapRows] = await Promise.all([
            pool.query(detailSql, detailParams),
            fetchTrainerMap(customerIds),
          ]);
          result = detailRows;
          trainerMapData = tMapRows;
        }
      } else {
        const fullQuery = `${buildDetailSelectSql(null)}
                           WHERE 1 = 1 ${baseWhere} ${statusWhere} ${searchWhere}
                           ORDER BY COALESCE(c.date_of_joining, c.created_date) DESC, c.id DESC`;
        const [[fullRows], [cRes], [sRes], [subRes], [bRes], catalog] =
          await Promise.all([
            pool.query(fullQuery, countQueryParams),
            pool.query(countQuery, countQueryParams),
            pool.query(getCountQuery, getCountQueryParams),
            pool.query(classGoingSubBucketQuery, baseParams),
            pool.query(bucketsCountQuery, bucketsCountQueryParams),
            getBranchCatalog(),
          ]);
        result = fullRows;
        countResult = cRes;
        getStatus = sRes;
        classGoingSubBucketResult = subRes;
        bucketsCountResult = bRes;
        branchCatalog = catalog;
        trainerMapData = await fetchTrainerMap(result.map((item) => item.id));
      }

      // Group trainers by customer
      const trainerMap = {};
      trainerMapData.forEach((trainer) => {
        if (!trainerMap[trainer.customer_id]) {
          trainerMap[trainer.customer_id] = [];
        }
        trainerMap[trainer.customer_id].push(trainer);
      });

      const classGoingSubBucketCount = {
        under_25: classGoingSubBucketResult[0]?.under_25 ?? 0,
        under_50: classGoingSubBucketResult[0]?.under_50 ?? 0,
        under_75: classGoingSubBucketResult[0]?.under_75 ?? 0,
        under_99: classGoingSubBucketResult[0]?.under_99 ?? 0,
      };

      const total = countResult[0]?.total || 0;

      const res = result.map((item) => {
        const totalAmount = parseFloat(item.total_course_amount || 0);
        const paidAmount = parseFloat(item.paid_amount || 0);
        const trainers = (trainerMap[item.id] || []).map((trainer) => ({
          ...trainer,
          commercial_percentage: item.primary_fees
            ? parseFloat(
                (
                  (parseFloat(trainer.commercial || 0) /
                    parseFloat(item.primary_fees)) *
                  100
                ).toFixed(2),
              )
            : 0,
        }));

        return {
          ...item,
          trainer_data: trainers,
          balance_amount: parseFloat((totalAmount - paidAmount).toFixed(2)),
          total_amount: totalAmount,
          paid_amount: paidAmount,
          last_rejected_trainer_commercial_percentage: item.primary_fees
            ? parseFloat(
                (
                  (parseFloat(item.last_rejected_trainer_commercial || 0) /
                    parseFloat(item.primary_fees)) *
                  100
                ).toFixed(2),
              )
            : 0,
        };
      });

      const cusStatusCount = {
        ...bucketsCountResult[0],
        awaiting_finance: bucketsCountResult[0].awaiting_finance ?? 0,
        payment_rejected: bucketsCountResult[0].payment_rejected ?? 0,
      };

      // Roll up filtered regoin_count + unfiltered per-branch counts from single pass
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

      // Always show all regions with their real total_count;
      // when region_id is passed, populate branches only for that region (others get branches: []).
      const regionBranchMap = {};
      branchCatalog.forEach((b) => {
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
      const region_branch_counts = Object.values(regionBranchMap);

      const buketStatusCount = {
        student_onboarding_count:
          bucketsCountResult[0].student_onboarding_count ?? 0,
        training_coordination_count:
          bucketsCountResult[0].training_coordination_count ?? 0,
        progress_monitoring_count:
          bucketsCountResult[0].progress_monitoring_count ?? 0,
        course_completion_count:
          bucketsCountResult[0].course_completion_count ?? 0,
        reviews_certification_count:
          bucketsCountResult[0].reviews_certification_count ?? 0,
      };

      return {
        customers: res,
        customer_status_count: cusStatusCount,
        bucket_status_count: buketStatusCount,
        regoin_count: regoinstatuscount,
        branch_counts: region_branch_counts,
        class_going_sub_bucket_count: classGoingSubBucketCount,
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

  updateCertificate: async (
    id,
    customer_id,
    customer_name,
    course_name,
    course_duration,
    course_completion_month,
    certificate_number,
    current_location,
    updated_date,
  ) => {
    try {
      const query = `UPDATE certificates SET customer_name = ?, course_name = ?, course_duration = ?, course_completion_month = ?, certificate_number = ?, location = ?, updated_at = ? WHERE id = ? AND customer_id = ?`;
      const [result] = await pool.query(query, [
        customer_name,
        course_name,
        course_duration,
        course_completion_month,
        certificate_number,
        current_location,
        updated_date,
        id,
        customer_id,
      ]);
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  otpSend: async (email, otp, otp_expiry) => {
    try {
      let affectedRows = 0;
      const [updateExisting] = await pool.query(
        `UPDATE otp_master SET is_verified = 1 WHERE email = ?`,
        [email],
      );

      affectedRows += updateExisting.affectedRows;

      const [insertOTP] = await pool.query(
        `INSERT INTO otp_master (email, otp, otp_expiry) VALUES (?, ?, ?)`,
        [email, otp, otp_expiry],
      );

      affectedRows += insertOTP.affectedRows;
      return affectedRows > 0 ? true : false;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  checkUserByEmail: async (email, is_trainer) => {
    try {
      if (is_trainer) {
        const [isExists] = await pool.query(
          `SELECT id, email FROM trainer WHERE email = ?`,
          [email],
        );
        return isExists[0];
      } else {
        const [isExists] = await pool.query(
          `SELECT id, email FROM customers WHERE email = ?`,
          [email],
        );
        return isExists[0];
      }
    } catch (error) {
      throw new Error(error.message);
    }
  },

  verifyOTP: async (email, otp) => {
    try {
      const [isExists] = await pool.query(
        `SELECT id FROM otp_master WHERE email = ? AND otp = ? AND otp_expiry > NOW() AND is_verified = 0`,
        [email, otp],
      );

      if (isExists[0]) {
        await pool.query(
          `UPDATE otp_master SET is_verified = 1 WHERE email = ? AND otp = ?`,
          [email, otp],
        );
      }
      return isExists[0];
    } catch (error) {
      throw new Error(error.message);
    }
  },

  verifyReview: async (
    type,
    is_verified,
    verified_by,
    verified_date,
    customer_id,
  ) => {
    try {
      let affectedRows = 0;
      if (type === "Linkedin") {
        const [result] = await pool.query(
          `SELECT is_linkedin_verified FROM customers WHERE id = ?`,
          [customer_id],
        );
        if (result[0].is_linkedin_verified === 1) {
          throw new Error("Linkedin review is already verified");
        }
      } else if (type === "Google") {
        const [result] = await pool.query(
          `SELECT is_google_verified FROM customers WHERE id = ?`,
          [customer_id],
        );
        if (result[0].is_google_verified === 1) {
          throw new Error("Google review is already verified");
        }
      }

      if (type === "Linkedin") {
        const [result] = await pool.query(
          `UPDATE customers SET is_linkedin_verified = ? WHERE id = ?`,
          [is_verified, customer_id],
        );
        affectedRows += result.affectedRows;
      } else if (type === "Google") {
        const [result] = await pool.query(
          `UPDATE customers SET is_google_verified = ? WHERE id = ?`,
          [is_verified, customer_id],
        );
        affectedRows += result.affectedRows;
      }

      const [insertResult] = await pool.query(
        `INSERT INTO customer_track(customer_id, status, status_date, updated_by) VALUES(?, ?, ?, ?)`,
        [customer_id, `${type} Review Verified`, verified_date, verified_by],
      );
      affectedRows += insertResult.affectedRows;

      const [updatedStatus] = await pool.query(
        `INSERT INTO customer_status_history(customer_id, status, updated_at, updated_by) VALUES(?, ?, ?, ?)`,
        [customer_id, `${type} Review Verified`, verified_date, verified_by],
      );

      affectedRows += updatedStatus.affectedRows;

      return affectedRows > 0 ? true : false;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateCustomerTrainer: async (
    customer_id,
    trainer_id,
    commercial,
    mode_of_class,
    trainer_type,
    proof_communication,
    comments,
    created_date,
    updated_by,
  ) => {
    try {
      const [isCusExists] = await pool.query(
        `SELECT id FROM customers WHERE id = ?`,
        [customer_id],
      );
      if (isCusExists.length <= 0) throw new Error("Invalid customer");

      const [isTrainerExists] = await pool.query(
        `SELECT id FROM trainer_mapping WHERE customer_id = ? AND is_rejected = 0`,
        [customer_id],
      );
      let isUpdated = false;
      if (isTrainerExists.length > 0) {
        await pool.query(
          `UPDATE trainer_mapping SET is_rejected = 1, rejected_date = ?, updated_by = ? WHERE id = ?`,
          [created_date, updated_by, isTrainerExists[0].id],
        );

        const insertQuery = `INSERT INTO trainer_mapping(
                              customer_id,
                              trainer_id,
                              commercial,
                              mode_of_class,
                              trainer_type,
                              proof_communication,
                              comments,
                              created_date,
                              is_verified,
                              verified_date,
                              updated_by
                          )
                          VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;
        const values = [
          customer_id,
          trainer_id,
          commercial,
          mode_of_class,
          trainer_type,
          proof_communication,
          comments,
          created_date,
          1,
          created_date,
          updated_by,
        ];

        const [result] = await pool.query(insertQuery, values);

        isUpdated = result.affectedRows > 0 ? true : false;

        await pool.query(
          `INSERT INTO customer_status_history(customer_id, status, updated_at, updated_by) VALUES(?, ?, ?, ?)`,
          [customer_id, "Trainer Updated", created_date, updated_by],
        );
      }
      return isUpdated;
    } catch (error) {
      throw new Error(error.message);
    }
  },
};

module.exports = CustomerModel;
