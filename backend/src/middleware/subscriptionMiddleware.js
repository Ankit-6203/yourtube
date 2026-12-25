
const db = require("../config/db");

const PLAN_LEVELS = {
  Free: 1,
  Bronze: 2,
  Silver: 3,
  Gold: 4
};

const checkVideoAccess = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const videoId = Number(req.params.id);

    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    // Find the video
    const [videos] = await db.execute(
      "SELECT id, access_level FROM videos WHERE id = ? AND status = 'published'",
      [videoId]
    );

    if (videos.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    const requiredPlan = PLAN_LEVELS[videos[0].access_level];

    if (!requiredPlan) {
      return res.status(500).json({
        success: false,
        message: "Invalid video access configuration."
      });
    }

    // Find the user's currently active subscription
    const [subscriptions] = await db.execute(
      `SELECT p.name
       FROM subscriptions s
       INNER JOIN plans p ON s.plan_id = p.id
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

    // No active subscription means Free access
    const userPlan = subscriptions.length > 0
      ? subscriptions[0].name
      : "Free";

    const userLevel = PLAN_LEVELS[userPlan];

    if (!userLevel) {
      return res.status(500).json({
        success: false,
        message: "Invalid subscription plan."
      });
    }

    if (userLevel < requiredPlan) {
      return res.status(403).json({
        success: false,
        message: "Upgrade your subscription to watch this video.",
        requiredPlan: videos[0].access_level,
        currentPlan: userPlan,
        upgradeRequired: true
      });
    }

    req.videoAccess = {
      videoId,
      userPlan,
      requiredPlan: videos[0].access_level
    };

    next();

  } catch (error) {
    console.error("Video access error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify video access."
    });
  }
};

module.exports = checkVideoAccess;
