
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../services/api";

function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: ""
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", form);


      // Support common response structures
      const token =
        response.data.token ||
        response.data.accessToken ||
        response.data.data?.token;

      const user =
        response.data.user ||
        response.data.data?.user;

      if (!token) {
        console.error("Token missing from login response.");

        setMessage(
          "Login response did not contain an authentication token."
        );
        return;
      }

      localStorage.setItem("token", token);

      if (user) {
        localStorage.setItem("user", JSON.stringify(user));
      }

      // Generate a persistent random device identity for this browser.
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

      const deviceName = `${platform} - ${browserName}`.slice(0, 255);

      let deviceRegistrationWarning = "";

      try {
        await api.post("/users/devices/register", {
          deviceToken,
          deviceName
        });

        localStorage.setItem("yourtube_device_trusted", "true");
      } catch (deviceError) {
        localStorage.setItem("yourtube_device_trusted", "false");

        const reason =
          deviceError.response?.data?.message ||
          "Device registration could not be completed.";

        deviceRegistrationWarning =
          `Login successful, but this device was not registered. ${reason} ` +
          "Open Settings, revoke an old device if needed, then log in again.";

        console.warn("Device registration warning:", reason);
      }

      if (deviceRegistrationWarning) {
        setMessage(deviceRegistrationWarning);
        window.alert(deviceRegistrationWarning);
      } else {
        setMessage("Login successful!");
      }

      navigate("/");

    } catch (error) {
      console.error(
        "LOGIN ERROR:",
        error.response?.data || error.message
      );

      setMessage(
        error.response?.data?.message ||
        "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page min-h-screen flex items-center justify-center bg-slate-100 px-4">
      <div className="auth-card bg-white w-full max-w-md p-8 rounded-2xl shadow-lg">

        <span className="auth-eyebrow">WELCOME BACK</span>
        <h1 className="text-3xl font-bold text-center text-blue-600">
          Yourtube
        </h1>

        <h2 className="text-2xl font-semibold text-center mt-6">
          Welcome Back!
        </h2>

        <p className="text-center text-slate-500 mt-2">
          Login to continue learning.
        </p>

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
              className="w-full border rounded-lg px-4 py-3 outline-blue-500"
            />
          </div>

          {message && (
            <p className="text-center text-sm text-blue-600">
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

        <p className="text-center mt-6 text-slate-600">
          Don't have an account?{" "}
          <Link
            to="/register"
            className="text-blue-600 font-semibold"
          >
            Register
          </Link>
        </p>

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
