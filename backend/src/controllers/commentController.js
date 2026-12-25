
const db = require("../config/db");
const moderateComment = require("../utils/commentModeration");
const detectLanguage = require("../utils/languageDetection");

// ========================================
// SETTINGS
// ========================================
const EDIT_TIME_LIMIT_MINUTES = 15;

// ========================================
// HELPER: EXTRACT UNIQUE USERNAMES FROM @MENTIONS
const extractMentionUsernames = (text) => {
  return [
    ...new Set(
      [...String(text || "").matchAll(/@([a-zA-Z0-9_.-]+)/g)]
        .map((match) => match[1].toLowerCase())
    )
  ];
};

// HELPER: CREATE @MENTION NOTIFICATIONS
const createMentionNotifications = async (
  text,
  senderId,
  commentId,
  videoId,
  onlyUsernames = null
) => {
  try {
    let mentions = extractMentionUsernames(text);

    if (Array.isArray(onlyUsernames)) {
      const allowed = new Set(onlyUsernames);
      mentions = mentions.filter((username) => allowed.has(username));
    }

    if (mentions.length === 0) return;

    const placeholders = mentions.map(() => "?").join(",");

    const [users] = await db.execute(
      `SELECT u.id, u.username
       FROM users u
       INNER JOIN (
         SELECT LOWER(username) AS normalized_username
         FROM users
         WHERE status = 'active'
         GROUP BY LOWER(username)
         HAVING COUNT(*) = 1
       ) unique_users
         ON LOWER(u.username) = unique_users.normalized_username
       WHERE LOWER(u.username) IN (${placeholders})
         AND u.id <> ?
         AND u.status = 'active'`,
      [...mentions, senderId]
    );

    for (const user of users) {
      await db.execute(
        `INSERT INTO notifications
         (user_id, title, message, notification_type)
         VALUES (?, ?, ?, ?)`,
        [
          user.id,
          "You were mentioned",
          `Someone mentioned you in a comment. Comment ID: ${commentId}, Video ID: ${videoId}`,
          "mention"
        ]
      );
    }
  } catch (error) {
    console.error("Mention notification error:", error);
  }
};

// SEARCH ACTIVE USERS FOR @MENTION AUTOCOMPLETE
exports.searchMentionUsers = async (req, res) => {
  try {
    const query = String(req.query.q || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();

    if (!/^[a-z0-9_.-]{1,30}$/.test(query)) {
      return res.json({
        success: true,
        users: []
      });
    }

    const [users] = await db.execute(
      `SELECT u.id, u.username
       FROM users u
       INNER JOIN (
         SELECT LOWER(username) AS normalized_username
         FROM users
         WHERE status = 'active'
         GROUP BY LOWER(username)
         HAVING COUNT(*) = 1
       ) unique_users
         ON LOWER(u.username) = unique_users.normalized_username
       WHERE u.status = 'active'
         AND LEFT(LOWER(u.username), CHAR_LENGTH(?)) = LOWER(?)
         AND u.id <> ?
       ORDER BY u.username ASC
       LIMIT 8`,
      [query, query, req.user.id]
    );

    return res.json({
      success: true,
      users
    });

  } catch (error) {
    console.error("Mention user search error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search users."
    });
  }
};

