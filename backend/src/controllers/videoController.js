
const db = require("../config/db");
const fs = require("fs");
const { normalizeYouTubeUrl } = require("../utils/youtubeUrl");

// Convert download permission safely from form or JSON values.
const parseDownloadable = (value) => {
  if (value === true || value === 1) return 1;
  if (value === false || value === 0) return 0;

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();

    if (normalized === "true" || normalized === "1") return 1;
    if (normalized === "false" || normalized === "0") return 0;
  }

  return null;
};


// ADMIN: Create a video
exports.createVideo = async (req, res) => {
  try {
    const {
      title,
      description,
      video_url,
      thumbnail_url,
      duration_seconds,
      category_id,
      is_downloadable,
      status,
      access_level
    } = req.body;

    if (
      typeof title !== "string" || !title.trim() ||
      typeof video_url !== "string" || !video_url.trim() ||
      !category_id
    ) {
      return res.status(400).json({
        success: false,
        message: "Title, valid YouTube URL and category are required."
      });
    }

    const normalizedVideoUrl = normalizeYouTubeUrl(video_url);

    if (!normalizedVideoUrl) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid HTTPS YouTube video URL."
      });
    }

    const allowedAccessLevels = ["Free", "Bronze", "Silver", "Gold"];
    const videoAccessLevel = access_level === undefined
      ? "Free"
      : access_level;

    if (!allowedAccessLevels.includes(videoAccessLevel)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video access level."
      });
    }

    const downloadable = is_downloadable === undefined
      ? 0
      : parseDownloadable(is_downloadable);

    if (downloadable === null) {
      return res.status(400).json({
        success: false,
        message: "Invalid download permission value."
      });
    }

    const duration = Number(duration_seconds || 0);
    const categoryId = Number(category_id);

    if (!Number.isInteger(categoryId) || categoryId <= 0 ||
        !Number.isInteger(duration) || duration < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid category or video duration."
      });
    }

    const allowedStatuses = ["draft", "published", "archived"];
    const videoStatus = status || "draft";

    if (!allowedStatuses.includes(videoStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video status."
      });
    }

    const [categories] = await db.execute(
      "SELECT id FROM categories WHERE id = ?",
      [categoryId]
    );

    if (categories.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Selected category does not exist."
      });
    }

    const [result] = await db.execute(
      `INSERT INTO videos
       (title, description, video_url, thumbnail_url,
        duration_seconds, category_id, uploaded_by,
        is_downloadable, status, access_level)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        description || null,
        normalizedVideoUrl,
        thumbnail_url || null,
        duration,
        categoryId,
        req.user.id,
        downloadable,
        videoStatus,
        videoAccessLevel
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Video created successfully.",
      videoId: result.insertId
    });

  } catch (error) {
    console.error("Create video error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create video."
    });
  }
};


// PUBLIC: Get all published videos
exports.getPublishedVideos = async (req, res) => {
  try {
    const [videos] = await db.execute(
      `SELECT v.id, v.title, v.description, v.video_url,
              v.thumbnail_url, v.duration_seconds,
              v.is_downloadable, v.created_at,
              v.access_level, v.category_id,
              c.name AS category_name,
              v.uploaded_by,
              u.username AS uploader_name,
              u.profile_picture AS uploader_picture,
              ch.id AS channel_id,
              ch.channel_name
       FROM videos v
       LEFT JOIN categories c ON v.category_id = c.id
       LEFT JOIN users u ON v.uploaded_by = u.id
       LEFT JOIN channels ch ON ch.user_id = v.uploaded_by
       WHERE v.status = 'published'
       ORDER BY v.created_at DESC`
    );

    return res.json({
      success: true,
      count: videos.length,
      videos
    });

  } catch (error) {
    console.error("Get published videos error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load videos."
    });
  }
};


// ADMIN: Get all videos, including drafts and archived
exports.getAllVideos = async (req, res) => {
  try {
    const [videos] = await db.execute(
      `SELECT v.*, c.name AS category_name,
              u.username AS uploader_name
       FROM videos v
       LEFT JOIN categories c ON v.category_id = c.id
       LEFT JOIN users u ON v.uploaded_by = u.id
       ORDER BY v.created_at DESC`
    );

    return res.json({
      success: true,
      count: videos.length,
      videos
    });

  } catch (error) {
    console.error("Get all videos error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load videos."
    });
  }
};


// ADMIN: Update video details
exports.updateVideo = async (req, res) => {
  try {
    const videoId = Number(req.params.id);

    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const {
      title,
      description,
      video_url,
      thumbnail_url,
      duration_seconds,
      category_id,
      is_downloadable,
      status,
      access_level
    } = req.body;

    const downloadable = is_downloadable === undefined
      ? null
      : parseDownloadable(is_downloadable);

    if (downloadable === null && is_downloadable !== undefined) {
      return res.status(400).json({
        success: false,
        message: "Invalid download permission value."
      });
    }

    let normalizedUpdatedVideoUrl = null;

    if (video_url !== undefined) {
      if (typeof video_url !== "string" || !video_url.trim()) {
        return res.status(400).json({
          success: false,
          message: "Video URL cannot be empty."
        });
      }

      const trimmedUrl = video_url.trim();
      normalizedUpdatedVideoUrl = normalizeYouTubeUrl(trimmedUrl);

      const isLocalUpload = /^\/uploads\/[A-Za-z0-9._-]+$/.test(trimmedUrl);
      const isExistingDemoVideo =
        trimmedUrl === "https://www.w3schools.com/html/mov_bbb.mp4";

      if (!normalizedUpdatedVideoUrl && !isLocalUpload && !isExistingDemoVideo) {
        return res.status(400).json({
          success: false,
          message: "Video URL must be a valid YouTube link or an existing local video."
        });
      }

      if (!normalizedUpdatedVideoUrl) {
        normalizedUpdatedVideoUrl = trimmedUrl;
      }
    }

    const allowedStatuses = ["draft", "published", "archived"];
    const allowedAccessLevels = ["Free", "Bronze", "Silver", "Gold"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video status."
      });
    }

    if (
      access_level !== undefined &&
      !allowedAccessLevels.includes(access_level)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid video access level."
      });
    }

    if (title !== undefined && (typeof title !== "string" || !title.trim())) {
      return res.status(400).json({
        success: false,
        message: "Video title cannot be empty."
      });
    }

    if (
      duration_seconds !== undefined &&
      (!Number.isInteger(Number(duration_seconds)) ||
       Number(duration_seconds) < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid video duration."
      });
    }

    if (
      category_id !== undefined &&
      (!Number.isInteger(Number(category_id)) ||
       Number(category_id) <= 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid category."
      });
    }

    const [existing] = await db.execute(
      "SELECT id FROM videos WHERE id = ?",
      [videoId]
    );

    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    if (category_id !== undefined) {
      const [categories] = await db.execute(
        "SELECT id FROM categories WHERE id = ?",
        [Number(category_id)]
      );

      if (categories.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Category not found."
        });
      }
    }

    await db.execute(
      `UPDATE videos SET
        title = COALESCE(?, title),
        description = COALESCE(?, description),
        video_url = COALESCE(?, video_url),
        thumbnail_url = COALESCE(?, thumbnail_url),
        duration_seconds = COALESCE(?, duration_seconds),
        category_id = COALESCE(?, category_id),
        is_downloadable = COALESCE(?, is_downloadable),
        status = COALESCE(?, status),
        access_level = COALESCE(?, access_level)
       WHERE id = ?`,
      [
        title?.trim() || null,
        description ?? null,
        normalizedUpdatedVideoUrl,
        thumbnail_url ?? null,
        duration_seconds === undefined ? null : Number(duration_seconds),
        category_id === undefined ? null : Number(category_id),
        downloadable,
        status ?? null,
        access_level ?? null,
        videoId
      ]
    );

    return res.json({
      success: true,
      message: "Video updated successfully."
    });

  } catch (error) {
    console.error("Update video error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update video."
    });
  }
};


// ADMIN: Change video status
exports.updateVideoStatus = async (req, res) => {
  try {
    const videoId = Number(req.params.id);
    const { status } = req.body;

    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    if (!["draft", "published", "archived"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be draft, published or archived."
      });
    }

    const [result] = await db.execute(
      "UPDATE videos SET status = ? WHERE id = ?",
      [status, videoId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    return res.json({
      success: true,
      message: `Video ${status} successfully.`
    });

  } catch (error) {
    console.error("Update status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update video status."
    });
  }
};


// PUBLIC: Get one published video by ID
exports.getPublishedVideoById = async (req, res) => {
  try {
    const videoId = Number(req.params.id);

    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const [videos] = await db.execute(
      `SELECT v.id, v.title, v.description, v.video_url,
              v.thumbnail_url, v.duration_seconds,
              v.is_downloadable, v.created_at, v.access_level,
              v.category_id,
              c.name AS category_name,
              v.uploaded_by,
              u.username AS uploader_name,
              u.profile_picture AS uploader_picture,
              ch.id AS channel_id,
              ch.channel_name
       FROM videos v
       LEFT JOIN categories c ON v.category_id = c.id
       LEFT JOIN users u ON v.uploaded_by = u.id
       LEFT JOIN channels ch ON ch.user_id = v.uploaded_by
       WHERE v.id = ? AND v.status = 'published'`,
      [videoId]
    );

    if (videos.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Published video not found."
      });
    }

    return res.json({
      success: true,
      video: videos[0]
    });

  } catch (error) {
    console.error("Get video error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load video."
    });
  }
};

// ADMIN: Upload an actual video file
exports.uploadVideo = async (req, res) => {
  const cleanupUploadedFile = async () => {
    if (req.file?.path) {
      try {
        await fs.promises.unlink(req.file.path);
      } catch (error) {
        if (error.code !== "ENOENT") {
          console.error("Uploaded file cleanup error:", error);
        }
      }
    }
  };

  const fail = async (status, message) => {
    await cleanupUploadedFile();

    return res.status(status).json({
      success: false,
      message
    });
  };

  try {
    const {
      title,
      description,
      thumbnail_url,
      duration_seconds,
      category_id,
      is_downloadable,
      status,
      access_level
    } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a video file."
      });
    }

    if (typeof title !== "string" || !title.trim() ||
        !category_id || duration_seconds === undefined) {
      return await fail(
        400,
        "Title, category and duration are required."
      );
    }

    const downloadable = is_downloadable === undefined
      ? 0
      : parseDownloadable(is_downloadable);

    if (downloadable === null) {
      return await fail(400, "Invalid download permission value.");
    }

    const allowedAccessLevels = ["Free", "Bronze", "Silver", "Gold"];
    const videoAccessLevel = access_level === undefined
      ? "Free"
      : access_level;

    if (!allowedAccessLevels.includes(videoAccessLevel)) {
      return await fail(400, "Invalid video access level.");
    }

    const duration = Number(duration_seconds);
    const categoryId = Number(category_id);

    if (!Number.isSafeInteger(duration) || duration <= 0 ||
        !Number.isSafeInteger(categoryId) || categoryId <= 0) {
      return await fail(400, "Invalid duration or category.");
    }

    const videoStatus = status || "draft";

    if (!["draft", "published", "archived"].includes(videoStatus)) {
      return await fail(400, "Invalid video status.");
    }

    const [categories] = await db.execute(
      "SELECT id FROM categories WHERE id = ?",
      [categoryId]
    );

    if (categories.length === 0) {
      return await fail(400, "Selected category does not exist.");
    }

    const videoUrl = `/uploads/${req.file.filename}`;

    const [result] = await db.execute(
      `INSERT INTO videos
       (title, description, video_url, thumbnail_url,
        duration_seconds, category_id, uploaded_by,
        is_downloadable, status, access_level)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        description || null,
        videoUrl,
        thumbnail_url || null,
        duration,
        categoryId,
        req.user.id,
        downloadable,
        videoStatus,
        videoAccessLevel
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Video uploaded successfully!",
      videoId: result.insertId,
      videoUrl
    });

  } catch (error) {
    console.error("Video upload error:", error);

    await cleanupUploadedFile();

    return res.status(500).json({
      success: false,
      message: "Video upload failed."
    });
  }
};
