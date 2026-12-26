const crypto = require("crypto");

const OTP_EXPIRY_MINUTES = 5;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_RESENDS = 3;

const generateOtp = () =>
  crypto.randomInt(100000, 1000000).toString();

const generateChallengeId = () =>
  crypto.randomBytes(32).toString("hex");

const hashOtp = (challengeId, otp) => {
  const secret = process.env.OTP_SECRET || process.env.JWT_SECRET;

  if (!secret) {
    throw new Error("OTP_SECRET or JWT_SECRET is not configured.");
  }

  return crypto
    .createHmac("sha256", secret)
    .update(`${challengeId}:${otp}`)
    .digest("hex");
};

const safeCompareHash = (first, second) => {
  if (
    typeof first !== "string" ||
    typeof second !== "string" ||
    !/^[a-f0-9]{64}$/i.test(first) ||
    !/^[a-f0-9]{64}$/i.test(second)
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(first, "hex"),
    Buffer.from(second, "hex")
  );
};

const maskEmail = (email) => {
  const [name, domain] = String(email).split("@");

  if (!name || !domain) return "your registered email";

  const visible = name.length > 2 ? name.slice(0, 2) : name[0];

  return `${visible}${"*".repeat(Math.max(2, name.length - visible.length))}@${domain}`;
};

const sendLoginOtpEmail = async (email, otp) => {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;

  if (!apiKey || !fromEmail) {
    throw new Error("Resend email configuration is missing.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: fromEmail,
      to: [email],
      subject: "Your YourTube login verification code",
      text: `Your YourTube login OTP is ${otp}. It expires in ${OTP_EXPIRY_MINUTES} minutes. Do not share this code with anyone.`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#172033">
          <h2>YourTube Login Verification</h2>
          <p>Use this one-time password to complete your login:</p>
          <div style="font-size:32px;font-weight:bold;letter-spacing:8px;padding:18px;background:#f1f5f9;text-align:center;border-radius:10px">
            ${otp}
          </div>
          <p>This code expires in ${OTP_EXPIRY_MINUTES} minutes.</p>
          <p>If you did not attempt to log in, you can ignore this email.</p>
          <p style="color:#64748b;font-size:12px">Never share your verification code with anyone.</p>
        </div>
      `
    })
  });

  const result = await response.json().catch(() => ({}));

  if (!response.ok) {
    console.error("Resend API error:", response.status, result.message || "Email delivery failed");
    throw new Error("Unable to send verification email.");
  }

  return result;
};

module.exports = {
  OTP_EXPIRY_MINUTES,
  OTP_RESEND_COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_RESENDS,
  generateOtp,
  generateChallengeId,
  hashOtp,
  safeCompareHash,
  maskEmail,
  sendLoginOtpEmail
};
