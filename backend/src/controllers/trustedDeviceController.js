const db = require("../config/db");
const crypto = require("crypto");

const MAX_TRUSTED_DEVICES = 3;
const DEVICE_EXPIRY_DAYS = 30;

const hashDeviceToken = (token) =>
  crypto.createHash("sha256").update(token).digest("hex");

const validateDeviceToken = (token) =>
  typeof token === "string" &&
  /^[a-f0-9]{64}$/i.test(token);

exports.listDevices = async (req, res) => {
  try {
    const currentToken = req.headers["x-device-token"];
    const currentHash = validateDeviceToken(currentToken)
      ? hashDeviceToken(currentToken)
      : null;

    const [devices] = await db.execute(
      `SELECT
         id,
         device_name,
         created_at,
         expires_at,
         CASE
           WHEN device_token_hash = ? THEN 1
           ELSE 0
         END AS is_current
       FROM trusted_devices
       WHERE user_id = ?
         AND expires_at > NOW()
       ORDER BY created_at DESC`,
      [currentHash, req.user.id]
    );

    return res.json({
      success: true,
      devices,
      limit: MAX_TRUSTED_DEVICES
    });
  } catch (error) {
    console.error("Trusted device list error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load trusted devices."
    });
  }
};

exports.revokeDevice = async (req, res) => {
  try {
    const deviceId = Number(req.params.id);

    if (!Number.isSafeInteger(deviceId) || deviceId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid device ID."
      });
    }

    const [result] = await db.execute(
      `DELETE FROM trusted_devices
       WHERE id = ? AND user_id = ?`,
      [deviceId, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Trusted device not found."
      });
    }

    return res.json({
      success: true,
      message: "Trusted device revoked successfully."
    });
  } catch (error) {
    console.error("Trusted device revoke error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to revoke trusted device."
    });
  }
};

exports.registerDevice = async (req, res) => {
  let connection;

  try {
    const { deviceToken, deviceName } = req.body || {};

    if (!validateDeviceToken(deviceToken)) {
      return res.status(400).json({
        success: false,
        message: "A valid device token is required."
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

    const userId = req.user.id;
    const tokenHash = hashDeviceToken(deviceToken);
    const normalizedName = deviceName.trim();

    connection = await db.getConnection();
    await connection.beginTransaction();

    // Serialize registrations for the same user.
    await connection.execute(
      "SELECT id FROM users WHERE id = ? FOR UPDATE",
      [userId]
    );

    const [existing] = await connection.execute(
      `SELECT id
       FROM trusted_devices
       WHERE user_id = ? AND device_token_hash = ?
       LIMIT 1`,
      [userId, tokenHash]
    );

    if (existing.length > 0) {
      await connection.execute(
        `UPDATE trusted_devices
         SET device_name = ?,
             expires_at = DATE_ADD(NOW(), INTERVAL ? DAY)
         WHERE id = ? AND user_id = ?`,
        [normalizedName, DEVICE_EXPIRY_DAYS, existing[0].id, userId]
      );

      await connection.commit();

      return res.json({
        success: true,
        message: "Trusted device updated successfully."
      });
    }

    const [countRows] = await connection.execute(
      `SELECT COUNT(*) AS total
       FROM trusted_devices
       WHERE user_id = ? AND expires_at > NOW()`,
      [userId]
    );

    if (Number(countRows[0].total) >= MAX_TRUSTED_DEVICES) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "Maximum 3 trusted devices allowed. Revoke an existing device first.",
        limit: MAX_TRUSTED_DEVICES
      });
    }

    await connection.execute(
      `INSERT INTO trusted_devices
       (user_id, device_name, device_token_hash, expires_at)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))`,
      [userId, normalizedName, tokenHash, DEVICE_EXPIRY_DAYS]
    );

    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Device registered successfully."
    });
  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Device registration rollback error:", rollbackError);
      }
    }

    console.error("Trusted device registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to register this device."
    });
  } finally {
    if (connection) connection.release();
  }
};
