const pool = require("../config/dbconfig");
const { CONSTANT_STATUS } = require("../constants/constant");

const AdmissionModel = {
  getAdmissions: async (
    from_date,
    to_date,
    search_filter,
    user_ids,
    page,
    limit,
    bucket,
    region_id,
    branch_id,
  ) => {
    try {
      const commonParams = [];
      let commonWhere = "";

      // Handle user_ids parameter
      if (user_ids && Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");
        commonWhere += ` AND lm.assigned_to IN (${placeholders})`;
        commonParams.push(...user_ids);
      }

      // Add date range filter
      if (from_date && to_date) {
        commonWhere += ` AND COALESCE(c.date_of_joining, c.created_date) >= ? AND COALESCE(c.date_of_joining, c.created_date) < DATE_ADD(?, INTERVAL 1 DAY)`;
        commonParams.push(from_date, to_date);
      }

      if (region_id) {
        commonWhere += ` AND r.id = ?`;
        commonParams.push(region_id);
      }

      if (branch_id) {
        commonWhere += ` AND b.id = ?`;
        commonParams.push(branch_id);
      }

      if (search_filter) {
        commonWhere += ` AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR t.name LIKE ? OR c.student_id LIKE ?)`;
        const searchLike = `%${search_filter}%`;
        commonParams.push(
          searchLike,
          searchLike,
          searchLike,
          searchLike,
          searchLike,
        );
      }

      const needsBranchJoin = Boolean(region_id || branch_id);
      const branchJoins = needsBranchJoin
        ? `LEFT JOIN users AS su ON su.user_id = lm.assigned_to
           LEFT JOIN branches AS b ON su.branch_id = b.id
           LEFT JOIN region AS r ON b.region_id = r.id`
        : "";

      const isOnlineBucket = bucket === "Online";
      const isClassroomBucket = bucket === "Classroom";
      const bucketWhere = isOnlineBucket
        ? ` AND cm.name = 'Online'`
        : isClassroomBucket
          ? ` AND cm.name = 'Classroom'`
          : "";
      const bucketJoin =
        isOnlineBucket || isClassroomBucket
          ? `LEFT JOIN class_mode AS cm ON c.mode_of_class = cm.id`
          : "";

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      // Phase 1: Paginate customer IDs using minimal joins (no full-table GROUP BYs)
      const idQuery = `SELECT c.id
                       FROM customers AS c
                       INNER JOIN technologies AS t ON t.id = c.enrolled_course
                       INNER JOIN lead_master AS lm ON lm.id = c.lead_id
                       ${branchJoins}
                       ${bucketJoin}
                       WHERE 1 = 1 ${bucketWhere} ${commonWhere}
                       ORDER BY COALESCE(c.date_of_joining, c.created_date) DESC, c.id DESC
                       LIMIT ? OFFSET ?`;

      // Combined count + region/mode summary in a single pass
      const cmCondition = bucket ? ` AND cm.name = '${bucket}'` : "";
      const totalExpr = isOnlineBucket
        ? `SUM(CASE WHEN cm.name = 'Online' THEN 1 ELSE 0 END)`
        : isClassroomBucket
          ? `SUM(CASE WHEN cm.name = 'Classroom' THEN 1 ELSE 0 END)`
          : `COUNT(c.id)`;

      const summaryQuery = `SELECT
                              ${totalExpr} AS total,
                              COUNT(c.id) AS total_count,
                              SUM(CASE WHEN cm.name = 'Online' THEN 1 ELSE 0 END) AS online_mode,
                              SUM(CASE WHEN cm.name = 'Classroom' THEN 1 ELSE 0 END) AS classroom_mode,
                              SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' ${cmCondition} THEN 1 ELSE 0 END) AS chennai_region,
                              SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' ${cmCondition} THEN 1 ELSE 0 END) AS bangalore_region,
                              SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%' ${cmCondition} THEN 1 ELSE 0 END) AS hub_region
                            FROM customers AS c
                            INNER JOIN technologies AS t ON t.id = c.enrolled_course
                            INNER JOIN lead_master AS lm ON lm.id = c.lead_id
                            ${branchJoins}
                            LEFT JOIN class_mode AS cm ON c.mode_of_class = cm.id
                            WHERE 1 = 1 ${commonWhere}`;

      const [[idRows], [summaryResult]] = await Promise.all([
        pool.query(idQuery, [...commonParams, limitNumber, offset]),
        pool.query(summaryQuery, commonParams),
      ]);

      let result = [];
      if (idRows.length > 0) {
        const customerIds = idRows.map((r) => r.id);
        const idPlaceholders = customerIds.map(() => "?").join(", ");

        // Phase 2: Hydrate full admission details strictly for the paginated IDs
        const detailQuery = `SELECT
                              (? + ROW_NUMBER() OVER (ORDER BY FIELD(c.id, ${idPlaceholders}))) AS row_num,
                              c.id AS customer_id,
                              COALESCE(c.date_of_joining, c.created_date) AS date_of_joining,
                              c.student_id,
                              c.name as customer_name,
                              t.id AS course_id,
                              t.name AS course_name,
                              lm.assigned_to,
                              b.id as branch_id,
                              r.id as region_id,
                              b.name as branch_name,
                              r.name as region_name,
                              su.user_name AS sale_executive,
                              su.view_user_id as assigned_to_view_user_id,
                              lm.hr_id AS hr_user_id,
                              hr_user.user_name AS hr_user_name,
                              hr_user.view_user_id as hr_view_user_id,
                              lm.ra_id AS ra_user_id,
                              ra_user.user_name AS ra_user_name,
                              ra_user.view_user_id as ra_view_user_id,
                              c.welcome_call_status,
                              c.explained_next_process,
                              c.verified_contactdetails_and_expectation,
                              c.technology_verified,
                              c.preferred_language,
                              c.trainer_fixation_call,
                              c.is_server_required,
                              smr.status as server_master_status,
                              smr.id as server_master_id,
                              c.class_percentage,
                              c.lms_access,
                              ti.status as ticket_status,
                              IFNULL(ti.ticket_id IS NOT NULL, 0) AS ticket_raised,
                              map.whatsapp_group_creation,
                              map.hr_welcome_message,
                              map.shared_attendance_link,
                              map.first_class_monitoring,
                              map.trainer_confirmation,
                              map.id as trainer_mapping_id,
                              IFNULL(
                                c.class_percentage >= 100
                                AND c.status IN ('Passedout process', 'Completed'),
                                0
                              ) AS class_completion_confirmation,
                              IFNULL(
                                EXISTS (
                                  SELECT 1
                                  FROM trainer_payment_trans AS tpt
                                  WHERE tpt.trainer_mapping_id = latest_map.trainer_map_id
                                ),
                                0
                              ) AS trainer_completion_report,
                              c.is_acknowledged AS student_completion_report,
                              IFNULL(c.google_review IS NOT NULL, 0) AS google_review_collection,
                              IFNULL(c.linkedin_review IS NOT NULL, 0) AS linkedin_review_collection,
                              IFNULL(
                                c.is_google_verified = 1
                                AND c.is_linkedin_verified = 1,
                                0
                              ) AS review_verification_status,
                              c.is_certificate_generated AS course_completion_certificate,
                              IFNULL(c.status = 'Completed', 0) AS is_course_completed,
                              IFNULL(
                                c.status IN ('Class Going', 'Completed', 'Passedout process'),
                                0
                              ) AS class_progress_monitoring
                            FROM customers AS c
                            INNER JOIN technologies AS t ON t.id = c.enrolled_course
                            INNER JOIN lead_master AS lm ON lm.id = c.lead_id
                            LEFT JOIN server_master AS smr ON smr.customer_id = c.id
                            LEFT JOIN users AS ra_user ON ra_user.user_id = lm.ra_id
                            LEFT JOIN users AS hr_user ON hr_user.user_id = lm.hr_id
                            LEFT JOIN users AS su ON su.user_id = lm.assigned_to
                            LEFT JOIN branches AS b ON su.branch_id = b.id
                            LEFT JOIN region AS r ON b.region_id = r.id
                            LEFT JOIN (
                              SELECT MAX(id) AS trainer_map_id, customer_id
                              FROM trainer_mapping
                              WHERE customer_id IN (${idPlaceholders})
                              GROUP BY customer_id
                            ) AS latest_map ON latest_map.customer_id = c.id
                            LEFT JOIN trainer_mapping AS map ON map.id = latest_map.trainer_map_id
                            LEFT JOIN (
                              SELECT MAX(ticket_id) AS max_ticket_id, raised_by_id
                              FROM tickets
                              WHERE raised_by_role IN ('Student', 'Customer')
                                AND raised_by_id IN (${idPlaceholders})
                              GROUP BY raised_by_id
                            ) AS latest_tickets ON latest_tickets.raised_by_id = c.id
                            LEFT JOIN tickets AS ti ON ti.ticket_id = latest_tickets.max_ticket_id
                            WHERE c.id IN (${idPlaceholders})
                            ORDER BY FIELD(c.id, ${idPlaceholders})`;

        const [detailRows] = await pool.query(detailQuery, [
          offset,
          ...customerIds,
          ...customerIds,
          ...customerIds,
          ...customerIds,
          ...customerIds,
        ]);
        result = detailRows;
      }

      // Get total count & mode/region summary
      const summaryRow = summaryResult[0] || {};
      const total = summaryRow.total || 0;
      const onlineMode = summaryRow.online_mode || 0;
      const classroomMode = summaryRow.classroom_mode || 0;
      const chennai = summaryRow.chennai_region || 0;
      const bangalore = summaryRow.bangalore_region || 0;
      const hub = summaryRow.hub_region || 0;
      const total_count = summaryRow.total_count || 0;

      // Return customer result
      return {
        customers: result,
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
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },
};

module.exports = AdmissionModel;
