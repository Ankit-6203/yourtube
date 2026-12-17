
const express = require("express");
const router = express.Router();

const db = require("../config/db");
const verifyToken = require("../middleware/authMiddleware");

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
    const {
      username,
      location,
      preferred_language,
      profile_picture
    } = req.body;

    if (!username || !username.trim()) {
      return res.status(400).json({
        success: false,
        message: "Username is required."
      });
    }

    if (username.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: "Username is too long."
      });
    }

    await db.execute(
      `UPDATE users
       SET username = ?,
           location = ?,
           preferred_language = ?,
           profile_picture = ?
       WHERE id = ?`,
      [
        username.trim(),
        location?.trim() || null,
        preferred_language || "English",
        profile_picture?.trim() || null,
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

// Export router after registering all routes
module.exports = router;
