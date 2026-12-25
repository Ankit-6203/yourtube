
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const requireAdmin = require("../middleware/adminMiddleware");
const upload = require("../middleware/uploadMiddleware");

const checkVideoAccess = require("../middleware/subscriptionMiddleware");

const {
  createStreamTicket,
  streamVideo
} = require("../controllers/videoStreamController");


const db = require("../config/db");

const {
  getVideoReactions,
  getMyVideoReaction,
  setVideoReaction
} = require("../controllers/videoReactionController");


// Watch history controllers
const {
  saveWatchProgress,
  getWatchProgress,
  getAllWatchHistory,
  deleteWatchHistory
} = require("../controllers/watchHistoryController");

// Video controllers
const {
  createVideo,
  getPublishedVideos,
  getAllVideos,
  updateVideo,
  updateVideoStatus,
  getPublishedVideoById,
  uploadVideo
} = require("../controllers/videoController");


// ========================================
// PUBLIC ROUTES
// ========================================

router.get(
  "/:id/stream-ticket",
  verifyToken,
  checkVideoAccess,
  createStreamTicket
);

router.get("/:id/stream", streamVideo);

// Get all published videos
router.get("/", getPublishedVideos);

// Get all categories
router.get("/categories", async (req, res) => {
  try {
    const [categories] = await db.execute(
      "SELECT id, name FROM categories ORDER BY name"
    );

    return res.json({
      success: true,
      categories
    });

  } catch (error) {
    console.error("Categories error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load categories."
    });
  }
});


// Video reactions
router.get("/:id/reactions", getVideoReactions);
router.get("/:id/reactions/me", verifyToken, getMyVideoReaction);
router.post("/:id/reactions", verifyToken, setVideoReaction);

// Get one published video
router.get("/:id", getPublishedVideoById);


// ========================================
// WATCH HISTORY ROUTES
// ========================================
// Delete one video from watch history
router.delete("/:id/history", verifyToken, deleteWatchHistory);
// Get all watch history for logged-in user
router.get("/history/all", verifyToken, getAllWatchHistory);

// Get progress of one video
router.get("/:id/progress", verifyToken, getWatchProgress);

// Save progress of one video
router.post("/:id/progress", verifyToken, saveWatchProgress);


// ========================================
// ADMIN ROUTES
// ========================================

// Get all videos (admin)
router.get("/admin/all", verifyToken, requireAdmin, getAllVideos);

// Create a video
router.post("/", verifyToken, requireAdmin, createVideo);

// Upload a video
router.post(
  "/upload",
  verifyToken,
  requireAdmin,
  upload.single("video"),
  uploadVideo
);

// Update video details
router.put("/:id", verifyToken, requireAdmin, updateVideo);

// Publish, draft or archive a video
router.patch(
  "/:id/status",
  verifyToken,
  requireAdmin,
  updateVideoStatus
);


module.exports = router;
