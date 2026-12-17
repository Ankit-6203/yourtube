
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const {
  getReportedComments,
  updateReportStatus
} = require("../controllers/adminCommentController");

// All routes require login and admin role
router.use(verifyToken, adminMiddleware);

// Get all reported comments
router.get("/reports", getReportedComments);

// Update report status
router.put("/reports/:reportId/status", updateReportStatus);

module.exports = router;
