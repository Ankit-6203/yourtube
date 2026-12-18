const db = require("../config/db");

const logAdminAction = async (connection, req, {
  action,
  targetType,
  targetId = null,
  details = null
}) => {
  const adminId = req.user?.id || null;

  const ipAddress =
    req.ip ||
    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
    null;

  const userAgent = req.headers["user-agent"] || null;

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
