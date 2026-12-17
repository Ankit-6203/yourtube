
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const db = require("../config/db");

// All admin routes require authentication and admin role
router.use(verifyToken, adminMiddleware);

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

    res.json({
      success: true,
      stats: {
        totalUsers: users[0].total,
        totalVideos: videos[0].total,
        totalComments: comments[0].total,
        totalReports: reports[0].total,
        pendingReports: reports[0].pending || 0,
        reviewedReports: reports[0].reviewed || 0,
        dismissedReports: reports[0].dismissed || 0,
        actionTakenReports: reports[0].action_taken || 0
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
    const search = (req.query.search || "").trim();

    let sql = `
      SELECT
        id,
        username,
        email,
        profile_picture,
        location,
        preferred_language,
        role,
        status
      FROM users
      WHERE status != 'deleted'
    `;

    let values = [];

    if (search) {
      sql += ` AND (username LIKE ? OR email LIKE ?)`;
      values = [`%${search}%`, `%${search}%`];
    }

    sql += " ORDER BY id DESC";

    const [users] = await db.execute(sql, values);

    res.json({
      success: true,
      count: users.length,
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
    const search = (req.query.search || "").trim();

    let sql = `
      SELECT
        id,
        username,
        email,
        profile_picture,
        location,
        preferred_language,
        role,
        status
      FROM users
      WHERE status = 'deleted'
    `;

    let values = [];

    if (search) {
      sql += ` AND (username LIKE ? OR email LIKE ?)`;
      values = [`%${search}%`, `%${search}%`];
    }

    sql += " ORDER BY id DESC";

    const [users] = await db.execute(sql, values);

    res.json({
      success: true,
      count: users.length,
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

    const [result] = await db.execute(
      `UPDATE users
       SET status = 'blocked'
       WHERE id = ? AND role != 'admin' AND status != 'deleted'`,
      [userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found or cannot be blocked."
      });
    }

    res.json({
      success: true,
      message: "User blocked successfully."
    });

  } catch (error) {
    console.error("Block user error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to block user."
    });
  }
});

// ======================================
// 5. UNBLOCK USER
// ======================================
router.put("/users/:id/unblock", async (req, res) => {
  try {
    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    const [result] = await db.execute(
      `UPDATE users
       SET status = 'active'
       WHERE id = ? AND role != 'admin' AND status = 'blocked'`,
      [userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found or cannot be unblocked."
      });
    }

    res.json({
      success: true,
      message: "User unblocked successfully."
    });

  } catch (error) {
    console.error("Unblock user error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to unblock user."
    });
  }
});

// ======================================
// 6. SOFT DELETE USER
// ======================================
router.delete("/users/:id", async (req, res) => {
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

    const [existingUsers] = await db.execute(
      "SELECT id, role, status FROM users WHERE id = ?",
      [userId]
    );

    if (
      existingUsers.length === 0 ||
      existingUsers[0].status === "deleted"
    ) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (existingUsers[0].role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Admin accounts cannot be deleted here."
      });
    }

    await db.execute(
      "UPDATE users SET status = 'deleted' WHERE id = ?",
      [userId]
    );

    res.json({
      success: true,
      message: "User account deleted successfully."
    });

  } catch (error) {
    console.error("Soft delete user error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete user."
    });
  }
});

// ======================================
// 7. RESTORE DELETED USER
// ======================================
router.put("/users/:id/restore", async (req, res) => {
  try {
    const userId = Number(req.params.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID."
      });
    }

    const [result] = await db.execute(
      `UPDATE users
       SET status = 'active'
       WHERE id = ? AND status = 'deleted' AND role != 'admin'`,
      [userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Deleted user not found or cannot be restored."
      });
    }

    res.json({
      success: true,
      message: "User restored successfully."
    });

  } catch (error) {
    console.error("Restore user error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to restore user."
    });
  }
});

// ======================================
// 8. GET ALL USERS ACTIVITY SUMMARY
// ======================================
router.get("/activity", async (req, res) => {
  try {
    const [users] = await db.query(`
      SELECT
        u.id,
        u.username,
        u.email,
        u.role,
        u.status,
        u.created_at AS registration_date,

        COUNT(lh.id) AS total_login_attempts,

        SUM(
          CASE
            WHEN lh.login_status = 'success' THEN 1
            ELSE 0
          END
        ) AS successful_logins,

        SUM(
          CASE
            WHEN lh.login_status = 'failed' THEN 1
            ELSE 0
          END
        ) AS failed_logins,

        MAX(
          CASE
            WHEN lh.login_status = 'success' THEN lh.created_at
            ELSE NULL
          END
        ) AS last_login

      FROM users u

      LEFT JOIN login_history lh
        ON u.id = lh.user_id

      GROUP BY
        u.id,
        u.username,
        u.email,
        u.role,
        u.status,
        u.created_at

      ORDER BY u.id DESC
    `);

    res.json({
      success: true,
      count: users.length,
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

module.exports = router;
