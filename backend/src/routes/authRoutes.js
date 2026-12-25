
const express = require("express");
const createRateLimit = require("../middleware/requestRateLimit");
const router = express.Router();

const {
  register,
  login
} = require("../controllers/authController");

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

router.post("/register", registerRateLimit, register);
router.post("/login", loginRateLimit, login);

module.exports = router;
