
const express = require("express");
const bcrypt = require("bcryptjs");
const createRateLimit = require("../middleware/requestRateLimit");
const router = express.Router();

const db = require("../config/db");
const verifyToken = require("../middleware/authMiddleware");
const {
  listDevices,
  revokeDevice,
  registerDevice
} = require("../controllers/trustedDeviceController");


// GET USER PROFILE
router.get("/profile", verifyToken, async (req, res) => {
  try {
    const [users] = await db.execute(
      `SELECT id, username, email, profile_picture,
              location, preferred_language, role
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    res.json({
      success: true,
      user: users[0]
    });

  } catch (error) {
    console.error("Profile error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load profile."
    });
  }
});

// UPDATE USER PROFILE
router.put("/profile", verifyToken, async (req, res) => {
  try {
    const body = req.body;

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request body."
      });
    }

    const {
      username,
      location,
      preferred_language,
      profile_picture
    } = body;

    if (typeof username !== "string") {
      return res.status(400).json({
        success: false,
        message: "Username must be text."
      });
    }

    const normalizedUsername = username.trim();

    if (normalizedUsername.length < 2 || normalizedUsername.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Username must be between 2 and 100 characters."
      });
    }

    if (
      location !== undefined &&
      location !== null &&
      typeof location !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Location must be text."
      });
    }

    const normalizedLocation =
      typeof location === "string" ? location.trim() : "";

    if (normalizedLocation.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Location cannot exceed 150 characters."
      });
    }

    if (
      preferred_language !== undefined &&
      preferred_language !== null &&
      typeof preferred_language !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Preferred language must be text."
      });
    }

    const normalizedLanguage =
      typeof preferred_language === "string" && preferred_language.trim()
        ? preferred_language.trim()
        : "English";

    if (normalizedLanguage.length > 20) {
      return res.status(400).json({
        success: false,
        message: "Preferred language cannot exceed 20 characters."
      });
    }

    if (
      profile_picture !== undefined &&
      profile_picture !== null &&
      typeof profile_picture !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Profile picture must be a valid text value."
      });
    }

    const normalizedProfilePicture =
      typeof profile_picture === "string" ? profile_picture.trim() : "";

    if (normalizedProfilePicture.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Profile picture value cannot exceed 500 characters."
      });
    }

    if (normalizedProfilePicture) {
      try {
        const pictureUrl = new URL(normalizedProfilePicture);

        if (
          pictureUrl.protocol !== "https:" ||
          !pictureUrl.hostname ||
          pictureUrl.username ||
          pictureUrl.password
        ) {
          throw new Error("Invalid profile picture URL.");
        }
      } catch {
        return res.status(400).json({
          success: false,
          message: "Profile picture must be a valid HTTPS URL."
        });
      }
    }

    await db.execute(
      `UPDATE users
       SET username = ?,
           location = ?,
           preferred_language = ?,
           profile_picture = ?
       WHERE id = ?`,
      [
        normalizedUsername,
        normalizedLocation || null,
        normalizedLanguage,
        normalizedProfilePicture || null,
        req.user.id
      ]
    );

    const [updatedUsers] = await db.execute(
      `SELECT id, username, email, profile_picture,
              location, preferred_language, role
       FROM users
       WHERE id = ?`,
      [req.user.id]
    );

    if (updatedUsers.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    return res.json({
      success: true,
      message: "Profile updated successfully!",
      user: updatedUsers[0]
    });

  } catch (error) {
    console.error("Profile update error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update profile."
    });
  }
});


// LOGIN HISTORY
const loginHistoryRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  keyPrefix: "login-history",
  keyGenerator: (req) => String(req.user.id),
  message: "Too many login history requests. Please try again later."
});

router.get("/login-history", verifyToken, loginHistoryRateLimit, async (req, res) => {
  try {
    const [history] = await db.execute(
      `SELECT id, ip_address, browser, operating_system,
              device_type, location, login_status, created_at
       FROM login_history
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 50`,
      [req.user.id]
    );

    return res.json({
      success: true,
      history
    });
  } catch (error) {
    console.error("Login history fetch error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load login history."
    });
  }
});

// CHANGE PASSWORD
const passwordChangeRateLimit = createRateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyPrefix: "password-change",
  keyGenerator: (req) => String(req.user.id),
  message: "Too many password change attempts. Please try again later."
});

router.put(
  "/change-password",
  verifyToken,
  passwordChangeRateLimit,
  async (req, res) => {
    try {
      const body = req.body;

      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return res.status(400).json({
          success: false,
          message: "Invalid request body."
        });
      }

      const { currentPassword, newPassword } = body;

      if (
        typeof currentPassword !== "string" ||
        typeof newPassword !== "string" ||
        !currentPassword ||
        !newPassword
      ) {
        return res.status(400).json({
          success: false,
          message: "Current password and new password are required."
        });
      }

      if (
        newPassword.length < 8 ||
        Buffer.byteLength(newPassword, "utf8") > 72
      ) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 8 characters and no more than 72 UTF-8 bytes."
        });
      }

      const [users] = await db.execute(
        "SELECT password_hash FROM users WHERE id = ?",
        [req.user.id]
      );

      if (!users.length) {
        return res.status(404).json({
          success: false,
          message: "User account not found."
        });
      }

      const isCurrentPasswordValid = await bcrypt.compare(
        currentPassword,
        users[0].password_hash
      );

      if (!isCurrentPasswordValid) {
        return res.status(400).json({
          success: false,
          message: "Current password is incorrect."
        });
      }

      const isSamePassword = await bcrypt.compare(
        newPassword,
        users[0].password_hash
      );

      if (isSamePassword) {
        return res.status(400).json({
          success: false,
          message: "New password must be different from your current password."
        });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 12);

      const [result] = await db.execute(
        `UPDATE users
         SET password_hash = ?,
             token_version = token_version + 1
         WHERE id = ?`,
        [hashedPassword, req.user.id]
      );

      if (!result.affectedRows) {
        return res.status(404).json({
          success: false,
          message: "User account not found."
        });
      }

      return res.json({
        success: true,
        message: "Password changed successfully. Please log in again."
      });
    } catch (error) {
      console.error("Change password error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to change password. Please try again."
      });
    }
  }
);

// TRUSTED DEVICE MANAGEMENT
router.get("/devices", verifyToken, listDevices);
router.post("/devices/register", verifyToken, registerDevice);
router.delete("/devices/:id", verifyToken, revokeDevice);

// Export router after registering all routes
module.exports = router;
