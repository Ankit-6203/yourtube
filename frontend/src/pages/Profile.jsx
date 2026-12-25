
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function Profile() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: "",
    email: "",
    location: "",
    preferred_language: "English",
    profile_picture: ""
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    api.get("/users/profile", {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((response) => {
        setForm(response.data.user);
      })
      .catch(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setSaving(true);

    try {
      const token = localStorage.getItem("token");

      const response = await api.put(
        "/users/profile",
        {
          username: form.username,
          location: form.location,
          preferred_language: form.preferred_language,
          profile_picture: form.profile_picture
        },
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      setForm(response.data.user);
      localStorage.setItem("user", JSON.stringify(response.data.user));
      setMessage("Profile updated successfully!");

    } catch (error) {
      setMessage(
        error.response?.data?.message ||
        "Unable to update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="p-8">Loading profile...</p>;

  return (
    <div className="profile-page min-h-screen bg-slate-100 p-6 md:p-10">
      <div className="profile-card max-w-2xl mx-auto p-8 rounded-2xl">

        <span className="profile-eyebrow">YOUR ACCOUNT</span>
        <h1 className="text-3xl font-bold">
          My Profile
        </h1>

        <p className="text-slate-500 mt-2">
          Manage your personal information.
        </p>

        {form.profile_picture && (
          <img
            src={form.profile_picture}
            alt="Profile"
            referrerPolicy="no-referrer"
            className="w-24 h-24 rounded-full object-cover mt-6" decoding="async" loading="lazy" />
        )}

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">

          <div>
            <label className="block font-medium mb-2">Username</label>
            <input
              name="username"
              value={form.username || ""}
              onChange={handleChange}
              required
              minLength={2}
              maxLength={100}
              className="profile-input w-full border rounded-lg p-3"
            />
          </div>

          <div>
            <label className="block font-medium mb-2">Email</label>
            <input
              value={form.email || ""}
              disabled
              className="profile-input w-full border rounded-lg p-3"
            />
          </div>

          <div>
            <label className="block font-medium mb-2">Location</label>
            <input
              name="location"
              value={form.location || ""}
              onChange={handleChange}
              placeholder="Enter your city"
              maxLength={150}
              className="profile-input w-full border rounded-lg p-3"
            />
          </div>

          <div>
            <label className="block font-medium mb-2">
              Preferred Language
            </label>

            <select
              name="preferred_language"
              value={form.preferred_language || "English"}
              onChange={handleChange}
              className="profile-input w-full border rounded-lg p-3"
            >
              <option value="English">English</option>
              <option value="Hindi">Hindi</option>
              <option value="Gujarati">Gujarati</option>
              <option value="Bengali">Bengali</option>
              <option value="Marathi">Marathi</option>
              <option value="Tamil">Tamil</option>
            </select>
          </div>

          <div>
            <label className="block font-medium mb-2">
              Profile Picture URL
            </label>
            <input
              name="profile_picture"
              type="url"
              value={form.profile_picture || ""}
              onChange={handleChange}
              placeholder="https://example.com/photo.jpg"
              maxLength={500}
              pattern="https://.*"
              title="Enter a valid HTTPS image URL."
              className="profile-input w-full border rounded-lg p-3"
            />
          </div>

          {message && (
            <p className="text-blue-600 text-sm">{message}</p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>

        </form>

        <button
          onClick={() => navigate("/dashboard")}
          className="mt-5 text-blue-600"
        >
          Back to Dashboard
        </button>

      </div>
    </div>
  );
}

export default Profile;
