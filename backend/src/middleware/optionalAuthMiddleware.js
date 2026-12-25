const jwt = require("jsonwebtoken");
const db = require("../config/db");

const optionalAuthMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.split(" ")[1];

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const [users] = await db.execute(
        "SELECT id, token_version, status FROM users WHERE id = ?",
        [decoded.id]
      );

      if (
        users.length &&
        users[0].status === "active" &&
        (decoded.tokenVersion ?? 0) === users[0].token_version
      ) {
        req.user = decoded;
      }
    }
  } catch (error) {
    // Allow guests to view comments even if the token is invalid.
  }

  next();
};

module.exports = optionalAuthMiddleware;