// CREATE A COMMENT OR REPLY
// ========================================
exports.createComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const videoId = Number(req.body.video_id);
    const { comment_text, parent_id } = req.body;

    if (
      !Number.isInteger(videoId) ||
      videoId <= 0 ||
      typeof comment_text !== "string" ||
      !comment_text.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Video ID and comment text are required."
      });
    }

    const cleanText = comment_text.trim();

    if (cleanText.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Comment cannot exceed 5000 characters."
      });
    }

    const originalLanguage = detectLanguage(cleanText);
    const moderationResult = moderateComment(cleanText);

    if (!moderationResult.allowed) {
      return res.status(400).json({
        success: false,
        message: moderationResult.message
      });
    }

    const [videos] = await db.execute(
      "SELECT id FROM videos WHERE id = ?",
      [videoId]
    );

    if (videos.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Video not found."
      });
    }

    let parentId = null;

    if (
      parent_id !== undefined &&
      parent_id !== null &&
      parent_id !== ""
    ) {
      parentId = Number(parent_id);

      if (!Number.isInteger(parentId) || parentId <= 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid parent comment ID."
        });
      }

      const [parents] = await db.execute(
        `SELECT id
         FROM comments
         WHERE id = ?
           AND video_id = ?
           AND is_deleted = 0`,
        [parentId, videoId]
      );

      if (parents.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Parent comment not found."
        });
      }
    }

    const [duplicates] = await db.execute(
      `SELECT id
       FROM comments
       WHERE user_id = ?
         AND video_id = ?
         AND LOWER(TRIM(comment_text)) = LOWER(?)
         AND parent_id <=> ?
         AND is_deleted = 0
         AND created_at >= DATE_SUB(NOW(), INTERVAL 60 SECOND)
       LIMIT 1`,
      [userId, videoId, cleanText, parentId]
    );

    if (duplicates.length > 0) {
      return res.status(409).json({
        success: false,
        message: "You have already posted this comment."
      });
    }

    const [result] = await db.execute(
      `INSERT INTO comments
       (user_id, video_id, parent_id, comment_text, original_language)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, videoId, parentId, cleanText, originalLanguage]
    );

    const commentId = result.insertId;

    // Notify users mentioned in the comment.
    await createMentionNotifications(
      cleanText,
      userId,
      commentId,
      videoId
    );

    return res.status(201).json({
      success: true,
      message: parentId
        ? "Reply posted successfully."
        : "Comment posted successfully.",
      commentId,
      original_language: originalLanguage
    });

  } catch (error) {
    console.error("Create comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to post comment."
    });
  }
};

// ========================================
// GET COMMENTS FOR A VIDEO
// ========================================
exports.getVideoComments = async (req, res) => {
  try {
    const videoId = Number(req.params.videoId);
    const userId = req.user?.id || 0;

    if (!Number.isInteger(videoId) || videoId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid video ID."
      });
    }

    const [comments] = await db.execute(
      `SELECT
          c.id,
          c.user_id,
          c.video_id,
          c.parent_id,
          c.comment_text,
          c.original_language,
          c.is_edited,
          c.created_at,
          c.updated_at,
          u.username,
          u.profile_picture,
          u.location,
          COALESCE(r.likes, 0) AS likes,
          COALESCE(r.dislikes, 0) AS dislikes,
          ur.reaction AS user_reaction
       FROM comments c
       JOIN users u ON c.user_id = u.id
       LEFT JOIN (
          SELECT
            comment_id,
            SUM(reaction = 'like') AS likes,
            SUM(reaction = 'dislike') AS dislikes
          FROM comment_reactions
          GROUP BY comment_id
       ) r ON r.comment_id = c.id
       LEFT JOIN comment_reactions ur
          ON ur.comment_id = c.id
          AND ur.user_id = ?
       WHERE c.video_id = ?
         AND c.is_deleted = 0
       ORDER BY c.created_at DESC`,
      [userId, videoId]
    );

    return res.json({
      success: true,
      total: comments.length,
      comments
    });

  } catch (error) {
    console.error("Get comments error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load comments."
    });
  }
};

// ========================================
// EDIT OWN COMMENT OR REPLY
// EDITING ALLOWED WITHIN 15 MINUTES
// ========================================
exports.editComment = async (req, res) => {
  let connection;
  let transactionStarted = false;
  let notificationData = null;

  try {
    const userId = req.user.id;
    const commentId = Number(req.params.commentId);
    const { comment_text } = req.body;

    if (!Number.isInteger(commentId) || commentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID."
      });
    }

    if (typeof comment_text !== "string" || !comment_text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Comment text is required."
      });
    }

    const newText = comment_text.trim();

    if (newText.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Comment cannot exceed 5000 characters."
      });
    }

    const moderationResult = moderateComment(newText);

    if (!moderationResult.allowed) {
      return res.status(400).json({
        success: false,
        message: moderationResult.message
      });
    }

    const originalLanguage = detectLanguage(newText);

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    // Lock the comment so simultaneous edits cannot corrupt its history.
    const [comments] = await connection.execute(
      `SELECT
         id,
         comment_text,
         video_id,
         created_at,
         (created_at > DATE_SUB(NOW(), INTERVAL ${EDIT_TIME_LIMIT_MINUTES} MINUTE)) AS can_edit
       FROM comments
       WHERE id = ?
         AND user_id = ?
         AND is_deleted = 0
       FOR UPDATE`,
      [commentId, userId]
    );

    if (comments.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Comment not found or you are not authorized to edit it."
      });
    }

    const comment = comments[0];
    const oldText = comment.comment_text;

    if (oldText === newText) {
      await connection.commit();
      transactionStarted = false;

      return res.json({
        success: true,
        message: "No changes were made."
      });
    }

    if (!Number(comment.can_edit)) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(403).json({
        success: false,
        message: `Comments can only be edited within ${EDIT_TIME_LIMIT_MINUTES} minutes of posting.`
      });
    }

    // Save old text and update the comment atomically.
    await connection.execute(
      `INSERT INTO comment_history (comment_id, old_text)
       VALUES (?, ?)`,
      [commentId, oldText]
    );

    const [updateResult] = await connection.execute(
      `UPDATE comments
       SET comment_text = ?,
           original_language = ?,
           is_edited = 1
       WHERE id = ?
         AND user_id = ?
         AND is_deleted = 0`,
      [newText, originalLanguage, commentId, userId]
    );

    if (updateResult.affectedRows !== 1) {
      throw new Error("Comment update did not affect exactly one row.");
    }

    await connection.commit();
    transactionStarted = false;

    const oldMentions = new Set(extractMentionUsernames(oldText));
    const newMentions = extractMentionUsernames(newText);
    const newlyMentioned = newMentions.filter(
      (username) => !oldMentions.has(username)
    );

    notificationData = {
      userId,
      commentId,
      videoId: comment.video_id,
      newText,
      newlyMentioned
    };

    return res.json({
      success: true,
      message: "Comment updated successfully.",
      comment: {
        id: commentId,
        comment_text: newText,
        original_language: originalLanguage,
        is_edited: 1
      }
    });

  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Comment edit rollback error:", rollbackError);
      }
    }

    console.error("Edit comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to edit comment."
    });

  } finally {
    if (connection) {
      connection.release();
    }

    if (notificationData) {
      await createMentionNotifications(
        notificationData.newText,
        notificationData.userId,
        notificationData.commentId,
        notificationData.videoId,
        notificationData.newlyMentioned
      );
    }
  }
};

// GET COMMENT EDIT HISTORY
// ========================================
exports.getCommentHistory = async (req, res) => {
  try {
    const commentId = Number(req.params.commentId);

    if (!Number.isInteger(commentId) || commentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID."
      });
    }

    const [comments] = await db.execute(
      `SELECT id
       FROM comments
       WHERE id = ?
         AND is_deleted = 0`,
      [commentId]
    );

    if (comments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found."
      });
    }

    const [history] = await db.execute(
      `SELECT old_text, edited_at
       FROM comment_history
       WHERE comment_id = ?
       ORDER BY edited_at DESC`,
      [commentId]
    );

    return res.json({
      success: true,
      total: history.length,
      history
    });

  } catch (error) {
    console.error("Comment history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load comment history."
    });
  }
};

// ========================================
// DELETE OWN COMMENT OR REPLY
// ========================================
exports.deleteComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const commentId = Number(req.params.commentId);

    if (!Number.isInteger(commentId) || commentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID."
      });
    }

    const [comments] = await db.execute(
      `SELECT id
       FROM comments
       WHERE id = ?
         AND user_id = ?
         AND is_deleted = 0`,
      [commentId, userId]
    );

    if (comments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found or you are not authorized to delete it."
      });
    }

    const [descendants] = await db.execute(
      `WITH RECURSIVE comment_tree AS (
         SELECT id
         FROM comments
         WHERE id = ? AND is_deleted = 0

         UNION ALL

         SELECT c.id
         FROM comments c
         INNER JOIN comment_tree ct ON c.parent_id = ct.id
         WHERE c.is_deleted = 0
       )
       SELECT id FROM comment_tree`,
      [commentId]
    );

    const ids = descendants.map((comment) => comment.id);

    if (ids.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found."
      });
    }

    const placeholders = ids.map(() => "?").join(",");

    await db.execute(
      `UPDATE comments
       SET is_deleted = 1
       WHERE id IN (${placeholders})`,
      ids
    );

    return res.json({
      success: true,
      message: "Comment and its replies deleted successfully.",
      deletedCount: ids.length
    });

  } catch (error) {
    console.error("Delete comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete comment."
    });
  }
};

// ========================================
// LIKE / DISLIKE A COMMENT
// ========================================
exports.toggleReaction = async (req, res) => {
  try {
    const userId = req.user.id;
    const commentId = Number(req.params.commentId);
    const { reaction } = req.body;

    if (!Number.isInteger(commentId) || commentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID."
      });
    }

    if (!["like", "dislike"].includes(reaction)) {
      return res.status(400).json({
        success: false,
        message: "Reaction must be like or dislike."
      });
    }

    const [comments] = await db.execute(
      `SELECT id FROM comments
       WHERE id = ? AND is_deleted = 0`,
      [commentId]
    );

    if (comments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found."
      });
    }

    const [existing] = await db.execute(
      `SELECT id, reaction
       FROM comment_reactions
       WHERE comment_id = ? AND user_id = ?`,
      [commentId, userId]
    );

    let userReaction = reaction;

    if (existing.length > 0) {
      if (existing[0].reaction === reaction) {
        await db.execute(
          "DELETE FROM comment_reactions WHERE id = ?",
          [existing[0].id]
        );

        userReaction = null;
      } else {
        await db.execute(
          "UPDATE comment_reactions SET reaction = ? WHERE id = ?",
          [reaction, existing[0].id]
        );
      }
    } else {
      await db.execute(
        `INSERT INTO comment_reactions
         (comment_id, user_id, reaction)
         VALUES (?, ?, ?)`,
        [commentId, userId, reaction]
      );
    }

    const [counts] = await db.execute(
      `SELECT
        SUM(reaction = 'like') AS likes,
        SUM(reaction = 'dislike') AS dislikes
       FROM comment_reactions
       WHERE comment_id = ?`,
      [commentId]
    );

    return res.json({
      success: true,
      message: "Reaction updated successfully.",
      likes: Number(counts[0].likes || 0),
      dislikes: Number(counts[0].dislikes || 0),
      user_reaction: userReaction
    });

  } catch (error) {
    console.error("Toggle reaction error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update reaction."
    });
  }
};

// ========================================
// REPORT A COMMENT
// ========================================
exports.reportComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const commentId = Number(req.params.commentId);
    const { reason, details } = req.body;

    const allowedReasons = [
      "Spam",
      "Harassment",
      "Hate speech",
      "Violence",
      "Sexual content",
      "Misinformation",
      "Other"
    ];

    if (!Number.isInteger(commentId) || commentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID."
      });
    }

    if (
      typeof reason !== "string" ||
      !allowedReasons.includes(reason)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid report reason."
      });
    }

    if (
      details !== undefined &&
      details !== null &&
      typeof details !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid report details."
      });
    }

    const cleanDetails = details ? details.trim() : "";

    if (cleanDetails.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Report details cannot exceed 1000 characters."
      });
    }

    const [comments] = await db.execute(
      `SELECT id, user_id
       FROM comments
       WHERE id = ? AND is_deleted = 0`,
      [commentId]
    );

    if (comments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found."
      });
    }

    if (Number(comments[0].user_id) === Number(userId)) {
      return res.status(400).json({
        success: false,
        message: "You cannot report your own comment."
      });
    }

    const [existingReports] = await db.execute(
      `SELECT id
       FROM comment_reports
       WHERE comment_id = ? AND reporter_id = ?`,
      [commentId, userId]
    );

    if (existingReports.length > 0) {
      return res.status(409).json({
        success: false,
        message: "You have already reported this comment."
      });
    }

    await db.execute(
      `INSERT INTO comment_reports
       (comment_id, reporter_id, reason, details)
       VALUES (?, ?, ?, ?)`,
      [commentId, userId, reason, cleanDetails || null]
    );

    return res.status(201).json({
      success: true,
      message: "Comment reported successfully. Our team will review it."
    });

  } catch (error) {
    console.error("Report comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to report comment."
    });
  }
};

// ========================================
// TRANSLATE A COMMENT
// ========================================
exports.translateComment = async (req, res) => {
  try {
    const userId = req.user.id;
    const commentId = Number(req.params.commentId);

    if (!Number.isInteger(commentId) || commentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID."
      });
    }

    const [comments] = await db.execute(
      `SELECT
         c.comment_text,
         c.original_language,
         u.preferred_language
       FROM comments c
       JOIN users u ON u.id = ?
       WHERE c.id = ?
         AND c.is_deleted = 0`,
      [userId, commentId]
    );

    if (comments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Comment not found."
      });
    }

    const comment = comments[0];

    const originalText = comment.comment_text;
    const sourceLanguage = comment.original_language || "en";
    const targetLanguage = comment.preferred_language || "en";

    if (sourceLanguage === targetLanguage) {
      return res.json({
        success: true,
        translatedText: originalText,
        originalLanguage: sourceLanguage,
        targetLanguage,
        alreadyTranslated: false
      });
    }

    if (Buffer.byteLength(originalText, "utf8") > 500) {
      return res.status(400).json({
        success: false,
        message: "This comment is too long for one translation request."
      });
    }

    const params = new URLSearchParams({
      q: originalText,
      langpair: `${sourceLanguage}|${targetLanguage}`,
      mt: "1"
    });

    const response = await fetch(
      `https://api.mymemory.translated.net/get?${params.toString()}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json"
        },
        signal: AbortSignal.timeout(15000)
      }
    );

    if (!response.ok) {
      throw new Error(`Translation service returned ${response.status}`);
    }

    const data = await response.json();

    if (
      data.responseStatus !== 200 ||
      !data.responseData?.translatedText
    ) {
      console.error("MyMemory response:", data.responseDetails);

      return res.status(502).json({
        success: false,
        message: "Translation service could not translate this comment."
      });
    }

    return res.json({
      success: true,
      translatedText: data.responseData.translatedText,
      originalLanguage: sourceLanguage,
      targetLanguage,
      alreadyTranslated: false
    });

  } catch (error) {
    console.error("Translate comment error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to translate comment right now."
    });
  }
};
