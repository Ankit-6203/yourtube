
import { useEffect, useState } from "react";
import {
  Routes,
  Route,
  Link,
  useNavigate,
  Navigate
} from "react-router-dom";

import {
  PlayCircle,
  Users,
  Video,
  Search,
  Clock
} from "lucide-react";

import Register from "./pages/Register";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Settings from "./pages/Settings";
import AdminUpload from "./pages/AdminUpload";
import AdminVideos from "./pages/AdminVideos";
import Videos from "./pages/Videos";
import VideoPlayer from "./pages/VideoPlayer";
import Plans from "./pages/Plans";
import WatchHistory from "./pages/WatchHistory";
import DownloadHistory from "./pages/DownloadHistory";
import PaymentHistory from "./pages/PaymentHistory";
import AdminDashboard from "./pages/AdminDashboard";
import AdminUsers from "./pages/AdminUsers";
import AdminActivity from "./pages/AdminActivity";
import AdminComments from "./pages/AdminComments";
import AdminAuditLogs from "./pages/AdminAuditLogs";
import AdminPayments from "./pages/AdminPayments";


import api from "./services/api";



function ProtectedRoute({ children }) {
  const token = localStorage.getItem("token");

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function AdminRoute({ children }) {
  const token = localStorage.getItem("token");

  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    user = null;
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (user?.role !== "admin") {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function Home() {
  const [videos, setVideos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        const [videoResponse, categoryResponse] = await Promise.all([
          api.get("/videos"),
          api.get("/videos/categories")
        ]);

        setVideos(videoResponse.data.videos || []);
        setCategories(categoryResponse.data.categories || []);

      } catch (err) {
        console.error("Homepage loading error:", err);
        setError("Unable to load recommended videos.");

      } finally {
        setLoading(false);
      }
    };

    fetchHomeData();
  }, []);

  const filteredVideos = videos.filter((video) => {
    const matchesSearch =
      video.title?.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      selectedCategory === "All" ||
      video.category_name === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Navbar */}
      <nav className="sticky top-0 z-20 flex items-center justify-between bg-white px-6 py-4 shadow-sm">

        <Link to="/" className="flex items-center gap-2">
          <PlayCircle size={32} className="text-red-600" />

          <h1 className="text-2xl font-bold text-gray-900">
            YourTube
          </h1>
        </Link>

        <div className="hidden items-center gap-6 md:flex">
          <Link to="/" className="hover:text-red-600">
            Home
          </Link>

          <Link to="/videos" className="hover:text-red-600">
            Videos
          </Link>

          <Link to="/plans" className="hover:text-red-600">
            Plans
          </Link>

          <Link to="/watch-history" className="hover:text-red-600">
            History
          </Link>

          <Link to="/download-history" className="hover:text-red-600">
            Download History
          </Link>

          <Link to="/login" className="hover:text-red-600">
            Login
          </Link>

          <Link
            to="/register"
            className="rounded-full bg-red-600 px-5 py-2 text-white hover:bg-red-700"
          >
            Sign Up
          </Link>
        </div>
      </nav>


      {/* Hero Section */}
      <section className="bg-white px-6 py-16 text-center">

        <h2 className="text-4xl font-bold text-gray-900 md:text-6xl">
          Watch. Share.
          <span className="text-red-600"> Create.</span>
        </h2>

        <p className="mx-auto mt-5 max-w-2xl text-lg text-gray-600">
          Discover amazing videos, explore new creators and
          enjoy your favourite content with YourTube.
        </p>


        {/* Search Bar */}
        <div className="mx-auto mt-8 flex max-w-xl items-center overflow-hidden rounded-full border bg-gray-50 shadow-sm">

          <Search className="ml-4 text-gray-500" size={22} />

          <input
            type="text"
            placeholder="Search videos..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent px-4 py-3 outline-none"
          />

          <button
            onClick={() => navigate("/videos")}
            className="bg-red-600 px-6 py-3 text-white hover:bg-red-700"
          >
            Search
          </button>

        </div>


        {/* Hero Buttons */}
        <div className="mt-7 flex flex-wrap justify-center gap-4">

          <Link
            to="/videos"
            className="rounded-full bg-red-600 px-7 py-3 font-semibold text-white hover:bg-red-700"
          >
            Explore Videos
          </Link>

          <Link
            to="/register"
            className="rounded-full border border-gray-300 px-7 py-3 font-semibold hover:bg-gray-100"
          >
            Create Account
          </Link>

        </div>
      </section>


      {/* Recommended Videos */}
      <section className="mx-auto max-w-7xl px-6 py-12">

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">

          <h2 className="text-2xl font-bold text-gray-900">
            Recommended Videos
          </h2>

          <Link
            to="/videos"
            className="font-semibold text-red-600 hover:underline"
          >
            View All
          </Link>

        </div>


        {/* Categories */}
        <div className="mb-8 flex flex-wrap gap-3">

          {["All", ...categories.map((category) => category.name)]
            .filter((value, index, array) => array.indexOf(value) === index)
            .map((category) => (

              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`rounded-full px-5 py-2 text-sm font-medium ${
                  selectedCategory === category
                    ? "bg-gray-900 text-white"
                    : "bg-gray-200 text-gray-700 hover:bg-gray-300"
                }`}
              >
                {category}
              </button>

            ))}

        </div>


        {/* Video Loading */}
        {loading ? (

          <p className="py-10 text-center text-gray-500">
            Loading videos...
          </p>

        ) : error ? (

          <p className="py-10 text-center text-red-600">
            {error}
          </p>

        ) : filteredVideos.length === 0 ? (

          <p className="py-10 text-center text-gray-500">
            No videos found.
          </p>

        ) : (

          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">

            {filteredVideos.map((video) => (

              <div
                key={video.id}
                onClick={() => navigate(`/videos/${video.id}`)}
                className="cursor-pointer overflow-hidden rounded-xl bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >

                {/* Thumbnail */}
                {video.thumbnail_url ? (

                  <img
                    src={
                      video.thumbnail_url.startsWith("/uploads/")
                        ? `http://localhost:5001${video.thumbnail_url}`
                        : video.thumbnail_url
                    }
                    alt={video.title}
                    className="h-48 w-full object-cover"
                  />

                ) : (

                  <div className="flex h-48 items-center justify-center bg-gray-200">
                    <Video size={45} className="text-gray-400" />
                  </div>

                )}


                {/* Video Details */}
                <div className="p-4">

                  <h3 className="line-clamp-2 text-lg font-bold text-gray-900">
                    {video.title}
                  </h3>

                  <p className="mt-2 line-clamp-2 text-sm text-gray-500">
                    {video.description || "Enjoy this video on YourTube."}
                  </p>

                  <div className="mt-3 flex items-center justify-between text-sm text-gray-500">

                    <span>
                      {video.category_name || "Uncategorized"}
                    </span>

                    <span className="flex items-center gap-1">
                      <Clock size={14} />
                      {video.duration_seconds || 0}s
                    </span>

                  </div>


                  {/* Watch Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/videos/${video.id}`);
                    }}
                    className="mt-4 w-full rounded-lg bg-red-600 py-2 font-semibold text-white hover:bg-red-700"
                  >
                    Watch Video
                  </button>

                </div>

              </div>

            ))}

          </div>

        )}

      </section>


      {/* Features Section */}
      <section className="mx-auto grid max-w-6xl gap-6 px-6 py-12 md:grid-cols-3">

        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">

          <PlayCircle size={42} className="mx-auto text-red-600" />

          <h3 className="mt-4 text-xl font-bold">
            Watch Videos
          </h3>

          <p className="mt-2 text-gray-500">
            Discover videos across different categories.
          </p>

        </div>


        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">

          <Video size={42} className="mx-auto text-red-600" />

          <h3 className="mt-4 text-xl font-bold">
            Share Content
          </h3>

          <p className="mt-2 text-gray-500">
            Upload and share your videos with the community.
          </p>

        </div>


        <div className="rounded-2xl bg-white p-8 text-center shadow-sm">

          <Users size={42} className="mx-auto text-red-600" />

          <h3 className="mt-4 text-xl font-bold">
            Join Community
          </h3>

          <p className="mt-2 text-gray-500">
            Connect with creators and discover new content.
          </p>

        </div>

      </section>


      {/* Footer */}
      <footer className="border-t bg-white py-6 text-center text-gray-500">
        © 2026 YourTube. All rights reserved.
      </footer>

    </div>
  );
}


function App() {
  return (
    <Routes>

      <Route path="/" element={<Home />} />

      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />

      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/settings" element={<Settings />} />

      <Route path="/admin/upload" element={<AdminRoute><AdminUpload /></AdminRoute>} />
      <Route path="/admin/videos" element={<AdminRoute><AdminVideos /></AdminRoute>} />
      <Route path="/admin/dashboard" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
      <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />
      <Route path="/admin/activity" element={<AdminRoute><AdminActivity /></AdminRoute>} />
      <Route path="/admin/comments" element={<AdminRoute><AdminComments /></AdminRoute>} />
      <Route path="/admin/audit-logs" element={<AdminRoute><AdminAuditLogs /></AdminRoute>} />
          <Route path="/admin/payments" element={<AdminRoute><AdminPayments /></AdminRoute>} />

      <Route path="/videos" element={<Videos />} />
      <Route path="/videos/:id" element={<VideoPlayer />} />

      <Route path="/plans" element={<Plans />} />
      <Route path="/watch-history" element={<WatchHistory />} />
      <Route path="/download-history" element={<DownloadHistory />} />
          <Route path="/payment-history" element={<PaymentHistory />} />

      {/* Redirect unknown URLs to homepage */}
      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

    </Routes>
  );
}

export default App;
