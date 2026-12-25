const db = require("../config/db");

const logAdminAction = async (connection, req, {
  action,
  targetType,
  targetId = null,
  details = null
}) => {
  const adminId = req.user?.id || null;

  // req.ip respects Express proxy configuration.
  // Never trust a client-supplied forwarded IP header directly.
  const ipAddress = req.ip || req.socket?.remoteAddress || null;

  const rawUserAgent = req.headers["user-agent"];
  const userAgent =
    typeof rawUserAgent === "string"
      ? rawUserAgent.slice(0, 500)
      : null;

  const query = `
    INSERT INTO admin_audit_logs
    (
      admin_id,
      action,
      target_type,
      target_id,
      details,
      ip_address,
      user_agent
    )
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;

  const values = [
    adminId,
    action,
    targetType,
    targetId,
    details ? JSON.stringify(details) : null,
    ipAddress,
    userAgent
  ];

  if (connection) {
    await connection.execute(query, values);
  } else {
    await db.execute(query, values);
  }
};

module.exports = logAdminAction;
