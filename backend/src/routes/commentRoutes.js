
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const optionalAuthMiddleware = require("../middleware/optionalAuthMiddleware");
const commentRateLimit = require("../middleware/commentRateLimit");
const verifyTurnstile = require("../middleware/verifyTurnstile");

const {
  createComment,
  getVideoComments,
  toggleReaction,
  editComment,
  deleteComment,
  reportComment,
  translateComment,
  getCommentHistory
} = require("../controllers/commentController");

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
