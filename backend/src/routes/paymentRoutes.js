const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");

const {
  createOrder,
  verifyPayment,
  handleWebhook,
  getPaymentHistory
} = require("../controllers/paymentController");

// Razorpay webhook is verified using its raw request body.
// This endpoint is authenticated by Razorpay's webhook signature.
router.post("/webhook", handleWebhook);

// Authenticated customer payment routes
router.post("/create-order", verifyToken, createOrder);
router.post("/verify", verifyToken, verifyPayment);
router.get("/history", verifyToken, getPaymentHistory);

module.exports = router;
