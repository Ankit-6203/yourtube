
const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// ======================================
// GET DEVICE AND BROWSER INFORMATION
// ======================================
const getClientDetails = (req) => {
  const userAgent = req.headers["user-agent"] || "";

  let browser = "Unknown";
  let operatingSystem = "Unknown";
  let deviceType = "Desktop";

  // Browser detection
  if (/Edg/i.test(userAgent)) {
    browser = "Microsoft Edge";
  } else if (/Chrome/i.test(userAgent) && !/Chromium/i.test(userAgent)) {
    browser = "Google Chrome";
  } else if (/Firefox/i.test(userAgent)) {
    browser = "Mozilla Firefox";
  } else if (/Safari/i.test(userAgent) && !/Chrome|Chromium/i.test(userAgent)) {
    browser = "Safari";
  } else if (/Opera|OPR/i.test(userAgent)) {
    browser = "Opera";
  }

  // Operating system detection
  if (/Windows/i.test(userAgent)) {
    operatingSystem = "Windows";
  } else if (/Mac OS|Macintosh/i.test(userAgent)) {
    operatingSystem = "macOS";
  } else if (/Android/i.test(userAgent)) {
    operatingSystem = "Android";
  } else if (/iPhone|iPad|iPod/i.test(userAgent)) {
    operatingSystem = "iOS";
  } else if (/Linux/i.test(userAgent)) {
    operatingSystem = "Linux";
  }

  // Device detection
  if (/iPad|Tablet/i.test(userAgent)) {
    deviceType = "Tablet";
  } else if (/Mobile|iPhone|Android/i.test(userAgent)) {
    deviceType = "Mobile";
  }

  let ipAddress = req.ip || req.socket?.remoteAddress || null;

  if (ipAddress && ipAddress.startsWith("::ffff:")) {
    ipAddress = ipAddress.replace("::ffff:", "");
  }

  return {
    ipAddress,
    browser,
    operatingSystem,
    deviceType
  };
};

// ======================================
// SAVE LOGIN HISTORY
// ======================================
const saveLoginHistory = async (req, userId, loginStatus) => {
  try {
    if (!userId) return;

    const details = getClientDetails(req);

    await db.execute(
      `INSERT INTO login_history
       (user_id, ip_address, browser, operating_system,
        device_type, login_status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        userId,
        details.ipAddress,
        details.browser,
        details.operatingSystem,
        details.deviceType,
        loginStatus
      ]
    );
  } catch (error) {
    // Login should continue even if activity logging fails.
    console.error("Login history error:", error);
  }
};

// ======================================
// 1. REGISTER USER
// ======================================
const register = async (req, res) => {
  try {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request body."
      });
    }

    const { username, email, password } = body;

    if (
      typeof username !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Username, email and password must be text."
      });
    }

    const normalizedUsername = username.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedUsername || !normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: "Username, email and password are required."
      });
    }

    if (normalizedUsername.length < 2 || normalizedUsername.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Username must be between 2 and 100 characters."
      });
    }

    if (
      normalizedEmail.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address (maximum 150 characters)."
      });
    }

    if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters and no more than 72 UTF-8 bytes."
      });
    }

    const [existingUsers] = await db.execute(
      "SELECT id FROM users WHERE email = ?",
      [normalizedEmail]
    );

    if (existingUsers.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const [result] = await db.execute(
      `INSERT INTO users
       (username, email, password_hash, status)
       VALUES (?, ?, ?, 'active')`,
      [normalizedUsername, normalizedEmail, hashedPassword]
    );

    return res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: {
        id: result.insertId,
        username: normalizedUsername,
        email: normalizedEmail,
        status: "active"
      }
    });

  } catch (error) {
    console.error("Registration error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "Email is already registered."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Registration failed. Please try again."
    });
  }
};

// ======================================
// 2. LOGIN USER
// ======================================
const login = async (req, res) => {
  try {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request body."
      });
    }

    const { email, password } = body;

    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({
        success: false,
        message: "Email and password must be text."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    if (
      normalizedEmail.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address."
      });
    }

    if (Buffer.byteLength(password, "utf8") > 72) {
      return res.status(400).json({
        success: false,
        message: "Password exceeds the maximum supported length."
      });
    }

    const [users] = await db.execute(
      `SELECT
        id,
        username,
        email,
        password_hash,
        role,
        status,
        token_version
       FROM users
       WHERE email = ?`,
      [normalizedEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const user = users[0];

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!isPasswordValid) {
      await saveLoginHistory(req, user.id, "failed");

      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (user.status === "blocked") {
      await saveLoginHistory(req, user.id, "failed");

      return res.status(403).json({
        success: false,
        message: "Your account has been blocked."
      });
    }

    if (user.status === "deleted") {
      await saveLoginHistory(req, user.id, "failed");

      return res.status(403).json({
        success: false,
        message: "Your account has been deleted. Login is not allowed."
      });
    }

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is not configured.");

      return res.status(500).json({
        success: false,
        message: "Authentication service is not configured."
      });
    }

    await saveLoginHistory(req, user.id, "success");

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        tokenVersion: user.token_version
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d"
      }
    );

    return res.json({
      success: true,
      message: "Login successful!",
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status
      }
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed. Please try again."
    });
  }
};

module.exports = {
  register,
  login
};
