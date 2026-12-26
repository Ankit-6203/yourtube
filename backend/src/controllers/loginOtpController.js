const crypto = require("crypto");
const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const {
  OTP_EXPIRY_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_RESENDS,
  generateOtp,
  generateChallengeId,
  hashOtp,
  safeCompareHash,
  maskEmail,
  sendLoginOtpEmail
} = require("../services/loginOtpEmailService");

const hashDeviceToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const validDeviceToken = (token) =>
  typeof token === "string" && /^[a-f0-9]{64}$/i.test(token);

const createToken = (user) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      tokenVersion: user.token_version
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
};

const saveLoginHistory = async (req, userId, status) => {
  try {
    const ua = req.headers["user-agent"] || "";
    let ip = req.ip || req.socket?.remoteAddress || null;

    if (ip?.startsWith("::ffff:")) {
      ip = ip.replace("::ffff:", "");
    }

    const browser =
      /Edg/i.test(ua) ? "Microsoft Edge" :
      /Chrome/i.test(ua) ? "Google Chrome" :
      /Firefox/i.test(ua) ? "Mozilla Firefox" :
      /Safari/i.test(ua) ? "Safari" : "Unknown";

    const operatingSystem =
      /Windows/i.test(ua) ? "Windows" :
      /Mac OS|Macintosh/i.test(ua) ? "macOS" :
      /Android/i.test(ua) ? "Android" :
      /iPhone|iPad|iPod/i.test(ua) ? "iOS" :
      /Linux/i.test(ua) ? "Linux" : "Unknown";

    const deviceType =
      /iPad|Tablet/i.test(ua) ? "Tablet" :
      /Mobile|iPhone|Android/i.test(ua) ? "Mobile" : "Desktop";

    await db.execute(
      `INSERT INTO login_history
       (user_id, ip_address, browser, operating_system, device_type, login_status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [userId, ip, browser, operatingSystem, deviceType, status]
    );
  } catch (error) {
    console.error("Login history error:", error.message);
  }
};

const login = async (req, res) => {
  try {
    const { email, password, deviceToken, deviceName } = req.body || {};

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (
      normalizedEmail.length > 150 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizedEmail) ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid login credentials."
      });
    }

    if (!validDeviceToken(deviceToken)) {
      return res.status(400).json({
        success: false,
        message: "A valid browser device identity is required. Refresh the page and try again."
      });
    }

    if (
      typeof deviceName !== "string" ||
      !deviceName.trim() ||
      deviceName.trim().length > 255
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid device name is required."
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: "Authentication service is not configured."
      });
    }

    const [users] = await db.execute(
      `SELECT id, username, email, password_hash, role, status, token_version
       FROM users WHERE email = ? LIMIT 1`,
      [normalizedEmail]
    );

    if (!users.length) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    const user = users[0];

    if (!(await bcrypt.compare(password, user.password_hash))) {
      await saveLoginHistory(req, user.id, "failed");

      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (user.status === "blocked" || user.status === "deleted") {
      await saveLoginHistory(req, user.id, "failed");

      return res.status(403).json({
        success: false,
        message: user.status === "blocked"
          ? "Your account has been blocked."
          : "Your account has been deleted. Login is not allowed."
      });
    }

    const deviceHash = hashDeviceToken(deviceToken);

    const [trustedDevices] = await db.execute(
      `SELECT id FROM trusted_devices
       WHERE user_id = ? AND device_token_hash = ? AND expires_at > NOW()
       LIMIT 1`,
      [user.id, deviceHash]
    );

    if (trustedDevices.length) {
      await db.execute(
        `UPDATE trusted_devices
         SET device_name = ?,
             expires_at = DATE_ADD(NOW(), INTERVAL 30 DAY)
         WHERE id = ? AND user_id = ?`,
        [deviceName.trim(), trustedDevices[0].id, user.id]
      );

      await saveLoginHistory(req, user.id, "success");

      return res.json({
        success: true,
        message: "Login successful!",
        token: createToken(user),
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role,
          status: user.status
        }
      });
    }

    const challengeId = generateChallengeId();
    const otp = generateOtp();
    const otpHash = hashOtp(challengeId, otp);

    await db.execute(
      `UPDATE login_otp_challenges
       SET consumed_at = NOW()
       WHERE user_id = ? AND consumed_at IS NULL`,
      [user.id]
    );

    await db.execute(
      `INSERT INTO login_otp_challenges
       (challenge_id, user_id, device_token_hash, device_name,
        otp_hash, last_sent_at, expires_at)
       VALUES (?, ?, ?, ?, ?, NOW(),
         DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
      [
        challengeId,
        user.id,
        deviceHash,
        deviceName.trim(),
        otpHash,
        OTP_EXPIRY_MINUTES
      ]
    );

    try {
      await sendLoginOtpEmail(user.email, otp);
    } catch (error) {
      await db.execute(
        `UPDATE login_otp_challenges
         SET consumed_at = NOW()
         WHERE challenge_id = ? AND consumed_at IS NULL`,
        [challengeId]
      );

      console.error("Login OTP delivery failed:", error.message);

      return res.status(503).json({
        success: false,
        message: "Verification email could not be sent. Please try again later."
      });
    }

    return res.json({
      success: true,
      requiresOtp: true,
      challengeId,
      maskedEmail: maskEmail(user.email),
      expiresIn: OTP_EXPIRY_MINUTES * 60,
      message: "A verification code has been sent to your registered email."
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed. Please try again."
    });
  }
};

const verifyOtp = async (req, res) => {
  let connection;

  try {
    const { challengeId, otp } = req.body || {};

    if (
      typeof challengeId !== "string" ||
      !/^[a-f0-9]{64}$/i.test(challengeId) ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid challenge ID and 6-digit OTP are required."
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [challenges] = await connection.execute(
      `SELECT c.*, (c.expires_at > NOW()) AS is_unexpired,
              u.id AS account_id, u.username, u.email,
              u.role, u.status, u.token_version
       FROM login_otp_challenges c
       INNER JOIN users u ON u.id = c.user_id
       WHERE c.challenge_id = ?
       LIMIT 1 FOR UPDATE`,
      [challengeId]
    );

    if (!challenges.length) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification session."
      });
    }

    const challenge = challenges[0];

    if (
      challenge.consumed_at ||
      challenge.verified_at ||
      !Number(challenge.is_unexpired) ||
      Number(challenge.attempts) >= OTP_MAX_ATTEMPTS
    ) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "This verification code has expired or is no longer valid. Please log in again."
      });
    }

    if (challenge.status !== "active") {
      await connection.execute(
        `UPDATE login_otp_challenges SET consumed_at = NOW() WHERE id = ?`,
        [challenge.id]
      );
      await connection.commit();

      return res.status(403).json({
        success: false,
        message: "This account is not allowed to log in."
      });
    }

    const submittedHash = hashOtp(challengeId, otp);

    if (!safeCompareHash(challenge.otp_hash, submittedHash)) {
      const nextAttempts = Number(challenge.attempts) + 1;

      await connection.execute(
        `UPDATE login_otp_challenges
         SET attempts = ?, consumed_at = IF(? >= ?, NOW(), consumed_at)
         WHERE id = ?`,
        [nextAttempts, nextAttempts, OTP_MAX_ATTEMPTS, challenge.id]
      );

      await connection.commit();

      return res.status(400).json({
        success: false,
        message: nextAttempts >= OTP_MAX_ATTEMPTS
          ? "Maximum verification attempts reached. Please log in again."
          : `Incorrect verification code. ${OTP_MAX_ATTEMPTS - nextAttempts} attempts remaining.`,
        attemptsRemaining: Math.max(0, OTP_MAX_ATTEMPTS - nextAttempts)
      });
    }

    await connection.execute(
      `UPDATE login_otp_challenges
       SET verified_at = NOW(), consumed_at = NOW()
       WHERE id = ?`,
      [challenge.id]
    );

    let deviceTrusted = false;

    await connection.execute(
      "SELECT id FROM users WHERE id = ? FOR UPDATE",
      [challenge.user_id]
    );

    const [existing] = await connection.execute(
      `SELECT id FROM trusted_devices
       WHERE user_id = ? AND device_token_hash = ? LIMIT 1`,
      [challenge.user_id, challenge.device_token_hash]
    );

    if (existing.length) {
      await connection.execute(
        `UPDATE trusted_devices
         SET device_name = ?,
             expires_at = DATE_ADD(NOW(), INTERVAL 30 DAY)
         WHERE id = ? AND user_id = ?`,
        [challenge.device_name, existing[0].id, challenge.user_id]
      );

      deviceTrusted = true;
    } else {
      const [countRows] = await connection.execute(
        `SELECT COUNT(*) AS total FROM trusted_devices
         WHERE user_id = ? AND expires_at > NOW()`,
        [challenge.user_id]
      );

      if (Number(countRows[0].total) < 3) {
        await connection.execute(
          `INSERT INTO trusted_devices
           (user_id, device_name, device_token_hash, expires_at)
           VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY))`,
          [
            challenge.user_id,
            challenge.device_name,
            challenge.device_token_hash
          ]
        );

        deviceTrusted = true;
      }
    }

    const user = {
      id: challenge.account_id,
      username: challenge.username,
      email: challenge.email,
      role: challenge.role,
      status: challenge.status,
      token_version: challenge.token_version
    };

    const token = createToken(user);

    await connection.commit();

    await saveLoginHistory(req, user.id, "success");

    return res.json({
      success: true,
      message: "Email verified. Login successful!",
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        status: user.status
      },
      deviceTrusted,
      deviceWarning: deviceTrusted
        ? null
        : "You have reached the 3 trusted-device limit. This device was not remembered, so another OTP will be required next time."
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("OTP rollback error:", rollbackError.message);
      }
    }

    console.error("OTP verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify the code. Please try again."
    });
  } finally {
    if (connection) connection.release();
  }
};

