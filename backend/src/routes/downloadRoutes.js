const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");

const {
  getDownloadQuota,
  getDownloadHistory,
  downloadVideo
} = require("../controllers/downloadController");

// All download routes require login.
router.use(verifyToken);

// Get current user's daily download quota.
router.get("/quota", getDownloadQuota);

// Get current user's download history.
router.get("/history", getDownloadHistory);

// Download a specific video.
router.get("/:id", downloadVideo);

module.exports = router;
