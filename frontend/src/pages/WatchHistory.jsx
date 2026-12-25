
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Play,
  Clock,
  History,
  RefreshCw,
  Trash2
} from "lucide-react";
import api from "../services/api";

function WatchHistory() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  // Fetch watch history
  useEffect(() => {
    const fetchHistory = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        navigate("/login");
        return;
      }

      try {
        const response = await api.get("/videos/history/all", {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });

        setHistory(response.data.history || []);

      } catch (err) {
        console.error("Watch history error:", err);

        if (err.response?.status === 401) {
          setError("Your session has expired. Please log in again.");
        } else {
          setError("Unable to load watch history.");
        }

      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [navigate]);


  // Delete watch history
  const handleDelete = async (videoId) => {
    const confirmed = window.confirm(
      "Are you sure you want to remove this video from your watch history?"
    );

    if (!confirmed) return;

    try {
      const token = localStorage.getItem("token");

      await api.delete(`/videos/${videoId}/history`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      setHistory((previousHistory) =>
        previousHistory.filter(
          (item) => item.video_id !== videoId
        )
      );

    } catch (error) {
      console.error("Delete history error:", error);

      alert(
        error.response?.data?.message ||
        "Unable to delete watch history."
      );
    }
  };


  // Format video duration
  const formatDuration = (seconds) => {
    const total = Number(seconds) || 0;
    const minutes = Math.floor(total / 60);
    const remainingSeconds = Math.floor(total % 60);

    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
  };


  // Format date
  const formatDate = (date) => {
    if (!date) return "Recently watched";

    return new Date(date).toLocaleString();
  };


  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-slate-600">
          Loading watch history...
        </p>
      </div>
    );
  }


  return (
    <div className="watch-history-page min-h-screen bg-[#0f0f0f] text-white">

      {/* Navbar */}
      <nav className="watch-history-topbar bg-[#181818] px-6 py-5">
        <div className="max-w-6xl mx-auto flex justify-between items-center">

          <Link
            to="/"
            className="text-2xl font-bold text-blue-600"
          >
            Yourtube
          </Link>

          <Link
            to="/videos"
            className="text-slate-600 hover:text-blue-600"
          >
            Browse Videos
          </Link>

        </div>
      </nav>


      <main className="watch-history-content max-w-6xl mx-auto px-6 py-10">

        {/* Page heading */}
        <div className="flex items-center gap-3 mb-8">

          <History size={32} className="text-blue-600" />

          <div>
            <h1 className="text-3xl font-bold text-slate-800">
              Watch History
            </h1>

            <p className="text-slate-500 mt-1">
              Continue learning from where you left off.
            </p>
          </div>

        </div>


        {/* Error message */}
        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-6">
            {error}
          </div>
        )}


        {/* Empty history */}
        {!error && history.length === 0 && (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">

            <History
              size={48}
              className="mx-auto text-slate-300 mb-4"
            />

            <h2 className="text-xl font-semibold text-slate-700">
              No watch history yet
            </h2>

            <p className="text-slate-500 mt-2">
              Start watching videos to see your learning history here.
            </p>

            <Link
              to="/videos"
              className="inline-block mt-6 bg-blue-600 text-white px-6 py-3 rounded-lg"
            >
              Explore Videos
            </Link>

          </div>
        )}


        {/* Video history cards */}
        <div className="grid md:grid-cols-2 gap-6">

          {history.map((item) => {

            const percentage = Math.min(
              100,
              Math.max(
                0,
                Number(item.completion_percentage) || 0
              )
            );

            const thumbnail = item.thumbnail_url
              ? item.thumbnail_url.startsWith("http")
                ? item.thumbnail_url
                : `http://localhost:5001${item.thumbnail_url}`
              : null;

            return (

              <div
                key={item.id}
                className="watch-history-video-card bg-[#181818] rounded-xl shadow-sm overflow-hidden"
              >

                <div className="flex flex-col sm:flex-row">

                  {/* Thumbnail */}
                  <div className="sm:w-2/5 bg-slate-200 relative">

                    {thumbnail ? (

                      <img
                        src={thumbnail}
                        alt={item.title}
                        className="w-full h-48 sm:h-full object-cover" decoding="async" loading="lazy" />

                    ) : (

                      <div className="h-48 sm:h-full flex items-center justify-center">
                        <Play
                          size={40}
                          className="text-slate-400"
                        />
                      </div>

                    )}

                  </div>


                  {/* Video details */}
                  <div className="p-5 flex-1">

                    <h2 className="text-lg font-bold text-slate-800">
                      {item.title}
                    </h2>

                    <p className="text-sm text-slate-500 mt-2">
                      {item.description || "No description available."}
                    </p>


                    {/* Watch duration */}
                    <div className="flex items-center gap-2 text-sm text-slate-500 mt-4">

                      <Clock size={15} />

                      <span>
                        {formatDuration(item.last_position_seconds)} watched
                      </span>

                    </div>


                    {/* Last watched date */}
                    <p className="text-xs text-slate-400 mt-2">
                      Last watched: {formatDate(item.updated_at)}
                    </p>


                    {/* Progress bar */}
                    <div className="mt-4">

                      <div className="flex justify-between text-sm mb-2">

                        <span className="text-slate-500">
                          Progress
                        </span>

                        <span className="font-semibold text-blue-600">
                          {percentage.toFixed(1)}%
                        </span>

                      </div>

                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">

                        <div
                          className="h-full bg-blue-600 rounded-full"
                          style={{ width: `${percentage}%` }}
                        />

                      </div>

                    </div>


                    {/* Action buttons */}
                    <div className="flex flex-wrap items-center gap-3 mt-5">

                      <Link
                        to={`/videos/${item.video_id}`}
                        className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm"
                      >

                        {item.completed ? (
                          <>
                            <RefreshCw size={16} />
                            Watch Again
                          </>
                        ) : (
                          <>
                            <Play size={16} />
                            Continue Watching
                          </>
                        )}

                      </Link>


                      {/* Delete button */}
                      <button
                        type="button"
                        onClick={() => handleDelete(item.video_id)}
                        className="inline-flex items-center gap-2 border border-red-300 text-red-600 hover:bg-red-50 px-4 py-2 rounded-lg text-sm"
                      >
                        <Trash2 size={16} />
                        Delete
                      </button>

                    </div>

                  </div>

                </div>

              </div>

            );
          })}

        </div>

      </main>

    </div>
  );
}

export default WatchHistory;
