
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const db = require("../config/db");
const logAdminAction = require("../utils/adminAuditLogger");

// All admin routes require authentication and admin role
router.use(verifyToken, adminMiddleware);

// Validate query parameters and pagination consistently.
const readQueryText = (req, key, maxLength = 200) => {
  const value = req.query[key];

  if (value === undefined) return "";
  if (typeof value !== "string") return null;

  const normalized = value.trim();
  return normalized.length > maxLength ? null : normalized;
};

const readPagination = (req, maxLimit = 100) => {
  const rawPage = req.query.page;
  const rawLimit = req.query.limit;

  if (
    (rawPage !== undefined &&
      (typeof rawPage !== "string" || !/^\d+$/.test(rawPage))) ||
    (rawLimit !== undefined &&
      (typeof rawLimit !== "string" || !/^\d+$/.test(rawLimit)))
  ) return null;

  const page = rawPage === undefined ? 1 : Number(rawPage);
  const requestedLimit = rawLimit === undefined ? 10 : Number(rawLimit);

  if (
    !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
    !Number.isSafeInteger(requestedLimit) || requestedLimit < 1
  ) return null;

  const limit = Math.min(maxLimit, requestedLimit);
  const offset = (page - 1) * limit;

  if (!Number.isSafeInteger(offset)) return null;

  return { page, limit, offset };
};



// ======================================
// 1. GET ADMIN DASHBOARD STATISTICS
// ======================================
router.get("/stats", async (req, res) => {
  try {
    const [users] = await db.query(
      "SELECT COUNT(*) AS total FROM users WHERE status != 'deleted'"
    );

    const [videos] = await db.query(
      "SELECT COUNT(*) AS total FROM videos"
    );

    const [comments] = await db.query(
      "SELECT COUNT(*) AS total FROM comments WHERE is_deleted = 0"
    );

    const [reports] = await db.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'reviewed' THEN 1 ELSE 0 END) AS reviewed,
        SUM(CASE WHEN status = 'dismissed' THEN 1 ELSE 0 END) AS dismissed,
        SUM(CASE WHEN status = 'action_taken' THEN 1 ELSE 0 END) AS action_taken
      FROM comment_reports
    `);

    const [downloads] = await db.query(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed
      FROM downloads
    `);

    const [subscriptions] = await db.query(`
      SELECT
        COUNT(*) AS total,
        SUM(
          CASE
            WHEN status = 'active'
              AND start_date <= NOW()
              AND (end_date IS NULL OR end_date > NOW())
            THEN 1 ELSE 0
          END
        ) AS active,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(
          CASE
            WHEN status = 'expired'
              OR (
                status = 'active'
                AND end_date IS NOT NULL
                AND end_date <= NOW()
              )
            THEN 1 ELSE 0
          END
        ) AS expired,
        SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) AS cancelled
      FROM subscriptions
    `);

    const [subscriptionPlans] = await db.query(`
      SELECT
        p.id AS planId,
        p.name AS planName,
        p.price AS planPrice,
        COUNT(s.id) AS totalSubscriptions,
        SUM(
          CASE
            WHEN s.status = 'active'
              AND s.start_date <= NOW()
              AND (s.end_date IS NULL OR s.end_date > NOW())
            THEN 1 ELSE 0
          END
        ) AS activeSubscriptions
      FROM plans p
      LEFT JOIN subscriptions s ON s.plan_id = p.id
      GROUP BY p.id, p.name, p.price
      ORDER BY p.price ASC, p.id ASC
    `);

    const [monthlySubscriptionTrend] = await db.query(`
      SELECT
        DATE_FORMAT(created_at, '%Y-%m') AS month,
        COUNT(*) AS total
      FROM subscriptions
      WHERE created_at >= DATE_SUB(
        DATE_FORMAT(CURDATE(), '%Y-%m-01'),
        INTERVAL 5 MONTH
      )
      GROUP BY DATE_FORMAT(created_at, '%Y-%m')
      ORDER BY month ASC
    `);

    res.json({
      success: true,
      stats: {
        totalUsers: Number(users[0].total) || 0,
        totalVideos: Number(videos[0].total) || 0,
        totalComments: Number(comments[0].total) || 0,

        totalReports: Number(reports[0].total) || 0,
        pendingReports: Number(reports[0].pending) || 0,
        reviewedReports: Number(reports[0].reviewed) || 0,
        dismissedReports: Number(reports[0].dismissed) || 0,
        actionTakenReports: Number(reports[0].action_taken) || 0,

        totalDownloads: Number(downloads[0].total) || 0,
        completedDownloads: Number(downloads[0].completed) || 0,
        failedDownloads: Number(downloads[0].failed) || 0,

        totalSubscriptions: Number(subscriptions[0].total) || 0,
        activeSubscriptions: Number(subscriptions[0].active) || 0,
        pendingSubscriptions: Number(subscriptions[0].pending) || 0,
        expiredSubscriptions: Number(subscriptions[0].expired) || 0,
        cancelledSubscriptions: Number(subscriptions[0].cancelled) || 0,
        subscriptionPlans: subscriptionPlans.map((plan) => ({
          ...plan,
          planPrice: Number(plan.planPrice) || 0,
          totalSubscriptions: Number(plan.totalSubscriptions) || 0,
          activeSubscriptions: Number(plan.activeSubscriptions) || 0
        })),
        monthlySubscriptionTrend: monthlySubscriptionTrend.map((item) => ({
          month: item.month,
          total: Number(item.total) || 0
        }))
      }
    });

  } catch (error) {
    console.error("Admin dashboard stats error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to load dashboard statistics"
    });
  }
});

