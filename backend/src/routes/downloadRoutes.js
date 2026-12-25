const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const verifyTrustedDevice = require("../middleware/verifyTrustedDevice");

const {
  getDownloadQuota,
  getDownloadHistory,
  downloadVideo
} = require("../controllers/downloadController");

// Authentication is required for all download-related endpoints.
router.use(verifyToken);

// Metadata can be viewed from any authenticated device.
router.get("/quota", getDownloadQuota);
router.get("/history", getDownloadHistory);

// Actual video downloads require a registered trusted device.
router.get("/:id", verifyTrustedDevice, downloadVideo);

module.exports = router;
