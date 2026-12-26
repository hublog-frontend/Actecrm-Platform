const pool = require("../config/dbconfig");

const verifyCourseManagePermission = async (jwtUserPkId) => {
  if (!jwtUserPkId) {
    const err = new Error("Unauthorized: Authentication required");
    err.statusCode = 401;
    throw err;
  }

  const [userRows] = await pool.query(
    `SELECT id, user_id, roles FROM users WHERE id = ? AND is_active = 1 LIMIT 1`,
    [jwtUserPkId],
  );
  if (userRows.length === 0) {
    const err = new Error("Unauthorized: User not found");
    err.statusCode = 401;
    throw err;
  }

  let roleIds = [];
  try {
    const parsed = userRows[0].roles ? JSON.parse(userRows[0].roles) : [];
    if (Array.isArray(parsed)) {
      roleIds = parsed
        .map((r) => Number(r.role_id ?? r))
        .filter((n) => Number.isFinite(n) && n > 0);
    }
  } catch {
    roleIds = [];
  }

  if (roleIds.length === 0) {
    const err = new Error(
      "Forbidden: You do not have permission to approve or merge courses",
    );
    err.statusCode = 403;
    throw err;
  }

  const placeholders = roleIds.map(() => "?").join(", ");
  const [permRows] = await pool.query(
    `SELECT rp.id
     FROM role_permissions AS rp
     INNER JOIN permissions AS p ON rp.permission_id = p.permission_id
     WHERE rp.role_id IN (${placeholders})
       AND p.permission_name IN ('Settings Page', 'Add Permissions')
       AND p.is_active = 1
     LIMIT 1`,
    roleIds,
  );

  if (permRows.length === 0) {
    const err = new Error(
      "Forbidden: You do not have permission to approve or merge courses",
    );
    err.statusCode = 403;
    throw err;
  }

  return userRows[0].user_id;
};