// ======================================
// 2. GET ACTIVE USERS / SEARCH USERS
// ======================================
router.get("/users", async (req, res) => {
  try {
    const search = readQueryText(req, "search");

    if (search === null) {
      return res.status(400).json({
        success: false,
        message: "Invalid search parameter."
      });
    }
    const pagination = readPagination(req, 100);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters."
      });
    }

    const { page, limit, offset } = pagination;

    let where = "WHERE status != 'deleted'";
    let values = [];

    if (search) {
      where += " AND (username LIKE ? OR email LIKE ?)";
      values = [`%${search}%`, `%${search}%`];
    }

    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total FROM users ${where}`,
      values
    );

    const [users] = await db.execute(
      `SELECT id, username, email, profile_picture, location,
              preferred_language, role, status
       FROM users
       ${where}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );

    const total = Number(countRows[0].total) || 0;

    res.json({
      success: true,
      count: users.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      users
    });

  } catch (error) {
    console.error("Admin users error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load users."
    });
  }
});

// ======================================
// 3. GET DELETED USERS
// ======================================
router.get("/users/deleted", async (req, res) => {
  try {
    const search = readQueryText(req, "search");

    if (search === null) {
      return res.status(400).json({
        success: false,
        message: "Invalid search parameter."
      });
    }
    const pagination = readPagination(req, 100);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters."
      });
    }

    const { page, limit, offset } = pagination;

    let where = "WHERE status = 'deleted'";
    let values = [];

    if (search) {
      where += " AND (username LIKE ? OR email LIKE ?)";
      values = [`%${search}%`, `%${search}%`];
    }

    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total FROM users ${where}`,
      values
    );

    const [users] = await db.execute(
      `SELECT id, username, email, profile_picture, location,
              preferred_language, role, status
       FROM users
       ${where}
       ORDER BY id DESC
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );

    const total = Number(countRows[0].total) || 0;

    res.json({
      success: true,
      count: users.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      users
    });

  } catch (error) {
    console.error("Deleted users error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load deleted users."
    });
  }
});

