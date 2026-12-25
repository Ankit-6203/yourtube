const rateLimitStores = new Map();
let requestCounter = 0;

const createRateLimit = ({
  windowMs,
  max,
  message,
  keyPrefix,
  keyGenerator
}) => {
  if (!windowMs || !max || !keyGenerator) {
    throw new Error("Invalid rate limiter configuration.");
  }

  return (req, res, next) => {
    const identity = keyGenerator(req);

    if (!identity) {
      return res.status(400).json({
        success: false,
        message: "Unable to identify this request."
      });
    }

    const key = `${keyPrefix || "general"}:${identity}`;
    const now = Date.now();

    let record = rateLimitStores.get(key);

    if (!record || now >= record.resetAt) {
      record = {
        count: 0,
        resetAt: now + windowMs
      };
    }

    if (record.count >= max) {
      const retryAfter = Math.max(
        1,
        Math.ceil((record.resetAt - now) / 1000)
      );

      res.set("Retry-After", String(retryAfter));

      return res.status(429).json({
        success: false,
        message,
        retryAfter
      });
    }

    record.count += 1;
    rateLimitStores.set(key, record);

    // Opportunistically remove expired entries.
    requestCounter += 1;

    if (requestCounter % 100 === 0) {
      for (const [storedKey, storedRecord] of rateLimitStores) {
        if (now >= storedRecord.resetAt) {
          rateLimitStores.delete(storedKey);
        }
      }
    }

    next();
  };
};

module.exports = createRateLimit;
