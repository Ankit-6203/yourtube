import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

const getDeviceIdentity = () => {
  let deviceToken = localStorage.getItem("yourtube_device_token");

  if (!deviceToken) {
    const randomBytes = new Uint8Array(32);
    window.crypto.getRandomValues(randomBytes);

    deviceToken = Array.from(randomBytes)
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");

    localStorage.setItem("yourtube_device_token", deviceToken);
  }

  const userAgent = navigator.userAgent || "";
  const platform = navigator.platform || "Unknown platform";

  const browserName =
    /Edg\//.test(userAgent) ? "Edge" :
    /Chrome\//.test(userAgent) ? "Chrome" :
    /Firefox\//.test(userAgent) ? "Firefox" :
    /Safari\//.test(userAgent) ? "Safari" : "Browser";

  return {
    deviceToken,
    deviceName: `${platform} - ${browserName}`.slice(0, 255)
  };
};

function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: ""
  });

  const [otp, setOtp] = useState("");
  const [challenge, setChallenge] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const completeLogin = (data) => {
    const token =
      data.token ||
      data.accessToken ||
      data.data?.token;

    const user =
      data.user ||
      data.data?.user;

    if (!token) {
      throw new Error(
        "Login response did not contain an authentication token."
      );
    }

    localStorage.setItem("token", token);

    if (user) {
      localStorage.setItem("user", JSON.stringify(user));
    }

    // The backend now handles trusted-device registration
    // after OTP verification. Do not register it again here.
    const deviceTrusted =
      data.deviceTrusted === undefined ? true : data.deviceTrusted;

    localStorage.setItem(
      "yourtube_device_trusted",
      deviceTrusted ? "true" : "false"
    );

    if (data.deviceWarning) {
      window.alert(data.deviceWarning);
    }

    setChallenge(null);
    navigate("/");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const { deviceToken, deviceName } = getDeviceIdentity();

      const response = await api.post("/auth/login", {
        ...form,
        deviceToken,
        deviceName
      });

      if (response.data.requiresOtp) {
        setChallenge({
          challengeId: response.data.challengeId,
          maskedEmail: response.data.maskedEmail
        });

        setOtp("");
        setMessage(
          response.data.message ||
          "Enter the verification code sent to your email."
        );

        return;
      }

      completeLogin(response.data);
    } catch (error) {
      console.error(
        "LOGIN ERROR:",
        error.response?.data || error.message
      );

      setMessage(
        error.response?.data?.message ||
        error.message ||
        "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!challenge?.challengeId) {
      setMessage("Verification session missing. Please log in again.");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      setMessage("Please enter a valid 6-digit verification code.");
      return;
    }

    setLoading(true);

    try {
      const response = await api.post("/auth/verify-otp", {
        challengeId: challenge.challengeId,
        otp
      });

      completeLogin(response.data);
    } catch (error) {
      console.error(
        "OTP VERIFICATION ERROR:",
        error.response?.data || error.message
      );

      setMessage(
        error.response?.data?.message ||
        "Unable to verify the code. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!challenge?.challengeId) return;

    setMessage("");
    setResending(true);

    try {
      const response = await api.post("/auth/resend-otp", {
        challengeId: challenge.challengeId
      });

      setOtp("");
      setMessage(
        response.data.message ||
        "A new verification code has been sent."
      );
    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Unable to resend the verification code."
      );
    } finally {
      setResending(false);
    }
  };

  const backToLogin = () => {
    setChallenge(null);
    setOtp("");
    setMessage("");
  };

  return (
    <div className="auth-page min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="auth-card bg-white w-full max-w-md p-8 rounded-2xl shadow-lg">

        <span className="auth-eyebrow">WELCOME BACK</span>

        <h1 className="text-3xl font-bold text-center text-blue-600">
          Yourtube
        </h1>

        <h2 className="text-2xl font-semibold text-center mt-6">
          {challenge ? "Verify Your Email" : "Welcome Back!"}
        </h2>

        <p className="text-center text-slate-500 mt-2">
          {challenge
            ? `Enter the 6-digit code sent to ${challenge.maskedEmail}.`
            : "Login to continue learning."}
        </p>

        {!challenge ? (
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">

            <div>
              <label className="block mb-2 font-medium">
                Email Address
              </label>

              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                placeholder="Enter your email"
                required
                maxLength={150}
                autoComplete="email"
                className="w-full border rounded-lg px-4 py-3 outline-blue-500"
              />
            </div>

            <div>
              <label className="block mb-2 font-medium">
                Password
              </label>

              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Enter your password"
                required
                maxLength={72}
                autoComplete="current-password"
                className="w-full border rounded-lg px-4 py-3 outline-blue-500"
              />
            </div>

            {message && (
              <p role="alert" className="text-center text-sm text-blue-600">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Logging in..." : "Login"}
            </button>

          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-8 space-y-5">

            <div>
              <label className="block mb-2 font-medium">
                6-Digit Verification Code
              </label>

              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                placeholder="Enter OTP"
                required
                maxLength={6}
                className="w-full border rounded-lg px-4 py-3 text-center text-2xl tracking-[0.4em] outline-blue-500"
              />
            </div>

            {message && (
              <p role="alert" className="text-center text-sm text-blue-600">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & Login"}
            </button>

            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resending || loading}
              className="w-full border border-blue-600 text-blue-600 py-3 rounded-lg hover:bg-blue-50 disabled:opacity-60"
            >
              {resending ? "Sending..." : "Resend Code"}
            </button>

            <button
              type="button"
              onClick={backToLogin}
              disabled={loading || resending}
              className="w-full text-sm text-slate-500 hover:text-blue-600"
            >
              Back to Login
            </button>

          </form>
        )}

        {!challenge && (
          <p className="text-center mt-6 text-slate-600">
            Don't have an account?{" "}
            <Link
              to="/register"
              className="text-blue-600 font-semibold"
            >
              Register
            </Link>
          </p>
        )}

        <div className="text-center mt-5">
          <Link to="/" className="text-sm text-slate-500">
            Back to Home
          </Link>
        </div>

      </div>
    </div>
  );
}

export default Login;
