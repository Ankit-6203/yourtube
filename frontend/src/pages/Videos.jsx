
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search, X, Menu, PlayCircle, Video, RefreshCw, UserRound, LogIn, ArrowLeft } from "lucide-react";
import api from "../services/api";
import NotificationCenter from "../components/NotificationCenter";

function Videos() {
  const [videos, setVideos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") || "";

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [videoResponse, categoryResponse] = await Promise.all([
        api.get("/videos"),
        api.get("/videos/categories")
      ]);

      setVideos(videoResponse.data.videos || []);
      setCategories(categoryResponse.data.categories || []);
    } catch (err) {
      console.error("Videos loading error:", err);
      setError(
        err.response?.data?.message ||
        "Unable to load videos. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchData();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchData]);

  const filteredVideos = videos.filter((video) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      video.title?.toLowerCase().includes(searchText) ||
      video.description?.toLowerCase().includes(searchText) ||
      video.category_name?.toLowerCase().includes(searchText);

    const matchesCategory =
      !selectedCategory ||
      String(video.category_id) === String(selectedCategory);

    return matchesSearch && matchesCategory;
  });

  const isLoggedIn = Boolean(localStorage.getItem("token"));

  return (
    <div className="videos-page min-h-screen bg-[#09090d] px-4 py-8 text-white md:px-8">
      <header className="videos-topbar">
        <div className="videos-topbar-left">
          <button
            type="button"
            className="videos-menu-button"
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          <Link to="/" className="videos-brand">
            <PlayCircle size={30} strokeWidth={2.5} />
            <span>YourTube</span>
          </Link>
        </div>
        <div className="videos-topbar-actions">
          <NotificationCenter />
          {isLoggedIn ? (
            <Link to="/dashboard" className="videos-account-button">
              <UserRound size={18} /><span>Dashboard</span>
            </Link>
          ) : (
            <Link to="/login" className="videos-account-button">
              <LogIn size={18} /><span>Sign in</span>
            </Link>
          )}
        </div>
      </header>

      {sidebarOpen && (
        <button
          className="videos-sidebar-backdrop"
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <nav
        className={`videos-sidebar ${sidebarOpen ? "is-open" : ""}`}
        aria-label="Main navigation"
      >
        <div className="videos-sidebar-section-label">DISCOVER</div>
        <Link to="/" onClick={() => setSidebarOpen(false)}>
          <span className="videos-sidebar-icon">⌂</span><span>Home</span>
        </Link>
        <Link to="/videos" onClick={() => setSidebarOpen(false)} aria-current="page">
          <PlayCircle size={19} /><span>Explore</span>
        </Link>
        {isLoggedIn && (
          <Link to="/subscriptions" onClick={() => setSidebarOpen(false)}>
            <span className="videos-sidebar-icon">◎</span><span>Subscriptions</span>
          </Link>
        )}

        <div className="videos-sidebar-divider" />
        <div className="videos-sidebar-section-label">YOU</div>
        <Link to="/playlists" onClick={() => setSidebarOpen(false)}>
          <span className="videos-sidebar-icon">▤</span><span>Playlists</span>
        </Link>
        {isLoggedIn && (
          <>
            <Link to="/watch-history" onClick={() => setSidebarOpen(false)}>
              <span className="videos-sidebar-icon">◷</span><span>History</span>
            </Link>
            <Link to="/download-history" onClick={() => setSidebarOpen(false)}>
              <span className="videos-sidebar-icon">↓</span><span>Downloads</span>
            </Link>
            <Link to="/dashboard" onClick={() => setSidebarOpen(false)}>
              <UserRound size={19} /><span>Dashboard</span>
            </Link>
          </>
        )}
        {!isLoggedIn && (
          <Link to="/login" onClick={() => setSidebarOpen(false)}>
            <LogIn size={19} /><span>Sign in</span>
          </Link>
        )}
      </nav>

      <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Explore Videos
          </h1>
          <p className="mt-2 text-gray-400">
            Discover and watch your favourite videos on YourTube.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/", { replace: true })}
          aria-label="Back to homepage"
          title="Back to homepage"
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl border border-white/10 bg-[#1b1b23] px-5 py-3 font-semibold text-white transition hover:border-red-500/50 hover:bg-red-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 md:self-auto"
        >
          <ArrowLeft size={19} />
          <span>Back to Home</span>
        </button>
      </div>

      <div className="videos-filter-bar mb-8 flex min-w-0 flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-3.5 text-gray-400" size={20} />

          <input
            type="search"
            placeholder="Search videos, descriptions or categories..."
            aria-label="Search videos, descriptions or categories"
            value={search}
            onChange={(e) => {
              const value = e.target.value;
              setSearchParams((previous) => {
                const next = new URLSearchParams(previous);
                if (value.trim()) {
                  next.set("search", value);
                } else {
                  next.delete("search");
                }
                return next;
              }, { replace: true });
            }}
            className="videos-search-input w-full min-w-0 rounded-xl border border-white/10 bg-[#14141a] py-3 pl-12 pr-12 text-white outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
          />

          {search && (
            <button
              type="button"
              onClick={() => {
                setSearchParams((previous) => {
                  const next = new URLSearchParams(previous);
                  next.delete("search");
                  return next;
                }, { replace: true });
              }}
              aria-label="Clear search"
              title="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-gray-400 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-red-500"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="videos-category-chips" aria-label="Video categories">
          <button
            type="button"
            className={!selectedCategory ? "active" : ""}
            aria-pressed={!selectedCategory}
            onClick={() => setSelectedCategory("")}
          >
            All
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className={String(selectedCategory) === String(category.id) ? "active" : ""}
              aria-pressed={String(selectedCategory) === String(category.id)}
              onClick={() => setSelectedCategory(String(category.id))}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div role="status" aria-live="polite" className="py-20 text-center text-gray-400">
          <RefreshCw className="mx-auto mb-3 animate-spin" size={32} />
          Loading videos...
        </div>
      ) : error ? (
        <div role="alert" className="py-16 text-center">
          <p className="mb-4 text-red-400">{error}</p>
          <button
            onClick={fetchData}
            className="rounded-lg bg-red-600 px-5 py-2"
          >
            Try Again
          </button>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div role="status" className="py-20 text-center text-gray-400">
          <Video className="mx-auto mb-4" size={48} />
          <h2 className="text-xl font-semibold text-white">
            No videos found
          </h2>
          <p className="mt-2">
            Try another search or category.
          </p>
        </div>
      ) : (
        <>
          <p className="mb-5 text-sm text-gray-400">
            Showing {filteredVideos.length} videos
          </p>

          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredVideos.map((video) => (
              <article
                key={video.id}
                className="videos-explore-card group"
              >
                <Link
                  to={`/videos/${video.id}`}
                  aria-label={`Watch ${video.title}`}
                  className="videos-explore-thumbnail relative block overflow-hidden bg-white/5 focus-visible:outline-2 focus-visible:outline-red-500"
                >
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={video.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105" decoding="async" loading="lazy" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-gray-500">
                      <Video size={45} />
                    </div>
                  )}

                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/40">
                    <PlayCircle
                      size={48}
                      className="text-white opacity-0 transition group-hover:opacity-100"
                    />
                  </div>
                </Link>

                <div className="videos-explore-info">
                  <h2 className="line-clamp-2 text-lg font-semibold">
                    <Link
                      to={`/videos/${video.id}`}
                      className="rounded-sm transition-colors hover:text-red-400 focus-visible:outline-2 focus-visible:outline-red-500"
                    >
                      {video.title}
                    </Link>
                  </h2>

                  <p className="mt-2 line-clamp-2 text-sm text-gray-400">
                    {video.description || "No description available."}
                  </p>

                  {video.channel_id && (
                    <Link
                      to={`/channels/${video.channel_id}`}
                      className="mt-3 flex items-center gap-2 text-sm text-gray-300 transition-colors hover:text-red-400 focus-visible:outline-2 focus-visible:outline-red-500"
                    >
                      {video.uploader_picture ? (
                        <img
                          src={video.uploader_picture}
                          alt=""
                          className="h-7 w-7 rounded-full object-cover" decoding="async" loading="lazy" />
                      ) : (
                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-700 text-xs">
                          {(video.channel_name || video.uploader_name || "C").charAt(0).toUpperCase()}
                        </span>
                      )}
                      <span>{video.channel_name || video.uploader_name || "Creator"}</span>
                    </Link>
                  )}

                  <p className="mt-3 text-sm text-red-400">
                    {video.category_name || "Uncategorized"}
                  </p>

                  <Link
                    to={`/videos/${video.id}`}
                    className="videos-explore-watch-link mt-4 inline-flex items-center gap-2 font-semibold transition hover:text-red-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
                  >
                    Watch Video
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default Videos;
