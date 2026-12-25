
import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../services/api";

function Register() {
  const [form, setForm] = useState({
    username: "",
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
      const response = await api.post("/auth/register", form);

      setMessage(response.data.message);

      setForm({
        username: "",
        email: "",
        password: ""
      });

    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Unable to register. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page min-h-screen flex items-center justify-center bg-slate-100 px-4">

      <div className="auth-card bg-white w-full max-w-md p-8 rounded-2xl shadow-lg">

        <span className="auth-eyebrow">JOIN THE COMMUNITY</span>
        <h1 className="text-3xl font-bold text-center text-blue-600">
          Yourtube
        </h1>

        <h2 className="text-2xl font-semibold text-center mt-6">
          Create Your Account
        </h2>

        <p className="text-center text-slate-500 mt-2">
          Start your learning journey today.
        </p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">

          <div>
            <label className="block mb-2 font-medium">
              Full Name / Username
            </label>
            <input
              type="text"
              name="username"
              value={form.username}
              onChange={handleChange}
              placeholder="Enter your name"
              required
              minLength={2}
              maxLength={100}
              className="w-full border rounded-lg px-4 py-3 outline-blue-500"
            />
          </div>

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
              placeholder="Minimum 8 characters"
              minLength={8}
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
            {loading ? "Creating Account..." : "Register"}
          </button>

        </form>

        <p className="text-center mt-6 text-slate-600">
          Already have an account?{" "}
          <Link to="/login" className="text-blue-600 font-semibold">
            Login
          </Link>
        </p>

        <div className="text-center mt-5">
          <Link to="/" className="text-sm text-slate-500 hover:text-blue-600">
            Back to Home
          </Link>
        </div>

      </div>
    </div>
  );
}

export default Register;