// ======================================
// 4. BLOCK USER
// ======================================
router.put("/users/:id/block", async (req, res) => {
  let connection;

  try {
    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    if (Number(req.user.id) === userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot block your own account."
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [result] = await connection.execute(
      `UPDATE users
       SET status = 'blocked'
       WHERE id = ? AND role != 'admin' AND status != 'deleted'`,
      [userId]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "User not found or cannot be blocked."
      });
    }

    await logAdminAction(connection, req, {
      action: "USER_BLOCKED",
      targetType: "user",
      targetId: userId,
      details: { new_status: "blocked" }
    });

    await connection.commit();

    res.json({
      success: true,
      message: "User blocked successfully."
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Block user error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to block user."
    });
  } finally {
    if (connection) connection.release();
  }
});

// ======================================
// 5. UNBLOCK USER
// ======================================
router.put("/users/:id/unblock", async (req, res) => {
  let connection;

  try {
    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [result] = await connection.execute(
      `UPDATE users
       SET status = 'active'
       WHERE id = ? AND role != 'admin' AND status = 'blocked'`,
      [userId]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "User not found or cannot be unblocked."
      });
    }

    await logAdminAction(connection, req, {
      action: "USER_UNBLOCKED",
      targetType: "user",
      targetId: userId,
      details: { new_status: "active" }
    });

    await connection.commit();

    res.json({
      success: true,
      message: "User unblocked successfully."
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Unblock user error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to unblock user."
    });
  } finally {
    if (connection) connection.release();
  }
});

// ======================================
// 6. SOFT DELETE USER
// ======================================
router.delete("/users/:id", async (req, res) => {
  let connection;

  try {
    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    if (Number(req.user.id) === userId) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own account."
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [existingUsers] = await connection.execute(
      "SELECT id, role, status FROM users WHERE id = ? FOR UPDATE",
      [userId]
    );

    if (
      existingUsers.length === 0 ||
      existingUsers[0].status === "deleted"
    ) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (existingUsers[0].role === "admin") {
      await connection.rollback();

      return res.status(403).json({
        success: false,
        message: "Admin accounts cannot be deleted here."
      });
    }

    await connection.execute(
      "UPDATE users SET status = 'deleted' WHERE id = ?",
      [userId]
    );

    await logAdminAction(connection, req, {
      action: "USER_DELETED",
      targetType: "user",
      targetId: userId,
      details: { previous_status: existingUsers[0].status, new_status: "deleted" }
    });

    await connection.commit();

    res.json({
      success: true,
      message: "User account deleted successfully."
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Soft delete user error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete user."
    });
  } finally {
    if (connection) connection.release();
  }
});

// ======================================
// 7. RESTORE DELETED USER
// ======================================
router.put("/users/:id/restore", async (req, res) => {
  let connection;

  try {
    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [result] = await connection.execute(
      `UPDATE users
       SET status = 'active'
       WHERE id = ? AND status = 'deleted' AND role != 'admin'`,
      [userId]
    );

    if (result.affectedRows === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Deleted user not found or cannot be restored."
      });
    }

    await logAdminAction(connection, req, {
      action: "USER_RESTORED",
      targetType: "user",
      targetId: userId,
      details: { new_status: "active" }
    });

    await connection.commit();

    res.json({
      success: true,
      message: "User restored successfully."
    });

  } catch (error) {
    if (connection) await connection.rollback();

    console.error("Restore user error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to restore user."
    });
  } finally {
    if (connection) connection.release();
  }
});

