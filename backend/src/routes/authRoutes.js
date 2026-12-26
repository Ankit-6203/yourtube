const express = require("express");
const createRateLimit = require("../middleware/requestRateLimit");
const router = express.Router();

const { register } = require("../controllers/authController");

const {
  login,
  verifyOtp,
  resendOtp
} = require("../controllers/loginOtpController");

const getIp = (req) =>
  req.ip || req.socket?.remoteAddress || "unknown";

const loginRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: "login",
  keyGenerator: getIp,
  message: "Too many login attempts. Please try again later."
});

const registerRateLimit = createRateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  keyPrefix: "register",
  keyGenerator: getIp,
  message: "Too many registration attempts. Please try again later."
});

const verifyOtpRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: "login-otp-verify",
  keyGenerator: getIp,
  message: "Too many OTP verification attempts. Please try again later."
});

const resendOtpRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyPrefix: "login-otp-resend",
  keyGenerator: getIp,
  message: "Too many OTP resend requests. Please try again later."
});

router.post("/register", registerRateLimit, register);
router.post("/login", loginRateLimit, login);
router.post("/verify-otp", verifyOtpRateLimit, verifyOtp);
router.post("/resend-otp", resendOtpRateLimit, resendOtp);

module.exports = router;
