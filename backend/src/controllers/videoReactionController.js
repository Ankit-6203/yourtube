const db = require("../config/db");

const validVideoId = (value) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

const ensurePublishedVideo = async (videoId) => {
  const [rows] = await db.execute(
    "SELECT id FROM videos WHERE id = ? AND status = 'published'",
    [videoId]
  );
  return rows.length > 0;
};

const getCounts = async (videoId) => {
  const [rows] = await db.execute(
    `SELECT
       COALESCE(SUM(reaction = 'like'), 0) AS likes,
       COALESCE(SUM(reaction = 'dislike'), 0) AS dislikes
     FROM video_reactions
     WHERE video_id = ?`,
    [videoId]
  );

  return {
    likes: Number(rows[0].likes),
    dislikes: Number(rows[0].dislikes)
  };
};

// Public: reaction counts
exports.getVideoReactions = async (req, res) => {
  try {
    const videoId = validVideoId(req.params.id);

    if (!videoId) {
      return res.status(400).json({ success: false, message: "Invalid video ID." });
    }

    if (!(await ensurePublishedVideo(videoId))) {
      return res.status(404).json({ success: false, message: "Published video not found." });
    }

    return res.json({
      success: true,
      ...(await getCounts(videoId))
    });
  } catch (error) {
    console.error("Get video reactions error:", error);
    return res.status(500).json({ success: false, message: "Unable to load reactions." });
  }
};

// Private: current user's reaction
exports.getMyVideoReaction = async (req, res) => {
  try {
    const videoId = validVideoId(req.params.id);

    if (!videoId) {
      return res.status(400).json({ success: false, message: "Invalid video ID." });
    }

    if (!(await ensurePublishedVideo(videoId))) {
      return res.status(404).json({ success: false, message: "Published video not found." });
    }

    const [rows] = await db.execute(
      `SELECT reaction FROM video_reactions
       WHERE video_id = ? AND user_id = ?`,
      [videoId, req.user.id]
    );

    return res.json({
      success: true,
      user_reaction: rows[0]?.reaction || null
    });
  } catch (error) {
    console.error("Get user reaction error:", error);
    return res.status(500).json({ success: false, message: "Unable to load your reaction." });
  }
};

// Private: add, switch or remove reaction
exports.setVideoReaction = async (req, res) => {
  try {
    const videoId = validVideoId(req.params.id);
    const { reaction } = req.body || {};

    if (!videoId) {
      return res.status(400).json({ success: false, message: "Invalid video ID." });
    }

    if (!["like", "dislike"].includes(reaction)) {
      return res.status(400).json({
        success: false,
        message: "Reaction must be like or dislike."
      });
    }

    if (!(await ensurePublishedVideo(videoId))) {
      return res.status(404).json({ success: false, message: "Published video not found." });
    }

    const [removed] = await db.execute(
      `DELETE FROM video_reactions
       WHERE video_id = ? AND user_id = ? AND reaction = ?`,
      [videoId, req.user.id, reaction]
    );

    if (removed.affectedRows === 0) {
      await db.execute(
        `INSERT INTO video_reactions (video_id, user_id, reaction)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE reaction = VALUES(reaction)`,
        [videoId, req.user.id, reaction]
      );
    }

    const counts = await getCounts(videoId);

    const [rows] = await db.execute(
      `SELECT reaction FROM video_reactions
       WHERE video_id = ? AND user_id = ?`,
      [videoId, req.user.id]
    );

    return res.json({
      success: true,
      message: "Reaction updated.",
      ...counts,
      user_reaction: rows[0]?.reaction || null
    });
  } catch (error) {
    console.error("Set video reaction error:", error);
    return res.status(500).json({ success: false, message: "Unable to update reaction." });
  }
};