const resendOtp = async (req, res) => {
  let connection;

  try {
    const { challengeId } = req.body || {};

    if (
      typeof challengeId !== "string" ||
      !/^[a-f0-9]{64}$/i.test(challengeId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid verification session."
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    const [rows] = await connection.execute(
      `SELECT c.*, (c.expires_at > NOW()) AS is_unexpired,
              u.email, u.status
       FROM login_otp_challenges c
       INNER JOIN users u ON u.id = c.user_id
       WHERE c.challenge_id = ?
       LIMIT 1 FOR UPDATE`,
      [challengeId]
    );

    if (
      !rows.length ||
      rows[0].consumed_at ||
      rows[0].verified_at ||
      rows[0].status !== "active" ||
      !Number(rows[0].is_unexpired)
    ) {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "This verification session is no longer valid. Please log in again."
      });
    }

    const challenge = rows[0];

    if (Number(challenge.resend_count) >= OTP_MAX_RESENDS) {
      await connection.rollback();

      return res.status(429).json({
        success: false,
        message: "Maximum OTP resend limit reached. Please log in again."
      });
    }

    const [cooldownRows] = await connection.execute(
      `SELECT GREATEST(
        0,
        ? - TIMESTAMPDIFF(SECOND, last_sent_at, NOW())
       ) AS remaining
       FROM login_otp_challenges WHERE id = ?`,
      [OTP_RESEND_COOLDOWN_SECONDS, challenge.id]
    );

    const remaining = Number(cooldownRows[0].remaining);

    if (remaining > 0) {
      await connection.rollback();

      return res.status(429).json({
        success: false,
        message: `Please wait ${remaining} seconds before requesting another code.`,
        retryAfter: remaining
      });
    }

    const otp = generateOtp();
    const newHash = hashOtp(challengeId, otp);

    try {
      await sendLoginOtpEmail(challenge.email, otp);
    } catch (error) {
      await connection.rollback();

      console.error("OTP resend delivery failed:", error.message);

      return res.status(503).json({
        success: false,
        message: "Unable to resend verification email. Please try again later."
      });
    }

    await connection.execute(
      `UPDATE login_otp_challenges
       SET otp_hash = ?,
           attempts = 0,
           resend_count = resend_count + 1,
           last_sent_at = NOW(),
           expires_at = DATE_ADD(NOW(), INTERVAL ? MINUTE)
       WHERE id = ?`,
      [newHash, OTP_EXPIRY_MINUTES, challenge.id]
    );

    await connection.commit();

    return res.json({
      success: true,
      message: "A new verification code has been sent.",
      expiresIn: OTP_EXPIRY_MINUTES * 60
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("OTP resend rollback error:", rollbackError.message);
      }
    }

    console.error("OTP resend error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to resend the verification code."
    });
  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  login,
  verifyOtp,
  resendOtp
};
