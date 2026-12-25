const db = require("../config/db");

const validId = (value) => {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

// PUBLIC: Get channel details and published videos
exports.getChannelById = async (req, res) => {
  try {
    const channelId = validId(req.params.id);

    if (!channelId) {
      return res.status(400).json({
        success: false,
        message: "Invalid channel ID."
      });
    }

    const [channels] = await db.execute(
      `SELECT
         c.id,
         c.user_id,
         c.channel_name,
         c.description,
         c.banner_url,
         c.created_at,
         u.username,
         u.profile_picture,
         u.location,
         (SELECT COUNT(*)
          FROM channel_subscriptions cs
          WHERE cs.channel_id = c.id) AS subscriber_count,
         (SELECT COUNT(*)
          FROM videos v
          WHERE v.uploaded_by = c.user_id
            AND v.status = 'published') AS video_count
       FROM channels c
       JOIN users u ON u.id = c.user_id
       WHERE c.id = ?
         AND u.status = 'active'`,
      [channelId]
    );

    if (!channels.length) {
      return res.status(404).json({
        success: false,
        message: "Channel not found."
      });
    }

    const [videos] = await db.execute(
      `SELECT
         id, title, description, thumbnail_url,
         duration_seconds, created_at
       FROM videos
       WHERE uploaded_by = ?
         AND status = 'published'
       ORDER BY created_at DESC`,
      [channels[0].user_id]
    );

    return res.json({
      success: true,
      channel: channels[0],
      videos
    });
  } catch (error) {
    console.error("Get channel error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load channel."
    });
  }
};

// PRIVATE: Get current user's channel
exports.getMyChannel = async (req, res) => {
  try {
    const [channels] = await db.execute(
      `SELECT
         c.id, c.user_id, c.channel_name, c.description,
         c.banner_url, c.created_at, c.updated_at,
         u.username, u.profile_picture,
         (SELECT COUNT(*) FROM channel_subscriptions cs
          WHERE cs.channel_id = c.id) AS subscriber_count,
         (SELECT COUNT(*) FROM videos v
          WHERE v.uploaded_by = c.user_id
            AND v.status = 'published') AS video_count
       FROM channels c
       JOIN users u ON u.id = c.user_id
       WHERE c.user_id = ?`,
      [req.user.id]
    );

    if (!channels.length) {
      return res.status(404).json({
        success: false,
        message: "Channel not found."
      });
    }

    return res.json({
      success: true,
      channel: channels[0]
    });
  } catch (error) {
    console.error("Get my channel error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load your channel."
    });
  }
};

// PRIVATE: Update current user's channel
exports.updateMyChannel = async (req, res) => {
  try {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request body."
      });
    }

    const [existing] = await db.execute(
      `SELECT channel_name, description, banner_url
       FROM channels
       WHERE user_id = ?`,
      [req.user.id]
    );

    if (!existing.length) {
      return res.status(404).json({
        success: false,
        message: "Channel not found."
      });
    }

    const current = existing[0];

    const name = body.channel_name === undefined
      ? current.channel_name
      : typeof body.channel_name === "string"
        ? body.channel_name.trim()
        : null;

    const about = body.description === undefined
      ? current.description
      : typeof body.description === "string"
        ? body.description.trim() || null
        : null;

    if (name === null || name.length < 2 || name.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Channel name must be between 2 and 100 characters."
      });
    }

    if (
      body.description !== undefined &&
      typeof body.description !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid channel description."
      });
    }

    if (about && about.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Description cannot exceed 5000 characters."
      });
    }

    let banner = current.banner_url;

    if (body.banner_url !== undefined) {
      if (body.banner_url === null || body.banner_url === "") {
        banner = null;
      } else {
        if (
          typeof body.banner_url !== "string" ||
          body.banner_url.trim().length > 1000
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid banner URL."
          });
        }

        try {
          const parsed = new URL(body.banner_url.trim());

          if (
            parsed.protocol !== "https:" ||
            !parsed.hostname ||
            parsed.username ||
            parsed.password
          ) {
            throw new Error("Invalid URL");
          }

          banner = parsed.toString();
        } catch {
          return res.status(400).json({
            success: false,
            message: "Banner must be a valid HTTPS URL."
          });
        }
      }
    }

    await db.execute(
      `UPDATE channels
       SET channel_name = ?,
           description = ?,
           banner_url = ?
       WHERE user_id = ?`,
      [name, about, banner, req.user.id]
    );

    const [channels] = await db.execute(
      `SELECT
         c.id, c.user_id, c.channel_name, c.description,
         c.banner_url, c.created_at, c.updated_at,
         u.username, u.profile_picture,
         (SELECT COUNT(*) FROM channel_subscriptions cs
          WHERE cs.channel_id = c.id) AS subscriber_count,
         (SELECT COUNT(*) FROM videos v
          WHERE v.uploaded_by = c.user_id
            AND v.status = 'published') AS video_count
       FROM channels c
       JOIN users u ON u.id = c.user_id
       WHERE c.user_id = ?`,
      [req.user.id]
    );

    return res.json({
      success: true,
      message: "Channel updated successfully.",
      channel: channels[0]
    });
  } catch (error) {
    console.error("Update channel error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to update channel."
    });
  }
};

