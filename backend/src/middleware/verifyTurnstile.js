
const verifyTurnstile = async (req, res, next) => {
  try {
    const token = req.body.turnstileToken;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Please complete the CAPTCHA."
      });
    }

    const secret = process.env.TURNSTILE_SECRET_KEY;

    if (!secret) {
      console.error("Turnstile secret key is missing.");

      return res.status(500).json({
        success: false,
        message: "CAPTCHA configuration error."
      });
    }

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          secret,
          response: token
        })
      }
    );

    const result = await response.json();

    if (!result.success) {
      return res.status(403).json({
        success: false,
        message: "CAPTCHA verification failed. Please try again."
      });
    }

    next();
  } catch (error) {
    console.error("Turnstile verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify CAPTCHA."
    });
  }
};

module.exports = verifyTurnstile;