// ======================================
// 8. GET ALL USERS ACTIVITY SUMMARY
// ======================================
router.get("/activity", async (req, res) => {
  try {
    const search = readQueryText(req, "search");
    const pagination = readPagination(req, 50);

    if (search === null || !pagination) {
      return res.status(400).json({
        success: false,
        message: "Invalid search or pagination parameters."
      });
    }

    const searchTerm = `%${search}%`;
    const where = search
      ? `WHERE (
          u.username LIKE ?
          OR u.email LIKE ?
          OR CAST(u.id AS CHAR) LIKE ?
        )`
      : "";
    const searchParams = search ? [searchTerm, searchTerm, searchTerm] : [];

    const [countRows] = await db.query(
      `SELECT COUNT(*) AS total FROM users u ${where}`,
      searchParams
    );

    const total = Number(countRows[0]?.total) || 0;
    const totalPages = Math.ceil(total / pagination.limit);

    // Global summary is intentionally independent of the current page/search.
    const [summaryRows] = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM users) AS total_users,
        COUNT(*) AS total_attempts,
        COALESCE(SUM(CASE WHEN login_status = 'success' THEN 1 ELSE 0 END), 0)
          AS successful_logins,
        COALESCE(SUM(CASE WHEN login_status = 'failed' THEN 1 ELSE 0 END), 0)
          AS failed_logins
      FROM login_history
    `);

    const summaryRow = summaryRows[0] || {};

    const [users] = await db.query(
      `SELECT
        u.id,
        u.username,
        u.email,
        u.role,
        u.status,
        u.created_at AS registration_date,
        COALESCE(lh.total_login_attempts, 0) AS total_login_attempts,
        COALESCE(lh.successful_logins, 0) AS successful_logins,
        COALESCE(lh.failed_logins, 0) AS failed_logins,
        lh.last_login
       FROM users u
       LEFT JOIN (
         SELECT
           user_id,
           COUNT(*) AS total_login_attempts,
           SUM(CASE WHEN login_status = 'success' THEN 1 ELSE 0 END)
             AS successful_logins,
           SUM(CASE WHEN login_status = 'failed' THEN 1 ELSE 0 END)
             AS failed_logins,
           MAX(CASE WHEN login_status = 'success' THEN created_at ELSE NULL END)
             AS last_login
         FROM login_history
         GROUP BY user_id
       ) lh ON lh.user_id = u.id
       ${where}
       ORDER BY u.id DESC
       LIMIT ? OFFSET ?`,
      [...searchParams, pagination.limit, pagination.offset]
    );

    res.json({
      success: true,
      count: users.length,
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages,
      summary: {
        totalUsers: Number(summaryRow.total_users) || 0,
        totalAttempts: Number(summaryRow.total_attempts) || 0,
        successful: Number(summaryRow.successful_logins) || 0,
        failed: Number(summaryRow.failed_logins) || 0
      },
      users
    });
  } catch (error) {
    console.error("User activity summary error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load user activity."
    });
  }
});

// ======================================
// 9. GET INDIVIDUAL USER LOGIN HISTORY
// ======================================
router.get("/activity/:id", async (req, res) => {
  try {
    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    const [users] = await db.execute(
      `SELECT
        id,
        username,
        email,
        created_at AS registration_date
       FROM users
       WHERE id = ?`,
      [userId]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    const [history] = await db.execute(
      `SELECT
        id,
        ip_address,
        browser,
        operating_system,
        device_type,
        location,
        login_status,
        created_at
       FROM login_history
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 100`,
      [userId]
    );

    res.json({
      success: true,
      user: users[0],
      totalRecords: history.length,
      history
    });

  } catch (error) {
    console.error("User login history error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load login history."
    });
  }
});


// ======================================
// 10. GET ADMIN AUDIT LOGS
// ======================================
router.get("/audit-logs", async (req, res) => {
  try {
    const search = readQueryText(req, "search");
    const action = readQueryText(req, "action", 80);
    const targetType = readQueryText(req, "targetType", 50);
    const startDate = readQueryText(req, "startDate", 10);
    const endDate = readQueryText(req, "endDate", 10);

    if (
      search === null || action === null || targetType === null ||
      startDate === null || endDate === null
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid audit log filter parameters."
      });
    }

    const isValidDate = (value) => {
      if (!value) return true;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
    };

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date. Use YYYY-MM-DD format."
      });
    }

    if (startDate && endDate && startDate > endDate) {
      return res.status(400).json({
        success: false,
        message: "Start date cannot be after end date."
      });
    }


    const pagination = readPagination(req, 50);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters."
      });
    }

    const { page, limit, offset } = pagination;

    const conditions = [];
    const params = [];

    if (search) {
      conditions.push(`(
        u.username LIKE ?
        OR u.email LIKE ?
        OR al.action LIKE ?
        OR al.target_type LIKE ?
        OR CAST(al.target_id AS CHAR) LIKE ?
        OR al.ip_address LIKE ?
      )`);

      const searchValue = `%${search}%`;
      params.push(
        searchValue,
        searchValue,
        searchValue,
        searchValue,
        searchValue,
        searchValue
      );
    }

    if (action) {
      conditions.push("al.action = ?");
      params.push(action);
    }

    if (targetType) {
      conditions.push("al.target_type = ?");
      params.push(targetType);
    }

    if (startDate) {
      conditions.push("al.created_at >= ?");
      params.push(startDate);
    }

    if (endDate) {
      conditions.push("al.created_at < DATE_ADD(?, INTERVAL 1 DAY)");
      params.push(endDate);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total
       FROM admin_audit_logs al
       LEFT JOIN users u ON u.id = al.admin_id
       ${whereClause}`,
      params
    );

    const [logs] = await db.execute(
      `SELECT
        al.id,
        al.admin_id,
        COALESCE(u.username, 'Deleted Admin') AS admin_name,
        al.action,
        al.target_type,
        al.target_id,
        al.details,
        al.ip_address,
        al.user_agent,
        al.created_at
       FROM admin_audit_logs al
       LEFT JOIN users u ON u.id = al.admin_id
       ${whereClause}
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const total = Number(countRows[0].total);

    res.json({
      success: true,
      count: logs.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      logs
    });

  } catch (error) {
    console.error("Admin audit logs error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to fetch admin audit logs."
    });
  }
});


// ======================================
// 11. EXPORT ADMIN AUDIT LOGS AS CSV
// ======================================
router.get("/audit-logs/export", async (req, res) => {
  try {
    const search = readQueryText(req, "search");
    const action = readQueryText(req, "action", 80);
    const targetType = readQueryText(req, "targetType", 50);
    const startDate = readQueryText(req, "startDate", 10);
    const endDate = readQueryText(req, "endDate", 10);

    if (
      search === null || action === null || targetType === null ||
      startDate === null || endDate === null
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid audit log filter parameters."
      });
    }

    const isValidDate = (value) => {
      if (!value) return true;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value;
    };

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      return res.status(400).json({
        success: false,
        message: "Invalid date. Use YYYY-MM-DD format."
      });
    }

    if (startDate && endDate && startDate > endDate) {
      return res.status(400).json({
        success: false,
        message: "Start date cannot be after end date."
      });
    }


    const conditions = [];
    const params = [];

    if (search) {
      conditions.push(`(
        u.username LIKE ?
        OR u.email LIKE ?
        OR al.action LIKE ?
        OR al.target_type LIKE ?
        OR CAST(al.target_id AS CHAR) LIKE ?
        OR al.ip_address LIKE ?
      )`);

      const searchValue = `%${search}%`;
      params.push(
        searchValue,
        searchValue,
        searchValue,
        searchValue,
        searchValue,
        searchValue
      );
    }

    if (action) {
      conditions.push("al.action = ?");
      params.push(action);
    }

    if (targetType) {
      conditions.push("al.target_type = ?");
      params.push(targetType);
    }

    if (startDate) {
      conditions.push("al.created_at >= ?");
      params.push(startDate);
    }

    if (endDate) {
      conditions.push("al.created_at < DATE_ADD(?, INTERVAL 1 DAY)");
      params.push(endDate);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const [logs] = await db.execute(
      `SELECT
        al.id,
        al.admin_id,
        COALESCE(u.username, 'Deleted Admin') AS admin_name,
        al.action,
        al.target_type,
        al.target_id,
        al.details,
        al.ip_address,
        al.user_agent,
        al.created_at
       FROM admin_audit_logs al
       LEFT JOIN users u ON u.id = al.admin_id
       ${whereClause}
       ORDER BY al.created_at DESC, al.id DESC
       LIMIT 10001`,
      params
    );

    const MAX_EXPORT_RECORDS = 10000;

    if (logs.length > MAX_EXPORT_RECORDS) {
      return res.status(400).json({
        success: false,
        message: "Export contains more than 10,000 records. Please narrow your date range or add filters."
      });
    }

    const escapeCsv = (value) => {
      let text = "";

      if (value === null || value === undefined) {
        text = "";
      } else if (typeof value === "object") {
        text = JSON.stringify(value);
      } else {
        text = String(value);
      }

      // Prevent spreadsheet formula injection.
      if (/^[\s]*[=+\-@]/.test(text)) {
        text = "'" + text;
      }

      return `"${text.replace(/"/g, '""')}"`;
    };

    const headers = [
      "ID",
      "Admin",
      "Admin ID",
      "Action",
      "Target Type",
      "Target ID",
      "Details",
      "IP Address",
      "User Agent",
      "Date & Time"
    ];

    const rows = logs.map((log) => [
      log.id,
      log.admin_name,
      log.admin_id,
      log.action,
      log.target_type,
      log.target_id,
      log.details,
      log.ip_address,
      log.user_agent,
      log.created_at
    ]);

    const csv = [
      headers.map(escapeCsv).join(","),
      ...rows.map((row) => row.map(escapeCsv).join(","))
    ].join("\r\n");

    const filename = `yourtube-admin-audit-logs-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );

    // UTF-8 BOM helps spreadsheet applications display special characters.
    res.status(200).send("\uFEFF" + csv);

  } catch (error) {
    console.error("Admin audit CSV export error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to export admin audit logs."
    });
  }
});


// Admin Video Analytics
router.get("/video-analytics", async (req, res) => {
  try {
    const [
      [statusRows],
      [categoryRows],
      [topVideos],
      [watchSummary],
      [monthlyUploads],
      [accessLevels]
    ] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*) AS total,
          SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
          SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft,
          SUM(CASE WHEN status = 'archived' THEN 1 ELSE 0 END) AS archived
        FROM videos
      `),

      db.query(`
        SELECT
          COALESCE(c.name, 'Uncategorized') AS categoryName,
          COUNT(v.id) AS totalVideos,
          SUM(CASE WHEN v.status = 'published' THEN 1 ELSE 0 END) AS publishedVideos
        FROM videos v
        LEFT JOIN categories c ON c.id = v.category_id
        GROUP BY c.id, c.name
        ORDER BY totalVideos DESC, categoryName ASC
      `),

      db.query(`
        SELECT
          v.id,
          v.title,
          v.status,
          COUNT(wh.id) AS watchHistoryRecords,
          COUNT(DISTINCT wh.user_id) AS uniqueViewers,
          SUM(CASE WHEN wh.completed = 1 THEN 1 ELSE 0 END) AS completedRecords
        FROM videos v
        LEFT JOIN watch_history wh ON wh.video_id = v.id
        GROUP BY v.id, v.title, v.status
        ORDER BY watchHistoryRecords DESC, v.id DESC
        LIMIT 10
      `),

      db.query(`
        SELECT
          COUNT(*) AS totalRecords,
          COUNT(DISTINCT user_id) AS uniqueViewers,
          SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) AS completed,
          SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END) AS incomplete
        FROM watch_history
      `),

      db.query(`
        SELECT
          DATE_FORMAT(created_at, '%Y-%m') AS month,
          COUNT(*) AS totalUploads,
          SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS publishedUploads
        FROM videos
        WHERE created_at >= DATE_SUB(
          DATE_FORMAT(CURDATE(), '%Y-%m-01'),
          INTERVAL 5 MONTH
        )
        GROUP BY DATE_FORMAT(created_at, '%Y-%m')
        ORDER BY month ASC
      `),

      db.query(`
        SELECT
          access_level AS accessLevel,
          COUNT(*) AS totalVideos
        FROM videos
        GROUP BY access_level
        ORDER BY FIELD(access_level, 'Free', 'Bronze', 'Silver', 'Gold')
      `)
    ]);

    const status = statusRows[0] || {};
    const watching = watchSummary[0] || {};

    res.json({
      success: true,
      analytics: {
        videoStatus: {
          total: Number(status.total) || 0,
          published: Number(status.published) || 0,
          draft: Number(status.draft) || 0,
          archived: Number(status.archived) || 0
        },
        categoryDistribution: categoryRows.map((item) => ({
          categoryName: item.categoryName,
          totalVideos: Number(item.totalVideos) || 0,
          publishedVideos: Number(item.publishedVideos) || 0
        })),
        mostWatchedVideos: topVideos.map((item) => ({
          id: item.id,
          title: item.title,
          status: item.status,
          watchHistoryRecords: Number(item.watchHistoryRecords) || 0,
          uniqueViewers: Number(item.uniqueViewers) || 0,
          completedRecords: Number(item.completedRecords) || 0
        })),
        watchHistory: {
          totalRecords: Number(watching.totalRecords) || 0,
          uniqueViewers: Number(watching.uniqueViewers) || 0,
          completed: Number(watching.completed) || 0,
          incomplete: Number(watching.incomplete) || 0
        },
        monthlyUploads: monthlyUploads.map((item) => ({
          month: item.month,
          totalUploads: Number(item.totalUploads) || 0,
          publishedUploads: Number(item.publishedUploads) || 0
        })),
        accessLevelDistribution: accessLevels.map((item) => ({
          accessLevel: item.accessLevel,
          totalVideos: Number(item.totalVideos) || 0
        }))
      }
    });

  } catch (error) {
    console.error("Admin video analytics error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load video analytics."
    });
  }
});


