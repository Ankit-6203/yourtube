const db = require("../config/db");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PLAN_LIMITS = {
  Free: 1,
  Bronze: 5,
  Silver: 10,
  Gold: 20
};

// Get the logged-in user's active plan and daily quota.
async function getUserDownloadPlan(userId) {
  const [subscriptions] = await db.execute(
    `SELECT s.id AS subscription_id, p.name AS plan_name
     FROM subscriptions s
     INNER JOIN plans p ON p.id = s.plan_id
     WHERE s.user_id = ?
       AND s.status = 'active'
       AND s.start_date <= NOW()
       AND (s.end_date IS NULL OR s.end_date > NOW())
     ORDER BY
       FIELD(p.name, 'Gold', 'Silver', 'Bronze', 'Free') ASC,
       s.end_date DESC
     LIMIT 1`,
    [userId]
  );

  const plan = subscriptions[0] || {
    subscription_id: null,
    plan_name: "Free"
  };

  const limit = PLAN_LIMITS[plan.plan_name];

  if (!limit) {
    throw new Error("Invalid subscription plan.");
  }

  return {
    planName: plan.plan_name,
    subscriptionId: plan.subscription_id,
    limit
  };
}

// GET /api/videos/download-quota
exports.getDownloadQuota = async (req, res) => {
  try {
    const plan = await getUserDownloadPlan(req.user.id);

    const [rows] = await db.execute(
      `SELECT downloads_used
       FROM download_quotas
       WHERE user_id = ? AND quota_date = CURDATE()`,
      [req.user.id]
    );

    const used = rows.length ? Number(rows[0].downloads_used) : 0;

    return res.json({
      success: true,
      plan: plan.planName,
      dailyLimit: plan.limit,
      downloadsUsed: used,
      remaining: Math.max(0, plan.limit - used)
    });
  } catch (error) {
    console.error("Download quota error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load download quota."
    });
  }
};

// GET /api/videos/download-history
exports.getDownloadHistory = async (req, res) => {
  try {
    const parsedPage = Number(req.query.page);
    const requestedPage =
      Number.isSafeInteger(parsedPage) && parsedPage > 0
        ? parsedPage
        : 1;

    const limit = 10;
    const allowedStatuses = [
      "completed",
      "requested",
      "failed",
      "expired"
    ];

    const requestedStatus =
      typeof req.query.status === "string"
        ? req.query.status.toLowerCase()
        : "all";

    const statusFilter = allowedStatuses.includes(requestedStatus)
      ? requestedStatus
      : "all";

    const countParams = [req.user.id];
    let countQuery = `
      SELECT COUNT(*) AS total
      FROM downloads
      WHERE user_id = ?
    `;

    if (statusFilter !== "all") {
      countQuery += " AND status = ?";
      countParams.push(statusFilter);
    }

    const [countRows] = await db.execute(countQuery, countParams);

    const total = Number(countRows[0].total);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(requestedPage, totalPages);
    const offset = (page - 1) * limit;

    const [statusRows] = await db.execute(
      `SELECT
         COUNT(*) AS total,
         SUM(status = 'completed') AS completed,
         SUM(status = 'requested') AS requested,
         SUM(status = 'failed') AS failed,
         SUM(status = 'expired') AS expired
       FROM downloads
       WHERE user_id = ?`,
      [req.user.id]
    );

    const statusSummary = {
      total: Number(statusRows[0].total || 0),
      completed: Number(statusRows[0].completed || 0),
      requested: Number(statusRows[0].requested || 0),
      failed: Number(statusRows[0].failed || 0),
      expired: Number(statusRows[0].expired || 0)
    };

    const downloadParams = [req.user.id];
    let downloadQuery = `
      SELECT d.id, d.video_id, d.file_size_bytes,
             d.status, d.created_at, v.title,
             v.thumbnail_url,
             COALESCE(p.name, 'Free') AS plan_name
      FROM downloads d
      LEFT JOIN videos v ON v.id = d.video_id
      LEFT JOIN subscriptions s ON s.id = d.subscription_id
      LEFT JOIN plans p ON p.id = s.plan_id
      WHERE d.user_id = ?
    `;

    if (statusFilter !== "all") {
      downloadQuery += " AND d.status = ?";
      downloadParams.push(statusFilter);
    }

    downloadQuery += `
      ORDER BY d.created_at DESC, d.id DESC
      LIMIT ? OFFSET ?
    `;

    downloadParams.push(limit, offset);

    const [downloads] = await db.execute(
      downloadQuery,
      downloadParams
    );

    return res.json({
      success: true,
      count: downloads.length,
      total,
      page,
      limit,
      totalPages,
      statusSummary,
      downloads
    });
  } catch (error) {
    console.error("Download history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load download history."
    });
  }
};

