import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Download, Video, RefreshCw } from "lucide-react";
import api from "../services/api";

function DownloadHistory() {
  const [downloads, setDownloads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const [refreshKey, setRefreshKey] = useState(0);
  const [statusSummary, setStatusSummary] = useState({
    total: 0,
    completed: 0,
    requested: 0,
    failed: 0,
    expired: 0
  });

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;

    const fetchDownloadHistory = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(
          `/downloads/history?page=${page}&status=${statusFilter}`,
          { signal: controller.signal }
        );

        if (cancelled) return;

        setDownloads(response.data.downloads || []);
        setTotal(response.data.total || 0);
        setTotalPages(response.data.totalPages || 1);
        setStatusSummary(response.data.statusSummary || {
          total: 0,
          completed: 0,
          requested: 0,
          failed: 0,
          expired: 0
        });
      } catch (err) {
        if (cancelled || err.code === "ERR_CANCELED") return;

        console.error("Download history error:", err);
        setError(
          err.response?.data?.message ||
          "Unable to load download history."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchDownloadHistory();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [page, statusFilter, refreshKey]);

  const formatSize = (bytes) => {
    const size = Number(bytes) || 0;

    if (size <= 0) return "Unknown size";
    if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(2)} KB`;
    }
    if (size < 1024 * 1024 * 1024) {
      return `${(size / (1024 * 1024)).toFixed(2)} MB`;
    }

    return `${(size / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleString();
  };

  const statusStyle = {
    requested: "text-yellow-400",
    completed: "text-green-400",
    failed: "text-red-400",
    expired: "text-gray-400"
  };

  return (
    <div className="download-history-page min-h-screen bg-[#0f0f0f] px-4 py-8 text-white md:px-10">
      <div className="mx-auto max-w-6xl">

        <Link
          to="/videos"
          className="mb-6 inline-flex items-center gap-2 text-gray-300 hover:text-white"
        >
          <ArrowLeft size={20} />
          Back to Videos
        </Link>

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Download size={30} />
            <h1 className="text-3xl font-bold">Download History</h1>
          </div>

          <button
            onClick={() => setRefreshKey((current) => current + 1)}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-white/5 px-4 py-2 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {loading ? (
          <p className="text-gray-400">Loading download history...</p>
        ) : error ? (
          <p className="text-red-400">{error}</p>
        ) : (
          <>
            <p className="mb-5 text-gray-400">
              Total matching records: {total}
            </p>

            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor="download-status" className="text-sm text-gray-300">
                Filter downloads by status
              </label>

              <select
                id="download-status"
                value={statusFilter}
                onChange={(event) => {
                  setPage(1);
                  setStatusFilter(event.target.value);
                }}
                className="rounded-lg border border-white/10 bg-[#14141a] px-4 py-2 text-white"
              >
                <option value="all">All Downloads</option>
                <option value="completed">Completed</option>
                <option value="requested">Requested</option>
                <option value="failed">Failed</option>
                <option value="expired">Expired</option>
              </select>
            </div>

            <div className="download-history-stats mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="rounded-xl bg-[#14141a] p-5">
                <p className="text-sm text-gray-400">Completed</p>
                <p className="mt-2 text-2xl font-bold text-green-400">
                  {statusSummary.completed}
                </p>
              </div>

              <div className="rounded-xl bg-[#14141a] p-5">
                <p className="text-sm text-gray-400">Requested</p>
                <p className="mt-2 text-2xl font-bold text-yellow-400">
                  {statusSummary.requested}
                </p>
              </div>

              <div className="rounded-xl bg-[#14141a] p-5">
                <p className="text-sm text-gray-400">Failed</p>
                <p className="mt-2 text-2xl font-bold text-red-400">
                  {statusSummary.failed}
                </p>
              </div>

              <div className="rounded-xl bg-[#14141a] p-5">
                <p className="text-sm text-gray-400">Expired</p>
                <p className="mt-2 text-2xl font-bold text-gray-400">
                  {statusSummary.expired}
                </p>
              </div>
            </div>

            {downloads.length === 0 ? (
              <div className="rounded-xl bg-[#14141a] p-10 text-center">
                <Video size={45} className="mx-auto text-gray-500" />
                <h2 className="mt-4 text-xl font-semibold">
                  {total === 0
                    ? "No downloads yet"
                    : "No downloads found for this status"}
                </h2>
                <p className="mt-2 text-gray-400">
                  {total === 0
                    ? "Videos you download will appear here."
                    : "Try selecting a different download status."}
                </p>

                {statusSummary.total === 0 && (
                  <Link
                    to="/videos"
                    className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-2 hover:bg-red-700"
                  >
                    Explore Videos
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {downloads.map((item) => (
                <div
                  key={item.id}
                  className="download-history-row flex flex-col gap-4 rounded-xl bg-[#181818] p-4 sm:flex-row sm:items-center"
                >
                  <Link
                    to={`/videos/${item.video_id}`}
                    className="block shrink-0"
                    aria-label={`Open ${item.title || `video ${item.video_id}`}`}
                  >
                    {item.thumbnail_url ? (
                      <img
                        src={item.thumbnail_url}
                        alt={item.title || "Video thumbnail"}
                        className="h-24 w-full rounded-lg object-cover hover:opacity-80 sm:w-40" decoding="async" loading="lazy" />
                    ) : (
                      <div className="flex h-24 w-full items-center justify-center rounded-lg bg-white/5 sm:w-40">
                        <Video size={35} className="text-gray-500" />
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold">
                      <Link
                        to={`/videos/${item.video_id}`}
                        className="hover:text-red-400 hover:underline"
                      >
                        {item.title || `Video #${item.video_id}`}
                      </Link>
                    </h2>

                    <p className="mt-2 text-sm text-gray-400">
                      Requested on: {formatDate(item.created_at)}
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      File size: {formatSize(item.file_size_bytes)}
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      Plan at download: {item.plan_name || "Free"}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <span
                      className={`text-sm font-semibold capitalize ${
                        statusStyle[item.status] || "text-gray-400"
                      }`}
                    >
                      {item.status}
                    </span>

                    <p className="mt-2 text-xs text-gray-500">
                      Download ID: {item.id}
                    </p>
                  </div>
                </div>
                ))}
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-4">
                <button
                  onClick={() => setPage((current) => current - 1)}
                  disabled={page <= 1 || loading}
                  className="rounded-lg bg-white/5 px-5 py-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>

                <span className="text-sm text-gray-300">
                  Page {page} of {totalPages}
                </span>

                <button
                  onClick={() => setPage((current) => current + 1)}
                  disabled={page >= totalPages || loading}
                  className="rounded-lg bg-white/5 px-5 py-2 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default DownloadHistory;