// ======================================
// ADMIN PAYMENT HISTORY
// ======================================
router.get("/payments", async (req, res) => {
  try {
    const search = readQueryText(req, "search");
    const rawStatus = readQueryText(req, "status", 30);

    if (search === null || rawStatus === null) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment search or status filter."
      });
    }

    const status = rawStatus.toLowerCase();

    const pagination = readPagination(req, 100);

    if (!pagination) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination parameters."
      });
    }

    const { page, limit, offset } = pagination;

    const allowedStatuses = ["created", "success", "failed", "refunded"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status filter."
      });
    }

    const conditions = [];
    const values = [];

    if (status) {
      conditions.push("p.status = ?");
      values.push(status);
    }

    if (search) {
      conditions.push(`(
        u.username LIKE ?
        OR u.email LIKE ?
        OR p.payment_id LIKE ?
        OR p.order_id LIKE ?
        OR pl.name LIKE ?
      )`);

      const searchValue = `%${search}%`;
      values.push(
        searchValue,
        searchValue,
        searchValue,
        searchValue,
        searchValue
      );
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(" AND ")}`
      : "";

    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total
       FROM payments p
       LEFT JOIN users u ON u.id = p.user_id
       LEFT JOIN plans pl ON pl.id = p.plan_id
       ${whereClause}`,
      values
    );

    const [payments] = await db.execute(
      `SELECT
         p.id,
         p.user_id,
         u.username,
         u.email,
         p.plan_id,
         pl.name AS plan_name,
         p.subscription_id,
         p.order_id,
         p.payment_id,
         p.amount,
         p.refunded_amount,
         p.currency,
         p.status,
         p.failure_reason,
         p.created_at,
         p.updated_at
       FROM payments p
       LEFT JOIN users u ON u.id = p.user_id
       LEFT JOIN plans pl ON pl.id = p.plan_id
       ${whereClause}
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );

    const total = Number(countRows[0]?.total) || 0;

    return res.json({
      success: true,
      payments,
      count: payments.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    });

  } catch (error) {
    console.error("Admin payment history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load payment records."
    });
  }
});

module.exports = router;
