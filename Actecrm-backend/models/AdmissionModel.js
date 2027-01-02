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
  branchCatalogCache = { data: rows || [], expiresAt: now + BRANCH_CATALOG_TTL_MS };
  return branchCatalogCache.data;
};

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
      const baseParams = [];
      let baseWhere = "";

      // Handle user_ids parameter (match Sale, RA, and HR just like Post Sales)
      if (user_ids && Array.isArray(user_ids) && user_ids.length > 0) {
        const placeholders = user_ids.map(() => "?").join(", ");
        baseWhere += ` AND (lm.assigned_to IN (${placeholders}) OR lm.ra_id IN (${placeholders}) OR lm.hr_id IN (${placeholders}))`;
        baseParams.push(...user_ids, ...user_ids, ...user_ids);
      }

      // SARGable date range filter (logically identical to COALESCE(c.date_of_joining, c.created_date))
      if (from_date && to_date) {
        baseWhere += ` AND ((c.date_of_joining IS NOT NULL AND c.date_of_joining >= ? AND c.date_of_joining < DATE_ADD(?, INTERVAL 1 DAY)) OR (c.date_of_joining IS NULL AND c.created_date >= ? AND c.created_date < DATE_ADD(?, INTERVAL 1 DAY)))`;
        baseParams.push(from_date, to_date, from_date, to_date);
      }

      if (search_filter) {
        baseWhere += ` AND (c.name LIKE ? OR c.phone LIKE ? OR c.email LIKE ? OR t.name LIKE ? OR c.student_id LIKE ?)`;
        const searchLike = `%${search_filter}%`;
        baseParams.push(
          searchLike,
          searchLike,
          searchLike,
          searchLike,
          searchLike,
        );
      }

      const idParams = [...baseParams];
      let idWhere = baseWhere;

      if (region_id) {
        idWhere += ` AND r.id = ?`;
        idParams.push(region_id);
      }

      if (branch_id) {
        idWhere += ` AND b.id = ?`;
        idParams.push(branch_id);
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

      // Phase 1A: Paginate customer IDs using minimal joins (no full-table GROUP BYs)
      const idQuery = `SELECT c.id
                       FROM customers AS c
                       INNER JOIN technologies AS t ON t.id = c.enrolled_course
                       INNER JOIN lead_master AS lm ON lm.id = c.lead_id
                       ${branchJoins}
                       ${bucketJoin}
                       WHERE 1 = 1 ${bucketWhere} ${idWhere}
                       ORDER BY COALESCE(c.date_of_joining, c.created_date) DESC, c.id DESC
                       LIMIT ? OFFSET ?`;

      // Phase 1B: Single-pass combined summary (grouped by branch so branch_counts always shows all regions/branches while filtered totals still respect region_id/branch_id)
      const cmCondition = isOnlineBucket
        ? ` AND cm.name = 'Online'`
        : isClassroomBucket
          ? ` AND cm.name = 'Classroom'`
          : "";

      const combinedSummaryQuery = `SELECT
                                      su.branch_id AS user_branch_id,
                                      b.region_id AS user_region_id,
                                      COUNT(c.id) AS total_count,
                                      SUM(CASE WHEN cm.name = 'Online' THEN 1 ELSE 0 END) AS online_mode,
                                      SUM(CASE WHEN cm.name = 'Classroom' THEN 1 ELSE 0 END) AS classroom_mode,
                                      SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%' ${cmCondition} THEN 1 ELSE 0 END) AS chennai_region,
                                      SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%' ${cmCondition} THEN 1 ELSE 0 END) AS bangalore_region,
                                      SUM(CASE WHEN lm.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%' ${cmCondition} THEN 1 ELSE 0 END) AS hub_region,
                                      SUM(
                                        CASE
                                          WHEN (
                                            lm.assigned_to LIKE '%${CONSTANT_STATUS.CHENNAI}%'
                                            OR lm.assigned_to LIKE '%${CONSTANT_STATUS.BANGALORE}%'
                                            OR lm.assigned_to LIKE '%${CONSTANT_STATUS.ONLINE}%'
                                          ) ${cmCondition}
                                          THEN 1
                                          ELSE 0
                                        END
                                      ) AS region_branch_count
                                    FROM customers AS c
                                    INNER JOIN technologies AS t ON t.id = c.enrolled_course
                                    INNER JOIN lead_master AS lm ON lm.id = c.lead_id
                                    LEFT JOIN users AS su ON su.user_id = lm.assigned_to
                                    LEFT JOIN branches AS b ON su.branch_id = b.id
                                    LEFT JOIN class_mode AS cm ON c.mode_of_class = cm.id
                                    WHERE 1 = 1 ${baseWhere}
                                    GROUP BY su.branch_id, b.region_id`;

      const [[idRows], [summaryRows], branchCatalog] = await Promise.all([
        pool.query(idQuery, [...idParams, limitNumber, offset]),
        pool.query(combinedSummaryQuery, baseParams),
        getBranchCatalog(),
      ]);

      let result = [];
      if (idRows.length > 0) {
        const customerIds = idRows.map((r) => r.id);
        const idPlaceholders = customerIds.map(() => "?").join(", ");

        // Phase 2: Hydrate full admission details strictly for the paginated IDs (no correlated EXISTS)
        const detailQuery = `WITH latest_map AS (
                              SELECT MAX(id) AS trainer_map_id, customer_id
                              FROM trainer_mapping
                              WHERE customer_id IN (${idPlaceholders})
                              GROUP BY customer_id
                            ),
                            tpt_exists AS (
                              SELECT DISTINCT tpt.trainer_mapping_id
                              FROM trainer_payment_trans AS tpt
                              INNER JOIN latest_map AS lm_ref
                                ON lm_ref.trainer_map_id = tpt.trainer_mapping_id
                            ),
                            latest_tickets AS (
                              SELECT MAX(ticket_id) AS max_ticket_id, raised_by_id
                              FROM tickets
                              WHERE raised_by_role IN ('Student', 'Customer')
                                AND raised_by_id IN (${idPlaceholders})
                              GROUP BY raised_by_id
                            )
                            SELECT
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
                              IFNULL(tpt_exists.trainer_mapping_id IS NOT NULL, 0) AS trainer_completion_report,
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
                            LEFT JOIN latest_map ON latest_map.customer_id = c.id
                            LEFT JOIN trainer_mapping AS map ON map.id = latest_map.trainer_map_id
                            LEFT JOIN tpt_exists ON tpt_exists.trainer_mapping_id = latest_map.trainer_map_id
                            LEFT JOIN latest_tickets ON latest_tickets.raised_by_id = c.id
                            LEFT JOIN tickets AS ti ON ti.ticket_id = latest_tickets.max_ticket_id
                            WHERE c.id IN (${idPlaceholders})
                            ORDER BY FIELD(c.id, ${idPlaceholders})`;

        const [detailRows] = await pool.query(detailQuery, [
          ...customerIds,
          ...customerIds,
          ...customerIds,
          ...customerIds,
        ]);
        result = detailRows.map((row, idx) => ({
          row_num: offset + idx + 1,
          ...row,
        }));
      }

      // Roll up filtered mode/region totals + unfiltered per-branch counts from the single summary pass
      let total_count = 0;
      let onlineMode = 0;
      let classroomMode = 0;
      let chennai = 0;
      let bangalore = 0;
      let hub = 0;
      const branchCountMap = new Map();
      const filterRegionId = region_id ? Number(region_id) : null;
      const filterBranchId = branch_id ? Number(branch_id) : null;

      (summaryRows || []).forEach((row) => {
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

      const total = isOnlineBucket
        ? onlineMode
        : isClassroomBucket
          ? classroomMode
          : total_count;

      // Always show all regions with their real total_count;
      // when region_id is passed, populate branches only for that region (other regions get branches: []).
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
        branch_counts: region_branch_counts,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },
};

module.exports = AdmissionModel;
