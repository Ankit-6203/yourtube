
const db = require("../config/db");

// Save or update video watch progress
exports.saveWatchProgress = async (req, res) => {
  try {
    const userId = req.user.id;
    const videoId = Number(req.params.id);
    const currentTime = Number(req.body.currentTime);

    if (
      !Number.isInteger(videoId) ||
      videoId <= 0 ||
      !Number.isFinite(currentTime) ||
      currentTime < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID or watch position."
      });
    }

    // Check whether video exists
    const [videos] = await db.execute(
      "SELECT id, duration_seconds FROM videos WHERE id = ?",
      [videoId]
    );

    if (videos.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    const duration = Number(videos[0].duration_seconds) || 0;
    const position = Math.min(currentTime, duration);
    const percentage =
      duration > 0 ? Math.min((position / duration) * 100, 100) : 0;

    const completed = duration > 0 && position >= duration - 1.5;

    // Check existing watch history
    const [existing] = await db.execute(
      "SELECT id FROM watch_history WHERE user_id = ? AND video_id = ?",
      [userId, videoId]
    );

    if (existing.length > 0) {
      await db.execute(
        `UPDATE watch_history
         SET last_position_seconds = ?,
             completion_percentage = ?,
             completed = ?
         WHERE user_id = ? AND video_id = ?`,
        [
          Math.floor(position),
          percentage.toFixed(2),
          completed,
          userId,
          videoId
        ]
      );
    } else {
      await db.execute(
        `INSERT INTO watch_history
         (user_id, video_id, last_position_seconds,
          completion_percentage, completed)
         VALUES (?, ?, ?, ?, ?)`,
        [
          userId,
          videoId,
          Math.floor(position),
          percentage.toFixed(2),
          completed
        ]
      );
    }

    return res.json({
      success: true,
      message: "Watch progress saved.",
      progress: {
        videoId,
        lastPosition: Math.floor(position),
        completionPercentage: Number(percentage.toFixed(2)),
        completed
      }
    });

  } catch (error) {
    console.error("Save watch progress error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save watch progress."
    });
  }
};


// Get watch progress for a video
exports.getWatchProgress = async (req, res) => {
  try {
    const userId = req.user.id;
    const videoId = Number(req.params.id);

    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const [rows] = await db.execute(
      `SELECT last_position_seconds,
              completion_percentage,
              completed,
              updated_at
       FROM watch_history
       WHERE user_id = ? AND video_id = ?`,
      [userId, videoId]
    );

    return res.json({
      success: true,
      progress: rows[0] || null
    });

  } catch (error) {
    console.error("Get watch progress error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to get watch progress."
    });
  }
};

// Get all watch history for the logged-in user
exports.getAllWatchHistory = async (req, res) => {
  try {
    const userId = req.user.id;

    const [history] = await db.execute(
      `SELECT
          wh.id,
          wh.video_id,
          wh.last_position_seconds,
          wh.completion_percentage,
          wh.completed,
          wh.updated_at,
          v.title,
          v.description,
          v.thumbnail_url,
          v.duration_seconds
       FROM watch_history wh
       INNER JOIN videos v ON wh.video_id = v.id
       WHERE wh.user_id = ?
       ORDER BY wh.updated_at DESC`,
      [userId]
    );

    return res.json({
      success: true,
      count: history.length,
      history
    });

  } catch (error) {
    console.error("Get all watch history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load watch history."
    });
  }
};

// Delete one video from the logged-in user's watch history
exports.deleteWatchHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const videoId = Number(req.params.id);

    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const [result] = await db.execute(
      "DELETE FROM watch_history WHERE user_id = ? AND video_id = ?",
      [userId, videoId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Watch history not found."
      });
    }

    return res.json({
      success: true,
      message: "Watch history deleted successfully."
    });

  } catch (error) {
    console.error("Delete watch history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete watch history."
    });
  }
};
