const crypto = require("crypto");
const db = require("../config/db");

module.exports = async (req, res, next) => {
  try {
    const deviceToken = req.headers["x-device-token"];

    if (
      typeof deviceToken !== "string" ||
      !/^[a-f0-9]{64}$/i.test(deviceToken)
    ) {
      return res.status(403).json({
        success: false,
        message: "This device is not registered. Please log in again."
      });
    }

    const tokenHash = crypto
      .createHash("sha256")
      .update(deviceToken)
      .digest("hex");

    const [devices] = await db.execute(
      `SELECT id
       FROM trusted_devices
       WHERE user_id = ?
         AND device_token_hash = ?
         AND expires_at > NOW()
       LIMIT 1`,
      [req.user.id, tokenHash]
    );

    if (devices.length === 0) {
      return res.status(403).json({
        success: false,
        message: "This device is not trusted or its registration has expired."
      });
    }

    req.trustedDeviceId = devices[0].id;
    next();
  } catch (error) {
    console.error("Trusted device verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify this device."
    });
  }
};
