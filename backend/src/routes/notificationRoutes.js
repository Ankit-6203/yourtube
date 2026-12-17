
const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");

const {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification
} = require("../controllers/notificationController");

// GET ALL NOTIFICATIONS
router.get("/", verifyToken, getNotifications);

// GET UNREAD COUNT
router.get("/unread-count", verifyToken, getUnreadCount);

// MARK ALL AS READ
router.put("/read-all", verifyToken, markAllAsRead);

// MARK ONE NOTIFICATION AS READ
router.put("/:id/read", verifyToken, markAsRead);

// DELETE ONE NOTIFICATION
router.delete("/:id", verifyToken, deleteNotification);

module.exports = router;
