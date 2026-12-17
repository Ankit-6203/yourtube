
const commentAttempts = new Map();

const WINDOW_MS = 60 * 1000;
const MAX_COMMENTS = 5;

const commentRateLimit = (req, res, next) => {
  const userId = req.user?.id;

  if (!userId) {
    return res.status(401).json({
      success: false,
      message: "Please log in to comment."
    });
  }

  const now = Date.now();
  const key = String(userId);

  let attempts = commentAttempts.get(key) || [];

  // Remove attempts older than 60 seconds
  attempts = attempts.filter(
    (timestamp) => now - timestamp < WINDOW_MS
  );

  if (attempts.length >= MAX_COMMENTS) {
    const retryAfter = Math.ceil(
      (WINDOW_MS - (now - attempts[0])) / 1000
    );

    commentAttempts.set(key, attempts);

    res.set("Retry-After", String(retryAfter));

    return res.status(429).json({
      success: false,
      message: `Too many comments. Please try again after ${retryAfter} seconds.`
    });
  }

  attempts.push(now);
  commentAttempts.set(key, attempts);

  next();
};

module.exports = commentRateLimit;
