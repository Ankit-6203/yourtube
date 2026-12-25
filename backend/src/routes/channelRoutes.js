const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");

const {
  getChannelById,
  getMyChannel,
  updateMyChannel,
  subscribeToChannel,
  unsubscribeFromChannel,
  getSubscriptionStatus,
  getMySubscriptions
} = require("../controllers/channelController");

// Specific routes first
router.get("/my/subscriptions", verifyToken, getMySubscriptions);
router.get("/my", verifyToken, getMyChannel);
router.put("/my", verifyToken, updateMyChannel);

// Public channel details
router.get("/:id", getChannelById);

// Authenticated subscription actions
router.get("/:id/subscription-status", verifyToken, getSubscriptionStatus);
router.post("/:id/subscribe", verifyToken, subscribeToChannel);
router.delete("/:id/subscribe", verifyToken, unsubscribeFromChannel);

module.exports = router;
