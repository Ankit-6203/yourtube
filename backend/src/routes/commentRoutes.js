
const express = require("express");
const createRateLimit = require("../middleware/requestRateLimit");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const optionalAuthMiddleware = require("../middleware/optionalAuthMiddleware");
const commentRateLimit = require("../middleware/commentRateLimit");
const verifyTurnstile = require("../middleware/verifyTurnstile");

const translationRateLimit = createRateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyPrefix: "comment-translation",
  keyGenerator: (req) => req.user?.id,
  message: "Too many translation requests. Please try again in a minute."
});

const mentionSearchRateLimit = createRateLimit({
  windowMs: 60 * 1000,
  max: 30,
  keyPrefix: "comment-mention-search",
  keyGenerator: (req) => req.user?.id,
  message: "Too many mention searches. Please try again in a minute."
});

const {
  createComment,
  getVideoComments,
  toggleReaction,
  editComment,
  deleteComment,
  reportComment,
  translateComment,
  getCommentHistory,
  searchMentionUsers
} = require("../controllers/commentController");

// SEARCH USERS FOR @MENTIONS
router.get(
  "/mention-users",
  verifyToken,
  mentionSearchRateLimit,
  searchMentionUsers
);

// GET COMMENTS FOR A VIDEO
router.get(
  "/video/:videoId",
  optionalAuthMiddleware,
  getVideoComments
);

// CREATE A COMMENT OR REPLY
router.post(
  "/",
  verifyToken,
  commentRateLimit,
  verifyTurnstile,
  createComment
);

// GET COMMENT EDIT HISTORY
router.get(
  "/:commentId/history",
  optionalAuthMiddleware,
  getCommentHistory
);

// TRANSLATE A COMMENT
router.post(
  "/:commentId/translate",
  verifyToken,
  translationRateLimit,
  translateComment
);

// LIKE / DISLIKE A COMMENT
router.post(
  "/:commentId/reaction",
  verifyToken,
  toggleReaction
);

// EDIT OWN COMMENT OR REPLY
router.put(
  "/:commentId",
  verifyToken,
  editComment
);

// DELETE OWN COMMENT OR REPLY
router.delete(
  "/:commentId",
  verifyToken,
  deleteComment
);

// REPORT A COMMENT
router.post(
  "/:commentId/report",
  verifyToken,
  reportComment
);

module.exports = router;