// GET /api/videos/:id/download
exports.downloadVideo = async (req, res) => {
  let connection;
  let fileStream;
  let downloadId;

  try {
    const userId = req.user.id;
    const videoId = Number(req.params.id);

    if (!Number.isSafeInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    // Get published video details.
    const [videos] = await db.execute(
      `SELECT id, title, video_url, is_downloadable,
              access_level
       FROM videos
       WHERE id = ? AND status = 'published'`,
      [videoId]
    );

    if (!videos.length) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    const video = videos[0];

    if (!video.is_downloadable) {
      return res.status(403).json({
        success: false,
        message: "Downloads are disabled for this video."
      });
    }

    // Verify subscription access to this video's access level.
    const plan = await getUserDownloadPlan(userId);

    const PLAN_LEVELS = {
      Free: 1,
      Bronze: 2,
      Silver: 3,
      Gold: 4
    };

    if (
      !PLAN_LEVELS[video.access_level] ||
      PLAN_LEVELS[plan.planName] < PLAN_LEVELS[video.access_level]
    ) {
      return res.status(403).json({
        success: false,
        message: "Upgrade your subscription to download this video.",
        currentPlan: plan.planName,
        requiredPlan: video.access_level
      });
    }

    // Downloads currently support videos uploaded to local storage.
    const videoUrl = video.video_url || "";

    if (/^https?:\/\//i.test(videoUrl)) {
      return res.status(403).json({
        success: false,
        message: "Downloading externally hosted videos is not supported."
      });
    }

    const relativePath = videoUrl.replace(/^\/+/, "");

    if (!relativePath.startsWith("uploads/")) {
      return res.status(400).json({
        success: false,
        message: "Invalid video storage path."
      });
    }

    const filename = path.basename(relativePath);
    const uploadDirectory = path.resolve(__dirname, "../../uploads");
    const filePath = path.resolve(uploadDirectory, filename);

    if (
      path.dirname(filePath) !== uploadDirectory ||
      !fs.existsSync(filePath)
    ) {
      return res.status(404).json({
        success: false,
        message: "Video file is unavailable on the server."
      });
    }

    // Resolve symlinks and ensure the actual file stays inside uploads.
    const realUploadDirectory = fs.realpathSync(uploadDirectory);
    const realFilePath = fs.realpathSync(filePath);

    if (path.dirname(realFilePath) !== realUploadDirectory) {
      return res.status(403).json({
        success: false,
        message: "Invalid video storage location."
      });
    }

    const stat = fs.statSync(realFilePath);

    if (!stat.isFile()) {
      return res.status(404).json({
        success: false,
        message: "Invalid video file."
      });
    }

    const requestKey =
      req.get("Idempotency-Key") || req.query.requestKey;

    if (
      typeof requestKey !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestKey)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid download request key is required."
      });
    }

    const [existingRequest] = await db.execute(
      `SELECT id FROM downloads
       WHERE user_id = ? AND request_key = ?
       LIMIT 1`,
      [userId, requestKey]
    );

    if (existingRequest.length > 0) {
      return res.status(409).json({
        success: false,
        message: "This download request has already been processed."
      });
    }

    // Open the file before committing the daily download quota.
    connection = await db.getConnection();
    await connection.beginTransaction();

    await connection.execute(
      `INSERT IGNORE INTO download_quotas
       (user_id, quota_date, downloads_used)
       VALUES (?, CURDATE(), 0)`,
      [userId]
    );

    const [quotaUpdate] = await connection.execute(
      `UPDATE download_quotas
       SET downloads_used = downloads_used + 1
       WHERE user_id = ?
         AND quota_date = CURDATE()
         AND downloads_used < ?`,
      [userId, plan.limit]
    );

    if (quotaUpdate.affectedRows !== 1) {
      await connection.rollback();
      connection.release();
      connection = null;

      return res.status(429).json({
        success: false,
        message: "Daily download limit reached.",
        plan: plan.planName,
        dailyLimit: plan.limit
      });
    }

    const [insertResult] = await connection.execute(
      `INSERT INTO downloads
       (user_id, video_id, subscription_id, request_key,
        file_size_bytes, status, ip_address, device_info)
       VALUES (?, ?, ?, ?, ?, 'requested', ?, ?)`,
      [
        userId,
        videoId,
        plan.subscriptionId,
        requestKey,
        stat.size,
        req.ip || null,
        req.get("user-agent") || null
      ]
    );

    downloadId = insertResult.insertId;

    // Wait until Node.js successfully opens the file.
    fileStream = fs.createReadStream(realFilePath);

    await new Promise((resolve, reject) => {
      fileStream.once("open", resolve);
      fileStream.once("error", reject);
    });

    // File is open. Now commit the quota and download record.
    await connection.commit();
    connection.release();
    connection = null;

    let statusUpdatePromise = null;

    const updateStatus = (status) => {
      if (statusUpdatePromise) return statusUpdatePromise;

      statusUpdatePromise = (async () => {
        let statusConnection;

        try {
          statusConnection = await db.getConnection();
          await statusConnection.beginTransaction();

          const [result] = await statusConnection.execute(
            `UPDATE downloads
             SET status = ?
             WHERE id = ? AND user_id = ? AND status = 'requested'`,
            [status, downloadId, userId]
          );

          // Refund only once, when the download changes to failed.
          if (status === "failed" && result.affectedRows === 1) {
            await statusConnection.execute(
              `UPDATE download_quotas q
               INNER JOIN downloads d
                 ON d.user_id = q.user_id
                AND q.quota_date = DATE(d.created_at)
               SET q.downloads_used = GREATEST(q.downloads_used - 1, 0)
               WHERE d.id = ?
                 AND d.user_id = ?`,
              [downloadId, userId]
            );
          }

          await statusConnection.commit();
          return true;
        } catch (error) {
          if (statusConnection) {
            try {
              await statusConnection.rollback();
            } catch (rollbackError) {
              console.error("Download status rollback error:", rollbackError);
            }
          }

          console.error("Download status update error:", error);
          return false;
        } finally {
          if (statusConnection) {
            statusConnection.release();
          }
        }
      })();

      return statusUpdatePromise;
    };

    res.on("finish", () => {
      updateStatus("completed");
    });

    res.on("close", () => {
      if (!res.writableFinished) {
        fileStream.destroy();
        updateStatus("failed");
      }
    });

    const safeTitle = video.title
      .replace(/[^a-zA-Z0-9 _-]/g, "")
      .trim()
      .slice(0, 100) || "YourTube-Video";

    const extension = path.extname(filename).toLowerCase();

    const contentTypes = {
      ".mp4": "video/mp4",
      ".webm": "video/webm",
      ".mov": "video/quicktime"
    };

    res.status(200);
    res.setHeader(
      "Content-Type",
      contentTypes[extension] || "application/octet-stream"
    );
    res.setHeader("Content-Length", stat.size);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${safeTitle}${extension}"`
    );
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    fileStream.on("error", (error) => {
      console.error("Download file stream error:", error);
      updateStatus("failed");

      if (!res.headersSent && !res.destroyed) {
        res.status(500).json({
          success: false,
          message: "Unable to download video."
        });
      } else if (!res.destroyed) {
        res.destroy();
      }
    });

    if (res.destroyed || res.writableEnded) {
      fileStream.destroy();
      await updateStatus("failed");
      return;
    }

    fileStream.pipe(res);

  } catch (error) {
    if (fileStream && !fileStream.destroyed) {
      fileStream.destroy();
    }

    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Download transaction rollback error:", rollbackError);
      } finally {
        connection.release();
        connection = null;
      }
    }

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This download request has already been processed."
      });
    }

    console.error("Download video error:", error);

    if (!res.headersSent && !res.destroyed) {
      return res.status(500).json({
        success: false,
        message: "Unable to download video."
      });
    }

    if (!res.destroyed) {
      res.destroy();
    }
  }
};
