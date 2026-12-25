
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BookOpen,
  Settings,
  UserCircle,
  LogOut,
  LayoutDashboard,
  CreditCard
} from "lucide-react";
import api from "../services/api";

function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!token) {
      navigate("/login");
      return;
    }

    api.get("/users/profile", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    })
      .then((response) => {
        setUser(response.data.user);
      })
      .catch(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login");
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    navigate("/login");
  };

  if (loading) {
    return <div className="p-10">Loading dashboard...</div>;
  }

  if (!user) return null;

  return (
    <div className="dashboard-page min-h-screen flex bg-slate-100 dark:bg-slate-950">

      <aside className="w-64 bg-white dark:bg-slate-900 shadow-sm p-6 hidden md:block">
        <h1 className="text-2xl font-bold text-blue-600">
          Yourtube
        </h1>

        <nav className="mt-10 space-y-5">
          <Link to="/dashboard" className="flex gap-3 items-center text-blue-600">
            <LayoutDashboard /> Dashboard
          </Link>

          <Link to="/profile" className="flex gap-3 items-center text-slate-600 dark:text-slate-200">
            <UserCircle /> My Profile
          </Link>

          <Link to="/settings" className="flex gap-3 items-center text-slate-600 dark:text-slate-200">
            <Settings /> Settings
          </Link>

          <Link to="/payment-history" className="flex gap-3 items-center text-slate-600 dark:text-slate-200">
            <CreditCard /> Payment History
          </Link>
        </nav>

        <button
          onClick={handleLogout}
          className="flex gap-3 items-center text-red-500 mt-16"
        >
          <LogOut /> Logout
        </button>
      </aside>

      <main className="flex-1 p-6 md:p-10">

        <div className="dashboard-heading flex justify-between items-center">
          <div>
            <div>
            <span className="dashboard-eyebrow">YOUR ACCOUNT</span>
            <h2 className="text-3xl font-bold dark:text-white">
              Dashboard
            </h2>
            </div>
            <p className="text-slate-500 dark:text-slate-300 mt-2">
              Welcome back to your learning space.
            </p>
          </div>

          {user.profile_picture ? (
            <img
              src={user.profile_picture}
              alt="Profile"
              className="w-12 h-12 rounded-full object-cover" decoding="async" loading="lazy" />
          ) : (
            <UserCircle size={42} className="text-blue-600" />
          )}
        </div>

        <div className="dashboard-welcome-panel bg-white dark:bg-slate-900 p-8 rounded-2xl shadow-sm mt-10">
          <span className="dashboard-eyebrow">OVERVIEW</span>
          <h3 className="text-2xl font-semibold dark:text-white">
            Hello, {user.username}!
          </h3>

          <p className="text-slate-500 dark:text-slate-300 mt-2">
            Your learning journey starts here.
          </p>

          <div className="grid sm:grid-cols-2 gap-5 mt-8">

            <div className="dashboard-feature-card bg-blue-50 dark:bg-slate-800 p-5 rounded-xl">
              <BookOpen className="text-blue-600" size={30} />
              <h4 className="font-semibold mt-3 dark:text-white">
                Explore Courses
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-300 mt-2">
                Discover courses and learning materials.
              </p>
            </div>

            <div className="dashboard-feature-card bg-blue-50 dark:bg-slate-800 p-5 rounded-xl">
              <UserCircle className="text-blue-600" size={30} />
              <h4 className="font-semibold mt-3 dark:text-white">
                Your Account
              </h4>
              <p className="text-sm text-slate-500 dark:text-slate-300 mt-2">
                Manage your personal information.
              </p>
              <Link to="/profile" className="text-blue-600 text-sm block mt-3">
                Edit Profile →
              </Link>
            </div>

          </div>

          <div className="dashboard-account-details border-t dark:border-slate-700 mt-8 pt-6 space-y-2 dark:text-white">
            <p><strong>Email:</strong> {user.email}</p>
            <p><strong>Location:</strong> {user.location || "Not added"}</p>
            <p><strong>Language:</strong> {user.preferred_language || "English"}</p>
            <p><strong>Account:</strong> {user.role}</p>
          </div>

        </div>

      </main>
    </div>
  );
}

export default Dashboard;
