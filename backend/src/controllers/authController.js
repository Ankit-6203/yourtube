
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
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Username, email and password are required."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters long."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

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
      [username.trim(), normalizedEmail, hashedPassword]
    );

    res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: {
        id: result.insertId,
        username: username.trim(),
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

    res.status(500).json({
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
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const [users] = await db.execute(
      `SELECT
        id,
        username,
        email,
        password_hash,
        role,
        status
       FROM users
       WHERE email = ?`,
      [normalizedEmail]
    );

    // Unknown email: no login_history row can be inserted
    // because login_history.user_id is required.
    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const user = users[0];

    // Verify password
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

    // Reject blocked users
    if (user.status === "blocked") {
      await saveLoginHistory(req, user.id, "failed");

      return res.status(403).json({
        success: false,
        message: "Your account has been blocked."
      });
    }

    // Reject deleted users
    if (user.status === "deleted") {
      await saveLoginHistory(req, user.id, "failed");

      return res.status(403).json({
        success: false,
        message: "Your account has been deleted. Login is not allowed."
      });
    }

    // Record successful login
    await saveLoginHistory(req, user.id, "success");

    // Generate JWT token
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET,
      {
        expiresIn: "1d"
      }
    );

    res.json({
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

    res.status(500).json({
      success: false,
      message: "Login failed. Please try again."
    });
  }
};

module.exports = {
  register,
  login
};