const TrainerModel = {
  getTechnologies: async (
    name,
    start_date,
    end_date,
    region_id,
    approval_status,
  ) => {
    try {
      const queryParams = [];
      let getQuery = `SELECT
                          t.id,
                          t.name,
                          t.price,
                          t.offer_price,
                          t.brouchures,
                          t.syllabus,
                          t.is_server,
                          t.server_amount,
                          t.approval_status,
                          t.created_by,
                          u.user_name AS created_by_name,
                          t.created_date,
                          IFNULL(COUNT(lm.id), 0) AS total_leads,
                          SUM(CASE WHEN c.id IS NOT NULL THEN 1 ELSE 0 END) AS total_customer,
                          IFNULL(tr.total_trainer, 0) AS total_trainer
                      FROM
                          technologies AS t
                      LEFT JOIN users AS u ON
                        u.user_id = t.created_by
                      LEFT JOIN (
                        SELECT technology_id, COUNT(*) AS total_trainer
                        FROM trainer
                        GROUP BY technology_id
                      ) AS tr ON tr.technology_id = t.id
                      LEFT JOIN lead_master AS lm ON
                        t.id = lm.primary_course_id`;

      if (start_date && end_date) {
        getQuery += ` AND CAST(lm.created_date AS DATE) BETWEEN ? AND ?`;
        queryParams.push(start_date, end_date);
      }

      if (region_id) {
        getQuery += ` AND lm.region_id = ?`;
        queryParams.push(region_id);
      }

      getQuery += ` LEFT JOIN customers AS c ON
                      c.lead_id = lm.id
                    WHERE
                        t.is_active = 1`;

      if (approval_status) {
        getQuery += ` AND t.approval_status = ?`;
        queryParams.push(approval_status);
      }

      if (name) {
        getQuery += ` AND t.name LIKE ?`;
        queryParams.push(`%${String(name).trim()}%`);
      }

      getQuery += ` GROUP BY
                        t.id,
                        t.name,
                        t.price,
                        t.offer_price,
                        t.brouchures,
                        t.syllabus,
                        t.is_server,
                        t.server_amount,
                        t.approval_status,
                        t.created_by,
                        u.user_name,
                        t.created_date,
                        tr.total_trainer
                    ORDER BY
                        ${approval_status === "Pending" ? "t.id DESC" : "total_leads DESC"}`;
      const [tech] = await pool.query(getQuery, queryParams);
      return tech;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTechnologyStatusCounts: async () => {
    const [rows] = await pool.query(
      `SELECT
         SUM(CASE WHEN approval_status = 'Approved' THEN 1 ELSE 0 END) AS approved_count,
         SUM(CASE WHEN approval_status = 'Pending' THEN 1 ELSE 0 END) AS pending_count
       FROM technologies
       WHERE is_active = 1`,
    );
    return {
      approved_count: Number(rows[0]?.approved_count || 0),
      pending_count: Number(rows[0]?.pending_count || 0),
    };
  },

  getBatches: async () => {
    try {
      const [batches] = await pool.query(
        `SELECT id, name FROM batches WHERE is_active = 1`,
      );
      return batches;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getExperience: async () => {
    try {
      const [result] = await pool.query(`SELECT id, exp_range FROM experience`);
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  addTrainer: async (
    trainer_name,
    mobile_phone_code,
    mobile,
    email,
    whatsapp_phone_code,
    whatsapp,
    technology_id,
    overall_exp_year,
    relevant_exp_year,
    batch_id,
    availability_time,
    secondary_time,
    skills,
    location,
    profile_image,
    account_holder_name,
    account_number,
    bank_name,
    branch_name,
    ifsc_code,
    signature_image,
    created_by,
    created_date,
    certifications,
    preferred_days,
    trainer_type,
    preferred_mode,
    salary_type,
    salary_expectation,
    notice_period,
    language_known,
    trainer_status,
    additional_notes,
  ) => {
    try {
      // ✅ Check if email or mobile already exists
      const [isEmailOrMobileExists] = await pool.query(
        `SELECT id FROM trainer WHERE email = ? OR mobile = ?`,
        [email, mobile],
      );
      if (isEmailOrMobileExists.length > 0) {
        throw new Error("Email or mobile number already exists");
      }

      // ✅ Generate next trainer ID with leading zeros (e.g., TR000001)
      const [trainer_code] = await pool.query(
        `SELECT CONCAT('TR', LPAD(IFNULL(MAX(CAST(SUBSTRING(trainer_id, 3) AS UNSIGNED)), 0) + 1, 4, '0')) AS next_trainer_id 
       FROM trainer`,
      );

      let newId;
      if (!trainer_code[0].next_trainer_id) {
        newId = "TR0001";
      } else {
        newId = trainer_code[0].next_trainer_id;
      }

      // ✅ Insert into trainer table
      const insertQuery = `
      INSERT INTO trainer(
        name,
        trainer_id,
        mobile_phone_code,
        mobile,
        email,
        whatsapp_phone_code,
        whatsapp,
        technology_id,
        overall_exp_year,
        relavant_exp_year,
        batch_id,
        availability_time,
        secondary_time,
        skills,
        location,
        profile_image,
        status,
        created_by,
        created_date,
        certifications,
        preferred_days,
        trainer_type,
        preferred_mode,
        salary_type,
        salary_expectation,
        notice_period,
        language_known,
        trainer_status,
        additional_notes,
        is_form_sent
      )
      VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
      const values = [
        trainer_name,
        newId,
        mobile_phone_code,
        mobile,
        email,
        whatsapp_phone_code,
        whatsapp,
        technology_id,
        overall_exp_year,
        relevant_exp_year,
        batch_id,
        availability_time,
        secondary_time,
        JSON.stringify(skills),
        location,
        profile_image,
        "Verify Pending",
        created_by,
        created_date,
        JSON.stringify(certifications),
        JSON.stringify(preferred_days),
        trainer_type,
        JSON.stringify(preferred_mode),
        salary_type,
        salary_expectation,
        notice_period,
        JSON.stringify(language_known),
        trainer_status,
        additional_notes,
        1,
      ];

      const [result] = await pool.query(insertQuery, values);

      if (result.affectedRows <= 0) {
        throw new Error("Error while inserting trainer");
      }

      // ✅ Insert bank details
      await pool.query(
        `INSERT INTO trainer_bank_accounts 
        (trainer_id, account_holder_name, account_number, bank_name, branch_name, ifsc_code, signature_image, created_date) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          result.insertId,
          account_holder_name,
          account_number,
          bank_name,
          branch_name,
          ifsc_code,
          signature_image,
          created_date,
        ],
      );

      return {
        insertId: result.insertId,
        trainer_id: newId,
        email: email,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateTrainer: async (
    trainer_name,
    mobile_phone_code,
    mobile,
    email,
    whatsapp_phone_code,
    whatsapp,
    technology_id,
    overall_exp_year,
    relevant_exp_year,
    batch_id,
    availability_time,
    secondary_time,
    skills,
    location,
    status,
    profile_image,
    id,
    trainer_bank_id,
    account_holder_name,
    account_number,
    bank_name,
    branch_name,
    account_type,
    ifsc_code,
    signature_image,
    is_bank_updated,
    certifications,
    preferred_days,
    trainer_type,
    preferred_mode,
    salary_type,
    salary_expectation,
    notice_period,
    language_known,
    trainer_status,
    additional_notes,
  ) => {
    try {
      const [isIdExists] = await pool.query(
        `SELECT id FROM trainer WHERE id = ?`,
        [id],
      );
      if (isIdExists.length <= 0) throw new Error("Invalid Id");
      const queryParams = [];
      let updateQuery = `UPDATE
                                trainer
                            SET
                                name = ?,
                                mobile_phone_code = ?,
                                mobile = ?,
                                email = ?,
                                whatsapp_phone_code = ?,
                                whatsapp = ?,
                                technology_id = ?,
                                overall_exp_year = ?,
                                relavant_exp_year = ?,
                                batch_id = ?,
                                availability_time = ?,
                                secondary_time = ?,
                                skills = ?,
                                location = ?,
                                profile_image = ?,
                                status = ?,
                                certifications = ?,
                                preferred_days = ?,
                                trainer_type = ?,
                                preferred_mode = ?,
                                salary_type = ?,
                                salary_expectation = ?,
                                notice_period = ?,
                                language_known = ?,
                                trainer_status = ?,
                                additional_notes = ?`;
      queryParams.push(
        trainer_name,
        mobile_phone_code,
        mobile,
        email,
        whatsapp_phone_code,
        whatsapp,
        technology_id,
        overall_exp_year,
        relevant_exp_year,
        batch_id,
        availability_time,
        secondary_time,
        JSON.stringify(skills),
        location,
        profile_image,
        status,
        JSON.stringify(certifications),
        JSON.stringify(preferred_days),
        trainer_type,
        JSON.stringify(preferred_mode),
        salary_type,
        salary_expectation,
        notice_period,
        JSON.stringify(language_known),
        trainer_status,
        additional_notes,
      );
      if (is_bank_updated) {
        updateQuery += `, is_bank_updated = ?`;
        queryParams.push(is_bank_updated);
      }

      updateQuery += ` WHERE id = ?`;
      queryParams.push(id);

      const [result] = await pool.query(updateQuery, queryParams);
      if (result.affectedRows <= 0)
        throw new Error("Error while updating trainer");
      const [updateBank] = await pool.query(
        `UPDATE
            trainer_bank_accounts
        SET
            account_holder_name = ?,
            account_number = ?,
            bank_name = ?,
            branch_name = ?,
            account_type = ?,
            ifsc_code = ?,
            signature_image = ?
        WHERE
            id = ?`,
        [
          account_holder_name,
          account_number,
          bank_name,
          branch_name,
          account_type,
          ifsc_code,
          signature_image,
          trainer_bank_id,
        ],
      );
      return updateBank.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTrainers: async (
    status,
    is_form_sent,
    created_by,
    page,
    limit,
    bucket,
    keyword,
    experience,
    location,
  ) => {
    try {
      const queryParams = [];
      const countQueryParams = [];
      const statusParams = [];
      const onBoardingParams = [];
      let getQuery = `SELECT
                          t.id,
                          t.name,
                          t.trainer_id AS trainer_code,
                          t.mobile_phone_code,
                          t.mobile,
                          t.email,
                          t.whatsapp_phone_code,
                          t.whatsapp,
                          t.technology_id,
                          te.name AS technology,
                          t.overall_exp_year,
                          t.relavant_exp_year,
                          t.batch_id,
                          b.name AS batch,
                          t.availability_time,
                          t.secondary_time,
                          t.skills,
                          t.location,
                          t.status,
                          t.profile_image,
                          t.is_bank_updated,
                          t.is_form_sent,
                          t.is_onboarding,
                          CASE WHEN t.is_active = 1 THEN 1 ELSE 0 END AS is_active,
                          tb.id AS trainer_bank_id,
                          tb.account_holder_name,
                          tb.account_number,
                          tb.bank_name,
                          tb.branch_name,
                          tb.account_type,
                          tb.ifsc_code,
                          tb.signature_image,
                          t.created_by,
                          u.view_user_id as created_by_view_user_id,
                          u.user_name AS hr_head,
                          t.created_date,
                          IFNULL(cc.completed_count, 0) AS completed_count,
                          CASE WHEN IFNULL(cc.completed_count, 0) = 0 THEN 'New' ELSE 'Existing' END AS trainer_status
                      FROM
                          trainer AS t
                      LEFT JOIN technologies te ON
                          te.id = t.technology_id
                      LEFT JOIN batches b ON
                          b.id = t.batch_id
                      LEFT JOIN trainer_bank_accounts AS tb ON
                        tb.id = COALESCE(
                          (SELECT bank_id FROM trainer_payment_master WHERE trainer_id = t.id AND bank_id IS NOT NULL ORDER BY id DESC LIMIT 1),
                          (SELECT id FROM trainer_bank_accounts WHERE trainer_id = t.id ORDER BY id DESC LIMIT 1)
                        )
                      LEFT JOIN users AS u ON
                        u.user_id = t.created_by
                      LEFT JOIN (
                      	SELECT tm.trainer_id,
                        	COUNT(DISTINCT tm.customer_id) AS completed_count
                        FROM trainer_mapping AS tm
                        INNER JOIN customers AS c ON
                          c.id = tm.customer_id
                        WHERE tm.is_rejected = 0
                          AND IFNULL(c.class_percentage, 0) = 100
                        GROUP BY tm.trainer_id
                      ) AS cc ON cc.trainer_id = t.id
                      WHERE
                          t.is_active = 1`;

      let countQuery = `SELECT COUNT(DISTINCT t.id) as total
                      FROM trainer AS t
                      LEFT JOIN technologies te ON
                          te.id = t.technology_id
                      LEFT JOIN (
                      	SELECT tm.trainer_id,
                        	COUNT(DISTINCT tm.customer_id) AS completed_count
                        FROM trainer_mapping AS tm
                        INNER JOIN customers AS c ON
                          c.id = tm.customer_id
                        WHERE tm.is_rejected = 0
                          AND IFNULL(c.class_percentage, 0) = 100
                        GROUP BY tm.trainer_id
                      ) AS cc ON cc.trainer_id = t.id
                      WHERE t.is_active = 1`;

      let getStatusQuery = `SELECT
          COUNT(DISTINCT t.id) AS total_count,
                              COUNT(CASE WHEN (t.status IN('Verify Pending') and t.is_form_sent = 1 AND t.is_bank_updated = 0) OR (t.status IN('Verify Pending') AND t.is_form_sent = 1 AND t.is_bank_updated = 1) THEN 1 END) AS total_pendig_count,
                              COUNT(CASE WHEN t.status IN('Verify Pending') and t.is_form_sent = 1 AND t.is_bank_updated = 0 THEN 1 END) AS form_pending,
                              COUNT(CASE WHEN t.status IN('Verify Pending') AND t.is_form_sent = 1 AND t.is_bank_updated = 1 THEN 1 END) AS verify_pending,
                              COUNT(CASE WHEN t.status = 'Verified' THEN 1 END) AS verified,
                              COUNT(CASE WHEN t.status = 'Rejected' and t.is_form_sent = 1 AND t.is_bank_updated = 1 THEN 1 END) AS rejected 
                            FROM
                              trainer AS t
                            LEFT JOIN technologies te ON
                              te.id = t.technology_id
                            WHERE
                              t.is_active = 1`;

      let onBoardingQuery = `SELECT
                              COUNT(DISTINCT CASE WHEN IFNULL(c.class_percentage, 0) = 100 THEN t.id END) AS on_boarding_count,
                              COUNT(DISTINCT CASE WHEN IFNULL(c.class_percentage, 0) < 100 AND c.status = 'Class Going' THEN t.id END) AS on_going_count,
                              COUNT(DISTINCT CASE WHEN IFNULL(cc.completed_count, 0) = 0 AND IFNULL(c.class_percentage, 0) < 100 AND c.status = 'Class Going' THEN t.id END) AS new_ongoing,
                              COUNT(DISTINCT CASE WHEN IFNULL(cc.completed_count, 0) > 0 AND IFNULL(c.class_percentage, 0) < 100 AND c.status = 'Class Going' THEN t.id END) AS existing_ongoing,
                              COUNT(DISTINCT CASE WHEN IFNULL(cc.completed_count, 0) = 1 AND IFNULL(c.class_percentage, 0) = 100 THEN t.id END) AS first_stage,
                              COUNT(DISTINCT CASE WHEN IFNULL(cc.completed_count, 0) BETWEEN 2 AND 5 AND IFNULL(c.class_percentage, 0) = 100 THEN t.id END) AS second_stage,
                              COUNT(DISTINCT CASE WHEN IFNULL(cc.completed_count, 0) BETWEEN 6 AND 10 AND IFNULL(c.class_percentage, 0) = 100 THEN t.id END) AS third_stage,
                              COUNT(DISTINCT CASE WHEN IFNULL(cc.completed_count, 0) > 10 AND IFNULL(c.class_percentage, 0) = 100 THEN t.id END) AS fourth_stage
                            FROM
                              trainer AS t
                            LEFT JOIN technologies te ON
                              te.id = t.technology_id
                            INNER JOIN trainer_mapping AS tm ON
                              tm.trainer_id = t.id AND tm.is_rejected = 0
                            INNER JOIN customers AS c ON
                              c.id = tm.customer_id
                            LEFT JOIN(
                                SELECT tm.trainer_id,
                                  COUNT(DISTINCT tm.customer_id) AS completed_count
                                FROM trainer_mapping AS tm
                                INNER JOIN customers AS c ON
                                  c.id = tm.customer_id
                                WHERE tm.is_rejected = 0
                                  AND IFNULL(c.class_percentage, 0) = 100
                                GROUP BY tm.trainer_id
                            ) AS cc
                            ON
                                cc.trainer_id = t.id
                            WHERE
                                t.is_active = 1`;

      if (location) {
        getQuery += ` AND t.location LIKE '%${location}%'`;
        countQuery += ` AND t.location LIKE '%${location}%'`;
        getStatusQuery += ` AND t.location LIKE '%${location}%'`;
        onBoardingQuery += ` AND t.location LIKE '%${location}%'`;
      }

      if (experience) {
        getQuery += ` AND t.overall_exp_year LIKE '%${experience}%'`;
        countQuery += ` AND t.overall_exp_year LIKE '%${experience}%'`;
        getStatusQuery += ` AND t.overall_exp_year LIKE '%${experience}%'`;
        onBoardingQuery += ` AND t.overall_exp_year LIKE '%${experience}%'`;
      }

      if (keyword) {
        let keywordArray = [];
        if (Array.isArray(keyword)) {
          keywordArray = keyword;
        } else if (typeof keyword === "string") {
          try {
            keywordArray = JSON.parse(keyword);
            if (!Array.isArray(keywordArray)) {
              keywordArray = keyword.split(",");
            }
          } catch (e) {
            keywordArray = keyword.split(",");
          }
        } else {
          keywordArray = [keyword];
        }

        let numericSkills = [];
        let stringSkills = [];

        keywordArray.forEach((s) => {
          const num = Number(s);
          if (!isNaN(num) && num > 0) {
            numericSkills.push(num);
          }
          if (typeof s === "string" && s.trim() !== "") {
            stringSkills.push(s.trim());
          } else if (typeof s === "number") {
            stringSkills.push(String(s));
          }
        });

        // If user provided strings, look up matching skill IDs
        if (stringSkills.length > 0) {
          const likeConditions = stringSkills
            .map(() => "name LIKE ?")
            .join(" OR ");
          const likeParams = stringSkills.map((s) => `%${s}%`);
          const [skillsRows] = await pool.query(
            `SELECT id FROM skills WHERE (${likeConditions}) AND is_active = 1`,
            likeParams,
          );
          skillsRows.forEach((row) => numericSkills.push(row.id));
        }

        numericSkills = [...new Set(numericSkills)]; // remove duplicates

        const keywordConditions = [];

        if (numericSkills.length > 0) {
          const skillsConditions = numericSkills
            .map((skill) => `JSON_CONTAINS(t.skills, '${skill}')`)
            .join(" OR ");
          keywordConditions.push(skillsConditions);
        }

        stringSkills.forEach((s) => {
          const safeStr = s.replace(/'/g, "''"); // escape single quotes
          keywordConditions.push(`t.name LIKE '%${safeStr}%'`);
          keywordConditions.push(`t.email LIKE '%${safeStr}%'`);
          keywordConditions.push(`t.mobile LIKE '%${safeStr}%'`);
          keywordConditions.push(`t.trainer_id LIKE '%${safeStr}%'`);
          keywordConditions.push(`te.name LIKE '%${safeStr}%'`);
        });

        if (keywordConditions.length > 0) {
          const combinedCondition = keywordConditions.join(" OR ");
          getQuery += ` AND (${combinedCondition})`;
          countQuery += ` AND (${combinedCondition})`;
          getStatusQuery += ` AND (${combinedCondition})`;
          onBoardingQuery += ` AND (${combinedCondition})`;
        } else {
          // If a keyword was requested but no valid IDs or strings were found, return empty results safely
          getQuery += ` AND 1=0`;
          countQuery += ` AND 1=0`;
          getStatusQuery += ` AND 1=0`;
          onBoardingQuery += ` AND 1=0`;
        }
      }

      if (bucket && bucket === "total_pending") {
        if (is_form_sent != null || is_form_sent != undefined) {
          getQuery += ` AND t.is_form_sent = ? AND t.is_bank_updated = 0 and t.status IN('Verify Pending')`;
          countQuery += ` AND t.is_form_sent = ? AND t.is_bank_updated = 0 and t.status IN('Verify Pending')`;
          queryParams.push(is_form_sent);
          countQueryParams.push(is_form_sent);
        } else if (status) {
          getQuery += ` AND t.status IN (?) AND t.is_form_sent = 1 AND t.is_bank_updated = 1`;
          countQuery += ` AND t.status IN (?) AND t.is_form_sent = 1 AND t.is_bank_updated = 1`;
          queryParams.push(status);
          countQueryParams.push(status);
        } else {
          getQuery += ` AND ((t.status IN('Verify Pending') and t.is_form_sent = 1 AND t.is_bank_updated = 0) OR (t.status IN('Verify Pending') AND t.is_form_sent = 1 AND t.is_bank_updated = 1))`;
          countQuery += ` AND ((t.status IN('Verify Pending') and t.is_form_sent = 1 AND t.is_bank_updated = 0) OR (t.status IN('Verify Pending') AND t.is_form_sent = 1 AND t.is_bank_updated = 1))`;
        }
      }

      if (bucket && bucket === "Verified") {
        getQuery += ` AND t.status IN (?)`;
        countQuery += ` AND t.status IN (?)`;
        queryParams.push("Verified");
        countQueryParams.push("Verified");
      }

      if (created_by) {
        getQuery += ` AND t.created_by LIKE '%${created_by}%'`;
        countQuery += ` AND t.created_by LIKE '%${created_by}%'`;
        getStatusQuery += ` AND t.created_by LIKE '%${created_by}%'`;
        onBoardingQuery += ` AND t.created_by LIKE '%${created_by}%'`;
      }

      // Modified approach with single query
      if (bucket === "ongoing") {
        getQuery += `
                    AND t.id IN (
                      SELECT tm.trainer_id 
                      FROM trainer_mapping AS tm 
                      INNER JOIN customers AS c ON tm.customer_id = c.id 
                      WHERE IFNULL(c.class_percentage, 0) < 100 
                        AND tm.is_rejected = 0
                        AND c.status = 'Class Going'
                      GROUP BY tm.trainer_id
                    )
                  `;
        if (status) {
          getQuery +=
            status === "Existing"
              ? ` AND IFNULL(cc.completed_count, 0) > 0`
              : ` AND IFNULL(cc.completed_count, 0) = 0`;
        }
        countQuery += `
                    AND t.id IN (
                      SELECT tm.trainer_id 
                      FROM trainer_mapping AS tm 
                      INNER JOIN customers AS c ON tm.customer_id = c.id 
                      WHERE IFNULL(c.class_percentage, 0) < 100 
                        AND tm.is_rejected = 0
                        AND c.status = 'Class Going'
                      GROUP BY tm.trainer_id
                    )
                  `;
        if (status) {
          countQuery +=
            status === "Existing"
              ? ` AND IFNULL(cc.completed_count, 0) > 0`
              : ` AND IFNULL(cc.completed_count, 0) = 0`;
        }
      } else if (bucket === "onboarding") {
        getQuery += `
                    AND t.id IN (
                      SELECT tm.trainer_id 
                      FROM trainer_mapping AS tm 
                      INNER JOIN customers AS c ON tm.customer_id = c.id 
                      WHERE c.class_percentage = 100 
                        AND tm.is_rejected = 0 
                      GROUP BY tm.trainer_id
                    )
                  `;
        countQuery += `
                    AND t.id IN (
                      SELECT tm.trainer_id 
                      FROM trainer_mapping AS tm 
                      INNER JOIN customers AS c ON tm.customer_id = c.id 
                      WHERE c.class_percentage = 100 
                        AND tm.is_rejected = 0 
                      GROUP BY tm.trainer_id
                    )
                  `;

        if (status) {
          if (status === "5") {
            getQuery += ` AND cc.completed_count BETWEEN 2 AND 5`;
            countQuery += ` AND cc.completed_count BETWEEN 2 AND 5`;
          } else if (status === "10") {
            getQuery += ` AND cc.completed_count BETWEEN 6 AND 10`;
            countQuery += ` AND cc.completed_count BETWEEN 6 AND 10`;
          } else if (status === "10+") {
            getQuery += ` AND cc.completed_count > 10`;
            countQuery += ` AND cc.completed_count > 10`;
          } else if (status === "1") {
            getQuery += ` AND cc.completed_count = 1`;
            countQuery += ` AND cc.completed_count = 1`;
          }
        }
      }

      // Apply pagination
      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      getQuery += ` ORDER BY t.id DESC LIMIT ? OFFSET ?`;
      queryParams.push(limitNumber, offset);

      const [[countResult], [trainers], [getStatus], [getOnBoarding]] =
        await Promise.all([
          pool.query(countQuery, countQueryParams),
          pool.query(getQuery, queryParams),
          pool.query(getStatusQuery, statusParams),
          pool.query(onBoardingQuery, onBoardingParams),
        ]);

      const total = countResult[0]?.total || 0;

      const isd = [...new Set(trainers.map((item) => item.id))];

      let students = new Map();

      if (isd.length > 0) {
        const [student_count] = await pool.query(
          `SELECT 
            tm.trainer_id,
            SUM(CASE WHEN c.class_percentage IS NULL THEN 1 ELSE 0 END) AS not_started_student,
            SUM(CASE WHEN IFNULL(c.class_percentage, 0) < 100 AND c.status = 'Class Going' THEN 1 ELSE 0 END) AS on_going_student,
            COALESCE(SUM(CASE WHEN c.class_percentage = 100 THEN 1 ELSE 0 END), 0) AS completed_student_count
          FROM trainer_mapping AS tm
          LEFT JOIN customers AS c ON tm.customer_id = c.id
          WHERE tm.trainer_id IN (?) AND tm.is_rejected = 0
          GROUP BY tm.trainer_id`,
          [isd],
        );

        student_count.forEach((item) => {
          students.set(item.trainer_id, {
            not_started_student: item.not_started_student,
            on_going_student: item.on_going_student,
            completed_student_count: item.completed_student_count,
          });
        });
      }

      const formattedResult = await Promise.all(
        trainers.map(async (item) => {
          const student_data = students.get(item.id) || {
            not_started_student: 0,
            on_going_student: 0,
            completed_student_count: 0,
          };

          const not_started = parseInt(student_data.not_started_student) || 0;
          const on_going = parseInt(student_data.on_going_student) || 0;
          const completed = parseInt(student_data.completed_student_count) || 0;

          let trainer_type;
          if (not_started > 0 && on_going === 0 && completed === 0) {
            trainer_type = "New"; // Only not started
          } else if (completed > 0 && on_going === 0) {
            trainer_type = "Existing"; // Only completed
          } else if (on_going > 0) {
            trainer_type = "On-Going"; // At least one ongoing
          } else {
            trainer_type = "New";
          }

          const formattedSkills = await getSkillsWithDetails(item.skills);

          return {
            ...item,
            skills: formattedSkills,
            trainer_type,
            on_going_count: on_going,
            on_boarding_count: completed,
          };
        }),
      );

      return {
        trainers: formattedResult,
        trainer_status_count: getStatus,
        on_boarding: getOnBoarding[0].on_boarding_count,
        on_going: getOnBoarding[0].on_going_count,
        new_ongoing: getOnBoarding[0].new_ongoing,
        existing_ongoing: getOnBoarding[0].existing_ongoing,
        first_stage: getOnBoarding[0].first_stage,
        second_stage: getOnBoarding[0].second_stage,
        third_stage: getOnBoarding[0].third_stage,
        fourth_stage: getOnBoarding[0].fourth_stage,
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

  updateStatus: async (trainer_id, status) => {
    try {
      const [isIdExists] = await pool.query(
        `SELECT id FROM trainer WHERE id = ?`,
        [trainer_id],
      );
      if (isIdExists.length <= 0) throw new Error("Invalid trainer Id");

      const [result] = await pool.query(
        `UPDATE trainer SET status = ? WHERE id = ?`,
        [status, trainer_id],
      );
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTrainerById: async (trainer_id) => {
    try {
      let getQuery = `SELECT
                          t.id,
                          t.name,
                          t.trainer_id AS trainer_code,
                          t.mobile_phone_code,
                          t.mobile,
                          t.email,
                          t.whatsapp_phone_code,
                          t.whatsapp,
                          t.technology_id,
                          te.name AS technology,
                          t.overall_exp_year,
                          t.relavant_exp_year,
                          t.batch_id,
                          b.name AS batch,
                          t.availability_time,
                          t.secondary_time,
                          t.skills,
                          t.location,
                          t.status,
                          t.profile_image,
                          t.is_bank_updated,
                          t.is_form_sent,
                          t.is_onboarding,
                          CASE WHEN t.is_active = 1 THEN 1 ELSE 0
                      END AS is_active,
                          tb.id AS trainer_bank_id,
                          tb.account_holder_name,
                          tb.account_number,
                          tb.bank_name,
                          tb.branch_name,
                          tb.account_type,
                          tb.ifsc_code,
                          tb.signature_image,
                          t.created_by,
                          u.user_name AS hr_head,
                          t.created_date,
                          t.certifications,
                          t.preferred_days,
                          t.trainer_type,
                          t.preferred_mode,
                          t.salary_type,
                          t.salary_expectation,
                          t.notice_period,
                          t.language_known,
                          t.trainer_status,
                          t.additional_notes
                      FROM
                          trainer AS t
                      INNER JOIN technologies te ON
                          te.id = t.technology_id
                      INNER JOIN batches b ON
                          b.id = t.batch_id
                      LEFT JOIN trainer_bank_accounts AS tb ON
                        tb.id = COALESCE(
                          (SELECT bank_id FROM trainer_payment_master WHERE trainer_id = t.id AND bank_id IS NOT NULL ORDER BY id DESC LIMIT 1),
                          (SELECT id FROM trainer_bank_accounts WHERE trainer_id = t.id ORDER BY id DESC LIMIT 1)
                        )
                      LEFT JOIN users AS u ON
                        u.user_id = t.created_by
                      WHERE
                          t.is_active = 1 AND t.id = ?`;

      const [trainers] = await pool.query(getQuery, [trainer_id]);

      if (trainers.length <= 0) {
        return {};
      }

      const [getBanks] = await pool.query(
        `SELECT tb.id, tb.account_holder_name, tb.account_number, tb.bank_name, tb.branch_name, tb.ifsc_code, tb.signature_image FROM trainer_bank_accounts AS tb WHERE tb.trainer_id = ? AND tb.is_active = 1`,
        [trainer_id],
      );

      let formattedSkills = [];
      if (trainers.length > 0 && trainers[0].skills) {
        formattedSkills = await getSkillsWithDetails(trainers[0].skills);
      }
      const formattedCertifications = trainers[0]?.certifications
        ? JSON.parse(trainers[0].certifications)
        : [];
      const formattedPreferredDays = trainers[0]?.preferred_days
        ? JSON.parse(trainers[0].preferred_days)
        : [];
      const formattedPreferredMode = trainers[0]?.preferred_mode
        ? JSON.parse(trainers[0].preferred_mode)
        : [];
      const formattedLanguageKnown = trainers[0]?.language_known
        ? JSON.parse(trainers[0].language_known)
        : [];

      return {
        ...trainers[0],
        skills: formattedSkills,
        certifications: formattedCertifications,
        preferred_days: formattedPreferredDays,
        preferred_mode: formattedPreferredMode,
        language_known: formattedLanguageKnown,
        banks: getBanks,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getTrainerHistory: async (customer_id) => {
    try {
      const getQuery = ` SELECT tm.id, tm.trainer_id, t.trainer_id AS trainer_code, t.name AS trainer_name,
       tm.commercial, tm.mode_of_class, tm.trainer_type, tm.proof_communication, tm.comments, tm.is_verified,
        tm.verified_date, tm.is_rejected, tm.rejected_date,tm.is_escalated, tm.created_date, u.user_id AS trainer_hr_id, u.user_name AS trainer_hr_name, u.view_user_id as trainer_hr_view_user_id,
         tm.updated_by,up.user_name as updated_by_user_name, up.view_user_id as updated_by_view_user_id, tm.approval_rejected_reason
           FROM trainer_mapping AS tm 
                          INNER JOIN trainer AS t ON tm.trainer_id = t.id
                          INNER JOIN users AS u ON u.user_id = t.created_by
                          left join users as up on up.user_id = tm.updated_by
                          WHERE tm.customer_id = ? ORDER BY tm.id ASC `;

      const [history] = await pool.query(getQuery, [customer_id]);

      const [primary_fees] = await pool.query(
        `SELECT lm.primary_fees FROM customers AS c INNER JOIN lead_master AS lm ON c.lead_id = lm.id WHERE c.id = ?`,
        [customer_id],
      );

      const result = await Promise.all(
        history.map(async (item) => {
          const [student_count] = await pool.query(
            `SELECT SUM(CASE WHEN IFNULL(c.class_percentage, 0) < 100 AND c.status = 'Class Going' THEN 1 ELSE 0 END) AS on_going_student, SUM(CASE WHEN c.class_percentage = 100 THEN 1 ELSE 0 END) AS completed_student_count FROM trainer_mapping AS tm INNER JOIN customers AS c ON tm.customer_id = c.id WHERE tm.trainer_id = ? AND tm.is_rejected = 0`,
            [item.trainer_id],
          );
          return {
            ...item,
            commercial_percentage: parseFloat(
              ((item.commercial / primary_fees[0].primary_fees) * 100).toFixed(
                2,
              ),
            ),
            ongoing_student_count: student_count[0].on_going_student,
            completed_student_count: student_count[0].completed_student_count,
          };
        }),
      );
      return result;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getCusByTrainer: async (trainer_id, is_class_taken) => {
    try {
      // Get on-going and on-boarding student list by trainer
      let getQuery = `SELECT
                          tm.trainer_id,
                          tm.customer_id,
                          c.name AS cus_name,
                          c.phonecode AS cus_phonecode,
                          c.phone AS cus_phone,
                          c.email AS cus_email,
                          tm.commercial,
                          r.id AS region_id,
                          r.name AS region_name,
                          b.id AS branch_id,
                          b.name AS branch_name,
                          t.id AS course_id,
                          t.name AS course_name,
                          c.class_percentage,
                          lm.primary_fees
                      FROM
                          trainer_mapping AS tm
                      LEFT JOIN customers AS c ON
                          c.id = tm.customer_id
                      LEFT JOIN lead_master AS lm ON
                        c.lead_id = lm.id
                      LEFT JOIN region AS r ON
                        r.id = lm.region_id
                      LEFT JOIN branches AS b ON
                        b.id = lm.branch_id
                      LEFT JOIN technologies AS t ON
                        t.id = c.enrolled_course
                      WHERE
                          tm.is_verified = 1
                          AND tm.is_rejected = 0
                          AND tm.trainer_id = ?`;

      if (is_class_taken >= 1) {
        getQuery += ` AND c.class_percentage = 100`;
      } else if (is_class_taken == 0) {
        getQuery += ` AND IFNULL(c.class_percentage, 0) < 100 AND c.status = 'Class Going'`;
      }

      const [result] = await pool.query(getQuery, [trainer_id]);

      // Get on-going and on-boarding students count by trainer
      const [student_count] = await pool.query(
        `SELECT SUM(CASE WHEN IFNULL(c.class_percentage, 0) < 100 AND c.status = 'Class Going' THEN 1 ELSE 0 END) AS on_going_student, SUM(CASE WHEN c.class_percentage = 100 THEN 1 ELSE 0 END) AS completed_student_count FROM trainer_mapping AS tm INNER JOIN customers AS c ON tm.customer_id = c.id WHERE tm.is_rejected = 0 AND tm.is_verified = 1 AND tm.trainer_id = ?`,
        [trainer_id],
      );
      return {
        students: result,
        on_going_count: student_count[0].on_going_student,
        on_boarding_count: student_count[0].completed_student_count,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  addTechnologies: async (
    course_name,
    price,
    offer_price,
    brouchures,
    syllabus,
    approval_status = "Approved",
    created_by = null,
    created_date = null,
  ) => {
    try {
      const [isNameExists] = await pool.query(
        `SELECT id FROM technologies WHERE name = ? AND is_active = 1`,
        [course_name],
      );
      if (isNameExists.length > 0)
        throw new Error("The course name already exists.");

      const normalizedStatus =
        approval_status === "Pending" ? "Pending" : "Approved";

      const [result] = await pool.query(
        `INSERT INTO technologies(name, price, offer_price, brouchures, syllabus, approval_status, created_by, created_date) VALUES(?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          course_name,
          price,
          offer_price,
          brouchures,
          syllabus,
          normalizedStatus,
          created_by || null,
          created_date || null,
        ],
      );
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateTechnologies: async (
    id,
    course_name,
    price,
    offer_price,
    brouchures,
    syllabus,
  ) => {
    try {
      const [isIdExists] = await pool.query(
        `SELECT id FROM technologies WHERE id = ?`,
        [id],
      );

      if (isIdExists.length <= 0) throw new Error("Invalid Id");

      const [isNameExists] = await pool.query(
        `SELECT id FROM technologies WHERE name = ? AND is_active = 1 AND id != ?`,
        [course_name, id],
      );

      if (isNameExists.length > 0)
        throw new Error("The course name already exists");

      const [result] = await pool.query(
        `UPDATE technologies SET name = ?, price = ?, offer_price = ?, brouchures = ?, syllabus = ? WHERE id = ?`,
        [course_name, price, offer_price, brouchures, syllabus, id],
      );

      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  deleteTechnologies: async (id) => {
    try {
      const [isMapped] = await pool.query(
        `SELECT COUNT(*) AS total FROM lead_master WHERE primary_course_id = ?`,
        [id],
      );

      if (isMapped[0].total > 0)
        throw new Error(
          "Unable to delete because the course is mapped to lead",
        );

      const [result] = await pool.query(
        `DELETE FROM technologies WHERE id = ?`,
        [id],
      );
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  approveTechnology: async (id, jwtUserPkId) => {
    await verifyCourseManagePermission(jwtUserPkId);

    const courseId = Number(id);
    if (!Number.isInteger(courseId) || courseId <= 0) {
      const err = new Error("Invalid course id");
      err.statusCode = 400;
      throw err;
    }

    const [existing] = await pool.query(
      `SELECT id, approval_status FROM technologies WHERE id = ? AND is_active = 1 LIMIT 1`,
      [courseId],
    );
    if (existing.length === 0) {
      const err = new Error("Course not found");
      err.statusCode = 404;
      throw err;
    }

    const [result] = await pool.query(
      `UPDATE technologies SET approval_status = 'Approved' WHERE id = ?`,
      [courseId],
    );
    return result.affectedRows;
  },

  mergeTechnologies: async (sourceCourseId, targetCourseId, jwtUserPkId) => {
    await verifyCourseManagePermission(jwtUserPkId);

    const sourceId = Number(sourceCourseId);
    const targetId = Number(targetCourseId);

    if (
      !Number.isInteger(sourceId) ||
      sourceId <= 0 ||
      !Number.isInteger(targetId) ||
      targetId <= 0
    ) {
      const err = new Error("Valid source and target course IDs are required");
      err.statusCode = 400;
      throw err;
    }

    if (sourceId === targetId) {
      const err = new Error("Cannot merge a course into itself");
      err.statusCode = 400;
      throw err;
    }

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [courses] = await connection.query(
        `SELECT id, name, approval_status FROM technologies WHERE id IN (?, ?) AND is_active = 1 FOR UPDATE`,
        [sourceId, targetId],
      );

      const sourceCourse = courses.find((c) => c.id === sourceId);
      const targetCourse = courses.find((c) => c.id === targetId);

      if (!sourceCourse) {
        const err = new Error("Source pending course not found");
        err.statusCode = 404;
        throw err;
      }
      if (!targetCourse) {
        const err = new Error("Target existing course not found");
        err.statusCode = 404;
        throw err;
      }
      if (targetCourse.approval_status !== "Approved") {
        const err = new Error(
          "Target course must be an approved existing course",
        );
        err.statusCode = 400;
        throw err;
      }

      const [primaryRes] = await connection.query(
        `UPDATE lead_master SET primary_course_id = ? WHERE primary_course_id = ?`,
        [targetId, sourceId],
      );
      const [secondaryRes] = await connection.query(
        `UPDATE lead_master SET secondary_course_id = ? WHERE secondary_course_id = ?`,
        [targetId, sourceId],
      );
      const [customerRes] = await connection.query(
        `UPDATE customers SET enrolled_course = ? WHERE enrolled_course = ?`,
        [targetId, sourceId],
      );
      const [batchRes] = await connection.query(
        `UPDATE batch_master SET course_id = ? WHERE course_id = ?`,
        [targetId, sourceId],
      );
      const [trainerRes] = await connection.query(
        `UPDATE trainer SET technology_id = ? WHERE technology_id = ?`,
        [targetId, sourceId],
      );
      const [waRes] = await connection.query(
        `UPDATE whatsapp_campaigns SET course_id = ? WHERE course_id = ?`,
        [targetId, sourceId],
      );
      const [waPlacementRes] = await connection.query(
        `UPDATE whatsapp_placement_campaigns SET course_id = ? WHERE course_id = ?`,
        [targetId, sourceId],
      );

      const [deleteRes] = await connection.query(
        `DELETE FROM technologies WHERE id = ?`,
        [sourceId],
      );

      if (deleteRes.affectedRows === 0) {
        throw new Error("Failed to delete duplicate course");
      }

      await connection.commit();

      return {
        mergedFrom: { id: sourceCourse.id, name: sourceCourse.name },
        mergedInto: { id: targetCourse.id, name: targetCourse.name },
        updatedCounts: {
          leadPrimary: primaryRes.affectedRows,
          leadSecondary: secondaryRes.affectedRows,
          customers: customerRes.affectedRows,
          batches: batchRes.affectedRows,
          trainers: trainerRes.affectedRows,
          whatsappCampaigns: waRes.affectedRows,
          whatsappPlacementCampaigns: waPlacementRes.affectedRows,
        },
      };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  },

  addSkills: async (skill_name) => {
    try {
      const [isNameExists] = await pool.query(
        `SELECT id FROM skills WHERE name = ? AND is_active = 1`,
        [skill_name],
      );
      if (isNameExists.length > 0)
        throw new Error("The skill name already exists");

      const [result] = await pool.query(`INSERT INTO skills(name) VALUES(?)`, [
        skill_name,
      ]);
      return result.affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getSkills: async () => {
    try {
      const [getSkills] = await pool.query(
        `SELECT id, name FROM skills WHERE is_active = 1 ORDER BY name`,
      );
      return getSkills;
    } catch (error) {
      throw new Error(error.message);
    }
  },
};

const getSkillsWithDetails = async (skillIds) => {
  try {
    // Convert string to array if needed
    const skillsArray =
      typeof skillIds === "string" ? JSON.parse(skillIds) : skillIds;

    if (skillsArray.length === 0) return [];

    // Create placeholders for the IN clause
    const placeholders = skillsArray.map(() => "?").join(",");

    const [skills] = await pool.query(
      `SELECT id, name FROM skills WHERE id IN (${placeholders}) AND is_active = 1`,
      skillsArray,
    );

    return skills; // This returns [{id: 1, name: "HTML"}, {id: 2, name: "CSS"}]
  } catch (error) {
    throw new Error(`Error fetching skills: ${error.message}`);
  }
};

module.exports = TrainerModel;
