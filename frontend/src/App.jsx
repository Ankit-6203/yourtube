
import { lazy, Suspense, useEffect, useState } from "react";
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
  Menu,
  X,
  Plus,
  Compass,
  History,
  Download,
  ListVideo,
  LayoutDashboard,
  UserRound,
  LogIn
} from "lucide-react";

// Route-based lazy loading
const Register = lazy(() => import("./pages/Register"));
const Login = lazy(() => import("./pages/Login"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const AdminUpload = lazy(() => import("./pages/AdminUpload"));
const AdminVideos = lazy(() => import("./pages/AdminVideos"));
const Videos = lazy(() => import("./pages/Videos"));
const VideoPlayer = lazy(() => import("./pages/VideoPlayer"));
const Plans = lazy(() => import("./pages/Plans"));
const WatchHistory = lazy(() => import("./pages/WatchHistory"));
const DownloadHistory = lazy(() => import("./pages/DownloadHistory"));
const PaymentHistory = lazy(() => import("./pages/PaymentHistory"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));
const AdminActivity = lazy(() => import("./pages/AdminActivity"));
const AdminComments = lazy(() => import("./pages/AdminComments"));
const AdminAuditLogs = lazy(() => import("./pages/AdminAuditLogs"));
const AdminPayments = lazy(() => import("./pages/AdminPayments"));
const Channel = lazy(() => import("./pages/Channel"));
const MyChannel = lazy(() => import("./pages/MyChannel"));
const Subscriptions = lazy(() => import("./pages/Subscriptions"));
const Playlists = lazy(() => import("./pages/Playlists"));
const PlaylistDetails = lazy(() => import("./pages/PlaylistDetails"));


import api from "./services/api";
import { initializeTheme, getThemePreference } from "./utils/theme";
import NotificationCenter from "./components/NotificationCenter";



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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const toggleSidebar = () => {
    if (window.matchMedia("(max-width: 767px)").matches) {
      setSidebarOpen((open) => !open);
    } else {
      setSidebarCollapsed((collapsed) => !collapsed);
    }
  };

  const navigate = useNavigate();
  const isLoggedIn = Boolean(localStorage.getItem("token"));

  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem("user") || "null");
  } catch {
    currentUser = null;
  }

  const isAdmin = currentUser?.role === "admin";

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

  const categoryList = [
    "All",
    ...categories.map((category) => category.name)
  ].filter((value, index, array) => array.indexOf(value) === index);

  const getMediaUrl = (url) => {
    if (!url) return "";
    return url.startsWith("/uploads/")
      ? `http://localhost:5001${url}`
      : url;
  };

  const formatHomeDuration = (seconds) => {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const remainingSeconds = total % 60;

    if (hours > 0) {
      return `${hours}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
    }

    return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  };

  const sidebarLinkClass = "home-sidebar-link";

  return (
    <div className="home-page home-redesign">
      <header className="home-topbar">
        <div className="home-topbar-left">
          <button
            type="button"
            className="home-menu-button"
            aria-label="Toggle navigation"
            onClick={toggleSidebar}
          >
            {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <Link to="/" className="home-brand">
            <PlayCircle size={31} strokeWidth={2.5} />
            <span>YourTube</span>
          </Link>
        </div>

        <form
          className="home-search"
          onSubmit={(event) => {
            event.preventDefault();
            const query = search.trim();
            navigate(query ? `/videos?search=${encodeURIComponent(query)}` : "/videos");
          }}
        >
          <div className="home-search-input-wrap">
            <Search size={19} />
            <input
              type="search"
              placeholder="Search videos"
              aria-label="Search videos"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <button type="submit" aria-label="Search">
            <Search size={19} />
          </button>
        </form>

        <div className="home-topbar-actions">
          <NotificationCenter />
          {isLoggedIn && isAdmin && (
            <Link to="/admin/upload" className="home-create-button">
              <Plus size={19} />
              <span>Create</span>
            </Link>
          )}
          {!isLoggedIn && (
            <Link to="/login" className="home-login-button" aria-label="Sign in to YourTube">
              <LogIn size={18} />
              <span>Sign in</span>
            </Link>
          )}
          {isLoggedIn && (
            <Link to="/dashboard" className="home-avatar-button" aria-label="Dashboard">
              <UserRound size={19} />
              <span>Dashboard</span>
            </Link>
          )}
        </div>
      </header>

      {sidebarOpen && (
        <button
          type="button"
          className="home-sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className="home-layout">
        <aside className={`home-sidebar ${sidebarOpen ? "is-open" : ""} ${sidebarCollapsed ? "is-collapsed" : ""}`}>
          <nav className="home-sidebar-nav" aria-label="Main navigation">
            <Link to="/" className={`${sidebarLinkClass} active`} onClick={() => setSidebarOpen(false)}>
              <Compass size={21} /><span>Home</span>
            </Link>
            <Link to="/videos" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
              <PlayCircle size={21} /><span>Explore videos</span>
            </Link>
            {!isLoggedIn && (
              <Link to="/login" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
                <LogIn size={21} /><span>Login / Sign in</span>
              </Link>
            )}
            {isLoggedIn && (
              <Link to="/subscriptions" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
                <Users size={21} /><span>Subscriptions</span>
              </Link>
            )}

            <div className="home-sidebar-divider" />
            <p className="home-sidebar-heading">You</p>

            {isLoggedIn && (
              <Link to="/my-channel" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
                <UserRound size={21} /><span>Your channel</span>
              </Link>
            )}
            <Link to="/playlists" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
              <ListVideo size={21} /><span>Playlists</span>
            </Link>
            {isLoggedIn && (
              <Link to="/watch-history" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
                <History size={21} /><span>History</span>
              </Link>
            )}
            {isLoggedIn && (
              <Link to="/download-history" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
                <Download size={21} /><span>Downloads</span>
              </Link>
            )}

            <div className="home-sidebar-divider" />
            <p className="home-sidebar-heading">YourTube</p>

            <Link to="/plans" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
              <PlayCircle size={21} /><span>Membership plans</span>
            </Link>
            {isLoggedIn && (
              <Link to="/dashboard" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
                <LayoutDashboard size={21} /><span>Dashboard</span>
              </Link>
            )}
            {isLoggedIn && isAdmin && (
              <Link to="/admin/dashboard" className={sidebarLinkClass} onClick={() => setSidebarOpen(false)}>
                <LayoutDashboard size={21} /><span>Admin studio</span>
              </Link>
            )}
          </nav>

          <div className="home-sidebar-footer">
            <p>Discover. Watch. Create.</p>
            <span>© 2026 YourTube</span>
          </div>
        </aside>

        <main className="home-main">
          <div className="home-category-bar" aria-label="Video categories">
            {categoryList.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={selectedCategory === category ? "active" : ""}
              >
                {category}
              </button>
            ))}
          </div>

          <section className="home-feed-section">
            <div className="home-feed-heading">
              <div>
                <span className="home-section-eyebrow">YOUR NEXT WATCH</span>
                <h1>Recommended videos</h1>
              </div>
              <Link to="/videos">Explore all <span aria-hidden="true">→</span></Link>
            </div>

            {loading ? (
              <div className="home-feed-message">
                <div className="home-loading-spinner" />
                <p>Finding videos for you...</p>
              </div>
            ) : error ? (
              <div className="home-feed-message home-feed-error">
                <Video size={30} />
                <p>{error}</p>
                <button type="button" onClick={() => window.location.reload()}>
                  Try again
                </button>
              </div>
            ) : filteredVideos.length === 0 ? (
              <div className="home-feed-message">
                <Search size={32} />
                <h2>No videos found</h2>
                <p>Try another search or choose a different category.</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setSelectedCategory("All");
                  }}
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="home-video-grid">
                {filteredVideos.map((video) => (
                  <article
                    key={video.id}
                    className="home-video-card"
                  >
                    <Link
                      to={`/videos/${video.id}`}
                      className="home-video-open-link"
                      aria-label={`Watch ${video.title}`}
                    >
                      <div className="home-thumbnail-wrap">
                      {video.thumbnail_url ? (
                        <img
                          src={getMediaUrl(video.thumbnail_url)}
                          alt={video.title}
                          className="home-video-thumbnail"
                          decoding="async"
                          loading="lazy"
                        />
                      ) : (
                        <div className="home-thumbnail-placeholder">
                          <Video size={42} />
                        </div>
                      )}
                      <span className="home-video-duration">
                        {formatHomeDuration(video.duration_seconds)}
                      </span>
                      <div className="home-thumbnail-play">
                        <PlayCircle size={48} />
                      </div>
                      </div>
                    </Link>

                    <div className="home-video-info">
                      <div className="home-creator-avatar">
                        {video.uploader_picture ? (
                          <img
                            src={getMediaUrl(video.uploader_picture)}
                            alt=""
                            decoding="async"
                            loading="lazy"
                          />
                        ) : (
                          <span>
                            {(video.uploader_name || "C").charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>

                      <div className="home-video-copy">
                        <h2>
                          <Link
                            to={`/videos/${video.id}`}
                            className="home-video-title-link"
                          >
                            {video.title}
                          </Link>
                        </h2>
                        {video.channel_id ? (
                          <Link
                            to={`/channels/${video.channel_id}`}
                            className="home-creator-name"
                          >
                            {video.uploader_name || "Creator"}
                          </Link>
                        ) : (
                          <p className="home-creator-name">
                            {video.uploader_name || "YourTube Creator"}
                          </p>
                        )}
                        <p className="home-video-category">
                          {video.category_name || "Uncategorized"}
                        </p>
                        {video.description && (
                          <p className="home-video-description">
                            {video.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <footer className="home-redesign-footer">
            <span>YourTube</span>
            <p>Watch. Share. Create.</p>
            <small>© 2026 YourTube. All rights reserved.</small>
          </footer>
        </main>
      </div>
    </div>
  );
}


function App() {
  useEffect(() => {
    initializeTheme();

    const interval = window.setInterval(() => {
      if (getThemePreference() === "auto") {
        initializeTheme();
      }
    }, 60 * 1000);

    const handleStorage = (event) => {
      if (event.key === "themePreference" || event.key === "theme") {
        initializeTheme();
      }
    };

    window.addEventListener("storage", handleStorage);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  return (
    <>
      <Suspense
        fallback={
          <div className="page-loading">
            <div className="page-loading-spinner" />
            <p>Loading YourTube...</p>
          </div>
        }
      >
      <Routes>

      <Route path="/" element={<Home />} />

      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />

      <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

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

      <Route path="/channels/:id" element={<Channel />} />
      <Route path="/my-channel" element={<ProtectedRoute><MyChannel /></ProtectedRoute>} />
      <Route path="/subscriptions" element={<ProtectedRoute><Subscriptions /></ProtectedRoute>} />
      <Route path="/playlists" element={<Playlists />} />
      <Route path="/playlists/:id" element={<PlaylistDetails />} />

      <Route path="/plans" element={<Plans />} />
      <Route path="/watch-history" element={<ProtectedRoute><WatchHistory /></ProtectedRoute>} />
      <Route path="/download-history" element={<ProtectedRoute><DownloadHistory /></ProtectedRoute>} />
          <Route path="/payment-history" element={<ProtectedRoute><PaymentHistory /></ProtectedRoute>} />

      {/* Redirect unknown URLs to homepage */}
      <Route
        path="*"
        element={<Navigate to="/" replace />}
      />

      </Routes>
      </Suspense>
    </>
  );
}

export default App;
