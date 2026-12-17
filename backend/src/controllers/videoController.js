
const db = require("../config/db");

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
      status
    } = req.body;

    if (!title || !video_url || !category_id) {
      return res.status(400).json({
        success: false,
        message: "Title, video URL and category are required."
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
        is_downloadable, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        description || null,
        video_url.trim(),
        thumbnail_url || null,
        duration,
        categoryId,
        req.user.id,
        is_downloadable ? 1 : 0,
        videoStatus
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
              c.name AS category_name
       FROM videos v
       LEFT JOIN categories c ON v.category_id = c.id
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
      status
    } = req.body;

    const allowedStatuses = ["draft", "published", "archived"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid video status."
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
        status = COALESCE(?, status)
       WHERE id = ?`,
      [
        title?.trim() || null,
        description ?? null,
        video_url?.trim() || null,
        thumbnail_url ?? null,
        duration_seconds === undefined ? null : Number(duration_seconds),
        category_id === undefined ? null : Number(category_id),
        is_downloadable === undefined ? null : (is_downloadable ? 1 : 0),
        status ?? null,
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
              v.is_downloadable, c.name AS category_name
       FROM videos v
       LEFT JOIN categories c ON v.category_id = c.id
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
  try {
    const {
      title,
      description,
      thumbnail_url,
      duration_seconds,
      category_id,
      is_downloadable,
      status
    } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a video file."
      });
    }

    if (!title || !category_id || !duration_seconds) {
      return res.status(400).json({
        success: false,
        message: "Title, category and duration are required."
      });
    }

    const duration = Number(duration_seconds);
    const categoryId = Number(category_id);

    if (!Number.isInteger(duration) || duration <= 0 ||
        !Number.isInteger(categoryId) || categoryId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid duration or category."
      });
    }

    const videoStatus = status || "draft";

    if (!["draft", "published", "archived"].includes(videoStatus)) {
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

    const videoUrl = `/uploads/${req.file.filename}`;

    const [result] = await db.execute(
      `INSERT INTO videos
       (title, description, video_url, thumbnail_url,
        duration_seconds, category_id, uploaded_by,
        is_downloadable, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        description || null,
        videoUrl,
        thumbnail_url || null,
        duration,
        categoryId,
        req.user.id,
        is_downloadable === "true" ? 1 : 0,
        videoStatus
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Video uploaded successfully!",
      videoId: result.insertId,
      videoUrl: `http://localhost:5001${videoUrl}`
    });

  } catch (error) {
    console.error("Video upload error:", error);

    return res.status(500).json({
      success: false,
      message: "Video upload failed."
    });
  }
};
