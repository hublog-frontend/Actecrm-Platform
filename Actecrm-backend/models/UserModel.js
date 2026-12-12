const pool = require("../config/dbconfig");

const UserModel = {
  addUser: async (
    user_id,
    branch_id,
    user_name,
    phone,
    password,
    users,
    roles,
    profile_image,
    target_value,
    target_start,
    target_end,
  ) => {
    try {
      let affectedRows = 0;
      const [isUserIdExists] = await pool.query(
        `SELECT id FROM users WHERE user_id = ? AND is_active = 1`,
        [user_id],
      );
      if (isUserIdExists.length > 0) {
        throw new Error("User Id already exists");
      }

      const insertQuery = `INSERT INTO users(
                            user_id,
                            view_user_id,
                            branch_id,
                            user_name,
                            phone,
                            password,
                            child_users,
                            roles,
                            profile_image
                        )
                        VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`;
      const values = [
        user_id,
        user_id,
        branch_id,
        user_name,
        phone,
        password,
        JSON.stringify(users),
        JSON.stringify(roles),
        profile_image,
      ];

      const [result] = await pool.query(insertQuery, values);
      affectedRows += result.affectedRows;

      const [isTargetExists] = await pool.query(
        `SELECT * FROM user_target_master WHERE target_month = CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')) AND user_id = ?`,
        [target_start, target_end, user_id],
      );

      if (isTargetExists.length > 0) {
        const [updateTarget] = await pool.query(
          `UPDATE user_target_master SET target_value = ? WHERE target_month = CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')) AND user_id = ?`,
          [target_value, target_start, target_end, user_id],
        );
        affectedRows += updateTarget.affectedRows;
      } else {
        const [insertTarget] = await pool.query(
          `INSERT INTO user_target_master(user_id, target_month, target_value) VALUES(?, CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')), ?)`,
          [user_id, target_start, target_end, target_value],
        );
        affectedRows += insertTarget.affectedRows;
      }

      if (users.length > 0) {
        for (const child of users) {
          // Check if child user exists
          const [childExists] = await pool.query(
            `SELECT id FROM users WHERE user_id = ?`,
            [child.user_id],
          );

          if (childExists.length === 0) {
            // Create child user if doesn't exist
            await pool.query(
              `INSERT INTO users(user_id, user_name, phone, password, roles, profile_image) VALUES(?, ?, ?, ?, ?, ?)`,
              [child.user_id, child.user_name, "", "", "[]", ""],
            );
            affectedRows += 1;
          }

          // Check if parent-child relationship already exists
          const [relationshipExists] = await pool.query(
            `SELECT id FROM users_downline WHERE user_id = ? AND parent_id = ?`,
            [child.user_id, user_id],
          );

          if (relationshipExists.length === 0) {
            // Create parent-child relationship
            await pool.query(
              `INSERT INTO users_downline(user_id, parent_id) VALUES(?, ?)`,
              [child.user_id, user_id],
            );
            affectedRows += 1;
          }
        }
      }

      const [getDefaultUsers] = await pool.query(
        `SELECT u.id, du.user_id, u.child_users FROM default_users AS du INNER JOIN users AS u ON du.user_id = u.user_id WHERE du.is_active = 1`,
      );

      if (getDefaultUsers.length > 0) {
        for (const user of getDefaultUsers) {
          let childUsers = [];
          if (user.child_users) {
            childUsers = JSON.parse(user.child_users);
          }

          // New child user to add
          const newChildUser = {
            user_id: user_id,
            user_name: user_name,
          };

          // Avoid duplicate entry (optional but recommended)
          const exists = childUsers.some(
            (cu) => cu.user_id === newChildUser.user_id,
          );

          if (!exists) {
            childUsers.push(newChildUser);
          }

          // Convert back to JSON if you want to store in DB
          const updatedChildUsers = JSON.stringify(childUsers);

          await pool.query(`UPDATE users SET child_users = ? WHERE id = ?`, [
            updatedChildUsers,
            user.id,
          ]);
        }
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getUsers: async (
    keyword,
    include_profile_image,
    page,
    limit,
    region_id,
    branch_id,
    roles,
  ) => {
    try {
      const commonParams = [];
      let commonWhere = "";

      if (keyword) {
        const keywordLike = `%${keyword}%`;
        commonWhere += ` AND (u.view_user_id LIKE ? OR u.user_name LIKE ?)`;
        commonParams.push(keywordLike, keywordLike);
      }

      if (region_id) {
        commonWhere += ` AND r.id = ?`;
        commonParams.push(region_id);
      }

      if (branch_id) {
        commonWhere += ` AND b.id = ?`;
        commonParams.push(branch_id);
      }

      if (roles && Array.isArray(roles) && roles.length > 0) {
        const roleConditions = roles.map(
          () => `JSON_CONTAINS(u.roles, JSON_OBJECT('role_id', ?))`,
        );
        commonWhere += ` AND (${roleConditions.join(" OR ")})`;
        roles.forEach((role) => commonParams.push(role));
      }

      const needsLocationJoins = Boolean(region_id || branch_id);
      const locationJoins = `
        LEFT JOIN branches AS b ON b.id = u.branch_id AND b.is_active = 1
        LEFT JOIN region AS r ON r.id = b.region_id AND r.is_active = 1
      `;

      const pageNumber = parseInt(page, 10) || 1;
      const limitNumber = parseInt(limit, 10) || 10;
      const offset = (pageNumber - 1) * limitNumber;

      const profileImageQuery = include_profile_image ? "u.profile_image," : "";

      const getQuery = `SELECT
                          u.id,
                          u.user_id,
                          u.user_name,
                          u.view_user_id,
                          u.phone,
                          ${profileImageQuery}
                          u.password,
                          u.child_users,
                          u.roles,
                          CASE WHEN u.is_active = 1 THEN 1 ELSE 0 END AS is_active,
                          u.last_login_date,
                          u.branch_id,
                          b.name AS branch_name,
                          b.region_id,
                          r.name AS region_name
                        FROM users AS u
                        ${locationJoins}
                        WHERE 1 = 1 ${commonWhere}
                        ORDER BY u.user_name
                        LIMIT ? OFFSET ?`;

      const countQuery = `SELECT COUNT(u.id) AS total
                          FROM users AS u
                          ${needsLocationJoins ? locationJoins : ""}
                          WHERE 1 = 1 ${commonWhere}`;

      const [[countResult], [users]] = await Promise.all([
        pool.query(countQuery, commonParams),
        pool.query(getQuery, [...commonParams, limitNumber, offset]),
      ]);

      const total = countResult[0]?.total || 0;

      if (users.length === 0) {
        return {
          data: [],
          pagination: {
            total: parseInt(total),
            page: pageNumber,
            limit: limitNumber,
            totalPages: Math.ceil(total / limitNumber),
          },
        };
      }

      const userIds = users.map((u) => u.user_id);
      const childIdSet = new Set();
      const parsedUsers = users.map((item) => {
        const parsedChildren = item.child_users
          ? JSON.parse(item.child_users)
          : [];
        for (const child of parsedChildren) {
          if (child?.user_id !== undefined && child?.user_id !== null) {
            childIdSet.add(child.user_id);
          }
        }
        const parsedRoles = item.roles ? JSON.parse(item.roles) : [];
        return { item, parsedChildren, parsedRoles };
      });

      const childIds = [...childIdSet];

      const [targetsRes, childUsersRes] = await Promise.all([
        pool.query(
          `SELECT utm.user_id, utm.id AS user_target_id, utm.target_month, utm.target_value
           FROM user_target_master AS utm
           INNER JOIN (
             SELECT user_id, MAX(id) AS max_id
             FROM user_target_master
             WHERE user_id IN (?)
             GROUP BY user_id
           ) AS latest ON latest.max_id = utm.id`,
          [userIds],
        ),
        childIds.length > 0
          ? pool.query(
              `SELECT user_id, user_name FROM users WHERE user_id IN (?)`,
              [childIds],
            )
          : Promise.resolve([[]]),
      ]);

      const targetMap = new Map();
      for (const row of targetsRes[0]) {
        targetMap.set(row.user_id, row);
      }

      const userNameMap = new Map();
      for (const row of childUsersRes[0]) {
        userNameMap.set(row.user_id, row.user_name || "");
      }

      const formattedResult = parsedUsers.map(
        ({ item, parsedChildren, parsedRoles }) => {
          const target = targetMap.get(item.user_id);
          return {
            ...item,
            user_target_id: target?.user_target_id || 0,
            target_month: target?.target_month || "",
            target_value: target?.target_value || 0,
            child_users: parsedChildren.map((child) => ({
              user_id: child.user_id,
              user_name: userNameMap.get(child.user_id) || "",
            })),
            roles: parsedRoles,
          };
        },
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

  getUsersByRoleId: async (region_id, branch_id, roles) => {
    try {
      const params = [];

      let getQuery = `SELECT
                      u.id,
                      u.user_id,
                      u.user_name,
                      u.view_user_id,
                      u.roles
                    FROM users AS u
                    LEFT JOIN branches AS b ON
                      b.id = u.branch_id
                      AND b.is_active = 1
                    LEFT JOIN region AS r ON
                      r.id = b.region_id
                      AND r.is_active = 1
                    WHERE  u.is_active = 1 `;

      if (region_id) {
        getQuery += ` AND r.id = ?`;
        params.push(region_id);
      }

      if (branch_id) {
        getQuery += ` AND b.id = ?`;
        params.push(branch_id);
      }

      // Multiple roles filter
      if (roles && Array.isArray(roles) && roles.length > 0) {
        const roleConditions = roles.map(
          () => `JSON_CONTAINS(u.roles, JSON_OBJECT('role_id', ?))`,
        );

        getQuery += ` AND (${roleConditions.join(" OR ")})`;

        roles.forEach((role) => params.push(role));
      }

      const [users] = await pool.query(getQuery, params);

      // Parse roles for every user
      return users.map((user) => ({
        ...user,
        roles: user.roles ? JSON.parse(user.roles) : [],
      }));
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateUser: async (
    id,
    user_id,
    view_user_id,
    branch_id,
    user_name,
    phone,
    profile_image,
    password,
    users,
    roles,
    target_start,
    target_end,
    target_value,
    is_active,
  ) => {
    try {
      let affectedRows = 0;
      const [isIdExists] = await pool.query(
        `SELECT id FROM users WHERE id = ?`,
        [id],
      );
      if (isIdExists.length <= 0) {
        throw new Error("Invalid Id");
      }

      const updateQuery = `UPDATE users SET view_user_id = ?, branch_id = ?, user_name = ?, phone = ?, profile_image = ?, password = ?, child_users = ?, roles = ?, is_active = ? WHERE id = ?`;
      const values = [
        view_user_id,
        branch_id,
        user_name,
        phone,
        profile_image,
        password,
        JSON.stringify(users),
        JSON.stringify(roles),
        is_active,
        id,
      ];
      const [result] = await pool.query(updateQuery, values);
      affectedRows += result.affectedRows;

      const [isTargetExists] = await pool.query(
        `SELECT * FROM user_target_master WHERE target_month = CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')) AND user_id = ?`,
        [target_start, target_end, user_id],
      );

      if (isTargetExists.length > 0) {
        const [updateTarget] = await pool.query(
          `UPDATE user_target_master SET target_value = ? WHERE target_month = CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')) AND user_id = ?`,
          [target_value, target_start, target_end, user_id],
        );
        affectedRows += updateTarget.affectedRows;
      } else {
        const [insertTarget] = await pool.query(
          `INSERT INTO user_target_master(user_id, target_month, target_value) VALUES(?, CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')), ?)`,
          [user_id, target_start, target_end, target_value],
        );
        affectedRows += insertTarget.affectedRows;
      }

      if (users.length > 0) {
        const [deleteDownline] = await pool.query(
          `DELETE FROM users_downline WHERE parent_id = ?`,
          [user_id],
        );
        affectedRows += deleteDownline.affectedRows;

        for (const child of users) {
          // Check if child user exists
          const [childExists] = await pool.query(
            `SELECT id FROM users WHERE user_id = ?`,
            [child.user_id],
          );

          if (childExists.length === 0) {
            // Create child user if doesn't exist
            await pool.query(
              `INSERT INTO users(user_id, user_name, phone, profile_image, password, roles) VALUES(?, ?, ?, ?, ?, ?)`,
              [child.user_id, child.user_name, "", "", "", "[]"],
            );
            affectedRows += 1;
          }

          // Create parent-child relationship
          await pool.query(
            `INSERT INTO users_downline(user_id, parent_id) VALUES(?, ?)`,
            [child.user_id, user_id],
          );
          affectedRows += 1;
        }
      } else if (users.length === 0) {
        const [deleteDownline] = await pool.query(
          `DELETE FROM users_downline WHERE parent_id = ?`,
          [user_id],
        );
        affectedRows += deleteDownline.affectedRows;
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  setTarget: async (user_ids, target_start, target_end, target_value) => {
    try {
      let affectedRows = 0;
      if (user_ids.length > 0 && Array.isArray(user_ids)) {
        await Promise.all(
          user_ids.map(async (item) => {
            const [isTargetExists] = await pool.query(
              `SELECT * FROM user_target_master WHERE target_month = CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')) AND user_id = ?`,
              [target_start, target_end, item.user_id],
            );

            if (isTargetExists.length > 0) {
              const [updateTarget] = await pool.query(
                `UPDATE user_target_master SET target_value = ? WHERE target_month = CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')) AND user_id = ?`,
                [target_value, target_start, target_end, item.user_id],
              );
              affectedRows += updateTarget.affectedRows;
            } else {
              const [insertTarget] = await pool.query(
                `INSERT INTO user_target_master(user_id, target_month, target_value) VALUES(?, CONCAT(DATE_FORMAT(?, '%b %Y'), ' - ', DATE_FORMAT(?, '%b %Y')), ?)`,
                [item.user_id, target_start, target_end, target_value],
              );
              affectedRows += insertTarget.affectedRows;
            }
          }),
        );
      }

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getAllDownlines: async (parent_id) => {
    try {
      const downline = new Map();
      const queue = [{ userId: parent_id, level: 0 }];
      const MAX_DEPTH = 20;
      const BATCH_SIZE = 50;

      // If you want to include the root user in results, uncomment:
      const [getRootUser] = await pool.query(
        `SELECT user_id, view_user_id,  user_name FROM users WHERE user_id = ? and is_active = 1 `,
        parent_id,
      );

      if (getRootUser.length === 0) {
        return [];
      }

      downline.set(parent_id, {
        user_id: parent_id,
        view_user_id: getRootUser[0]?.view_user_id || "",
        user_name: getRootUser[0]?.user_name || "",
        parent_id: null,
        level: 0,
      });

      let processedCount = 0;

      while (queue.length > 0 && processedCount < 1000) {
        const batch = [];

        while (batch.length < BATCH_SIZE && queue.length > 0) {
          const item = queue.shift();
          batch.push(item);
        }

        if (batch.length === 0) break;

        const placeholders = batch.map(() => "?").join(",");
        const parentIds = batch.map((item) => item.userId);

        const [children] = await pool.query(
          `SELECT d.user_id, u.user_name,u.view_user_id, d.parent_id, d.created_at FROM users_downline AS d INNER JOIN users AS u ON d.user_id = u.user_id and u.is_active = 1  WHERE d.parent_id IN (${placeholders})`,
          parentIds,
        );

        for (const child of children) {
          if (!downline.has(child.user_id)) {
            const parentLevel =
              batch.find((p) => p.userId === child.parent_id)?.level || 0;
            const level = parentLevel + 1;

            if (level <= MAX_DEPTH) {
              downline.set(child.user_id, {
                user_id: child.user_id,
                view_user_id: child.view_user_id,
                user_name: child.user_name,
                parent_id: child.parent_id,
                level: level,
              });

              queue.push({
                userId: child.user_id,
                level: level,
              });
            }
          }
        }

        processedCount += batch.length;
      }

      return Array.from(downline.values());
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getMultiUsers: async (user_ids) => {
    try {
      const allDownlines = [];
      const seenUserIds = new Set();

      if (user_ids && Array.isArray(user_ids)) {
        for (const id of user_ids) {
          const downlines = await UserModel.getAllDownlines(id);
          downlines.forEach((user) => {
            if (!seenUserIds.has(user.user_id)) {
              seenUserIds.add(user.user_id);
              allDownlines.push(user);
            }
          });
        }
      }

      return allDownlines;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getAllUpline: async (user_id) => {
    try {
      const upline = new Map();
      const queue = [{ userId: user_id, level: 0 }];
      const MAX_DEPTH = 20;

      // Add the starting user
      const [startingUser] = await pool.query(
        `SELECT user_id, user_name FROM users WHERE user_id = ?`,
        [user_id],
      );

      upline.set(user_id, {
        user_id: user_id,
        user_name: startingUser[0]?.user_name || "",
        parent_id: null, // Will be filled later
        level: 0,
        isStartingUser: true,
      });

      let processedCount = 0;

      while (queue.length > 0 && processedCount < 1000) {
        const current = queue.shift();

        // Find this user's parent(s)
        const [parents] = await pool.query(
          `SELECT d.parent_id, u.user_name 
         FROM users_downline AS d 
         INNER JOIN users AS u ON d.parent_id = u.user_id 
         WHERE d.user_id = ?`,
          [current.userId],
        );

        for (const parent of parents) {
          if (parent.parent_id && !upline.has(parent.parent_id)) {
            const level = current.level + 1;

            if (level <= MAX_DEPTH) {
              upline.set(parent.parent_id, {
                user_id: parent.parent_id,
                user_name: parent.user_name,
                parent_id: null, // Will find grandparent in next iteration
                level: level,
                child_id: current.userId, // Who they directly referred
              });

              // Continue finding this parent's parent
              queue.push({
                userId: parent.parent_id,
                level: level,
              });
            }
          }
        }

        processedCount++;
      }

      return Array.from(upline.values()).sort((a, b) => a.level - b.level);
    } catch (error) {
      throw new Error(error.message);
    }
  },

  checkUserExists: async (email) => {
    try {
      const [isUserExists] = await pool.query(
        `SELECT id FROM customers WHERE email = ?`,
        [email],
      );

      if (isUserExists.length <= 0) {
        return {
          data: false,
          message: "User does not exist in crm",
        };
      }

      const [user] = await pool.query(
        `SELECT
          pm.total_amount,
          IFNULL(SUM(pt.amount), 0) AS paid_amount
       FROM customers AS c
       INNER JOIN payment_master AS pm 
          ON c.lead_id = pm.lead_id
       LEFT JOIN payment_trans AS pt 
          ON pm.id = pt.payment_master_id 
          AND pt.payment_status = 'Verified'
       WHERE c.email = ?
       GROUP BY pm.total_amount`,
        [email],
      );

      if (user.length === 0) {
        return {
          data: false,
          message: "User exists in crm but no payment record found",
        };
      }

      const totalAmount = Number(user[0].total_amount || 0);
      const paidAmount = Number(user[0].paid_amount || 0);

      if (totalAmount === paidAmount) {
        return {
          data: true,
          message: "User exists in crm and has paid full amount",
        };
      }

      return {
        data: false,
        message: "User exists in crm but has not paid full amount",
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getHRUsers: async (name, user_id, role, branch_id, region_id) => {
    try {
      const queryParams = [];
      let query = `SELECT
                      u.id,
                      u.user_name,
                      u.view_user_id,
                      u.user_id,
                      u.branch_id,
                      b.name AS branch_name,
                      b.region_id,
                      r.name AS region_name
                  FROM
                      users AS u
                  LEFT JOIN branches AS b ON
                  	u.branch_id = b.id
                  LEFT JOIN region AS r ON
                  	r.id = b.region_id
                  WHERE
                      u.is_active = 1`;

      if (name) {
        query += ` AND u.user_name LIKE ?`;
        queryParams.push(`%${name}%`);
      }

      if (user_id) {
        query += ` AND u.user_id = ?`;
        queryParams.push(user_id);
      }

      if (role) {
        query += `
    AND JSON_SEARCH(
      u.roles,
      'one',
      ? COLLATE utf8mb4_general_ci,
      NULL,
      '$[*].role_name'
    ) IS NOT NULL
  `;

        queryParams.push(role);
      }

      if (branch_id) {
        query += ` AND u.branch_id = ?`;
        queryParams.push(branch_id);
      }

      if (region_id) {
        query += ` AND r.id = ?`;
        queryParams.push(region_id);
      }

      query += ` ORDER BY u.user_name ASC`;

      const [users] = await pool.query(query, queryParams);

      const formattedResult = users.map((user) => {
        return {
          id: user.id,
          user_id: user.user_id,
          view_user_id: user.view_user_id,
          user_name: user.user_name,
          role_name: role || "User",
          branch_id: user.branch_id,
          branch_name: user.branch_name,
          region_id: user.region_id,
          region_name: user.region_name,
        };
      });

      return {
        data: formattedResult,
        total: formattedResult.length,
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  assignBranchManager: async (
    branch_id,
    regional_manager_id,
    branch_manager_id,
  ) => {
    try {
      let query = `
        INSERT INTO branch_managers(
          branch_id,
          regional_manager_id,
          branch_manager_id
        )
        VALUES(?, ?, ?)`;

      await pool.query(query, [
        branch_id,
        regional_manager_id,
        branch_manager_id,
      ]);

      return {
        message: "Branch manager assigned successfully",
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateBranchManager: async (
    branch_id,
    regional_manager_id,
    branch_manager_id,
  ) => {
    try {
      let query = `
        UPDATE branch_managers
        SET regional_manager_id = ?, branch_manager_id = ?
        WHERE branch_id = ?`;

      await pool.query(query, [
        regional_manager_id,
        branch_manager_id,
        branch_id,
      ]);

      return {
        message: "Branch manager updated successfully",
      };
    } catch (error) {
      throw new Error(error.message);
    }
  },

  getBranchManagers: async (branch_id) => {
    try {
      const params = [];
      let query = `
        SELECT
            b.id AS branch_id,
            b.name AS branch_name,
            b.region_id,
            r.name AS region_name,
            bm.regional_manager_id,
            ru.user_name AS regional_manager_name,
            ru.view_user_id as regional_manager_view_user_id,
            bm.branch_manager_id,
            bu.user_name AS branch_manager_name,
            bu.view_user_id as branch_manager_view_user_id,
            bm.id
        FROM
            branches AS b
        INNER JOIN region AS r ON
          r.id = b.region_id
        LEFT JOIN branch_managers AS bm ON
          bm.branch_id = b.id
        LEFT JOIN users AS ru ON
          ru.user_id = bm.regional_manager_id
        LEFT JOIN users AS bu ON
          bu.user_id = bm.branch_manager_id
        WHERE b.is_active = 1`;

      if (branch_id) {
        query += ` AND b.id = ?`;
        params.push(branch_id);
      }

      query += ` ORDER BY r.name ASC, b.name ASC`;

      const [users] = await pool.query(query, params);

      return users;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  addRegion: async (region_name) => {
    try {
      let affectedRows = 0;
      const [isUserIdExists] = await pool.query(
        `SELECT name FROM region WHERE name = ? `,
        [region_name],
      );
      if (isUserIdExists.length > 0) {
        throw new Error("Region already exists");
      }

      const [insertTarget] = await pool.query(
        `INSERT INTO region(name) VALUES(?)`,
        [region_name],
      );
      affectedRows += insertTarget.affectedRows;

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateRegion: async (region_id, region_name) => {
    try {
      let affectedRows = 0;

      const [isRegionExists] = await pool.query(
        `SELECT id FROM region WHERE name = ? AND id != ?`,
        [region_name, region_id],
      );

      if (isRegionExists.length > 0) {
        throw new Error("Region already exists");
      }

      const [updateTarget] = await pool.query(
        `UPDATE region SET name = ? WHERE id = ?`,
        [region_name, region_id],
      );

      affectedRows += updateTarget.affectedRows;

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  addBranches: async (region_id, branch_name) => {
    try {
      let affectedRows = 0;
      const [isUserIdExists] = await pool.query(
        `SELECT region_id FROM branches WHERE region_id = ? and name = ?  `,
        [region_id, branch_name],
      );
      if (isUserIdExists.length > 0) {
        throw new Error("Branch  already exists in this region");
      }
      const [insertTarget] = await pool.query(
        `INSERT INTO branches(region_id, name) VALUES(?, ?)`,
        [region_id, branch_name],
      );
      affectedRows += insertTarget.affectedRows;

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },

  updateBranches: async (branch_id, region_id, branch_name) => {
    try {
      let affectedRows = 0;

      const [isBranchExists] = await pool.query(
        `SELECT id FROM branches
       WHERE region_id = ? AND name = ? AND id != ?`,
        [region_id, branch_name, branch_id],
      );

      if (isBranchExists.length > 0) {
        throw new Error("Branch already exists in this region");
      }

      const [updateTarget] = await pool.query(
        `UPDATE branches
       SET region_id = ?, name = ?
       WHERE id = ?`,
        [region_id, branch_name, branch_id],
      );

      affectedRows += updateTarget.affectedRows;

      return affectedRows;
    } catch (error) {
      throw new Error(error.message);
    }
  },
};

module.exports = UserModel;