// PRIVATE: Subscribe to a channel
exports.subscribeToChannel = async (req, res) => {
  try {
    const channelId = validId(req.params.id);

    if (!channelId) {
      return res.status(400).json({
        success: false,
        message: "Invalid channel ID."
      });
    }

    const [channels] = await db.execute(
      "SELECT id, user_id FROM channels WHERE id = ?",
      [channelId]
    );

    if (!channels.length) {
      return res.status(404).json({
        success: false,
        message: "Channel not found."
      });
    }

    if (Number(channels[0].user_id) === Number(req.user.id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot subscribe to your own channel."
      });
    }

    await db.execute(
      `INSERT IGNORE INTO channel_subscriptions
       (channel_id, subscriber_user_id)
       VALUES (?, ?)`,
      [channelId, req.user.id]
    );

    const [counts] = await db.execute(
      `SELECT COUNT(*) AS subscriber_count
       FROM channel_subscriptions
       WHERE channel_id = ?`,
      [channelId]
    );

    return res.json({
      success: true,
      message: "Channel subscribed successfully.",
      subscribed: true,
      subscriber_count: counts[0].subscriber_count
    });
  } catch (error) {
    console.error("Subscribe channel error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to subscribe to channel."
    });
  }
};

// PRIVATE: Unsubscribe from a channel
exports.unsubscribeFromChannel = async (req, res) => {
  try {
    const channelId = validId(req.params.id);

    if (!channelId) {
      return res.status(400).json({
        success: false,
        message: "Invalid channel ID."
      });
    }

    const [result] = await db.execute(
      `DELETE FROM channel_subscriptions
       WHERE channel_id = ?
         AND subscriber_user_id = ?`,
      [channelId, req.user.id]
    );

    const [counts] = await db.execute(
      `SELECT COUNT(*) AS subscriber_count
       FROM channel_subscriptions
       WHERE channel_id = ?`,
      [channelId]
    );

    return res.json({
      success: true,
      message: result.affectedRows
        ? "Unsubscribed successfully."
        : "You were not subscribed to this channel.",
      subscribed: false,
      subscriber_count: counts[0].subscriber_count
    });
  } catch (error) {
    console.error("Unsubscribe channel error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to unsubscribe from channel."
    });
  }
};

// PRIVATE: Get subscription status
exports.getSubscriptionStatus = async (req, res) => {
  try {
    const channelId = validId(req.params.id);

    if (!channelId) {
      return res.status(400).json({
        success: false,
        message: "Invalid channel ID."
      });
    }

    const [rows] = await db.execute(
      `SELECT
         c.id,
         c.user_id,
         EXISTS(
           SELECT 1
           FROM channel_subscriptions cs
           WHERE cs.channel_id = c.id
             AND cs.subscriber_user_id = ?
         ) AS subscribed
       FROM channels c
       WHERE c.id = ?`,
      [req.user.id, channelId]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: "Channel not found."
      });
    }

    return res.json({
      success: true,
      subscribed: Boolean(rows[0].subscribed),
      is_own_channel: Number(rows[0].user_id) === Number(req.user.id)
    });
  } catch (error) {
    console.error("Subscription status error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load subscription status."
    });
  }
};

// PRIVATE: List channels followed by current user
exports.getMySubscriptions = async (req, res) => {
  try {
    const [channels] = await db.execute(
      `SELECT
         c.id,
         c.user_id,
         c.channel_name,
         c.description,
         c.banner_url,
         u.username,
         u.profile_picture,
         cs.created_at AS subscribed_at,
         (SELECT COUNT(*)
          FROM channel_subscriptions all_cs
          WHERE all_cs.channel_id = c.id) AS subscriber_count,
         (SELECT COUNT(*)
          FROM videos v
          WHERE v.uploaded_by = c.user_id
            AND v.status = 'published') AS video_count
       FROM channel_subscriptions cs
       JOIN channels c ON c.id = cs.channel_id
       JOIN users u ON u.id = c.user_id
       WHERE cs.subscriber_user_id = ?
         AND u.status = 'active'
       ORDER BY cs.created_at DESC`,
      [req.user.id]
    );

    return res.json({
      success: true,
      count: channels.length,
      channels
    });
  } catch (error) {
    console.error("My subscriptions error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load subscriptions."
    });
  }
};
