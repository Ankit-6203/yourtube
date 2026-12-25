import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ThumbsUp,
  ThumbsDown,
  ArrowLeft,
  Video,
  Download
} from "lucide-react";
import api from "../services/api";

function VideoDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [videoReactionCounts, setVideoReactionCounts] = useState({
    likes: 0,
    dislikes: 0
  });
  const [videoUserReaction, setVideoUserReaction] = useState(null);
  const [videoReactionLoading, setVideoReactionLoading] = useState(false);
  const [, setVideoReactionError] = useState("");


  const [quota, setQuota] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [downloadSuccess, setDownloadSuccess] = useState("");
  const downloadRequestKeyRef = useRef(null);

  useEffect(() => {
    downloadRequestKeyRef.current = null;
  }, [id]);

  useEffect(() => {
    const fetchVideo = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/videos/${id}`);

        setVideo(response.data.video || response.data);
      } catch (err) {
        console.error("Video loading error:", err);
        setError(
          err.response?.data?.message || "Unable to load this video."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchVideo();
  }, [id]);


  useEffect(() => {
    let cancelled = false;

    const loadReactions = async () => {
      setVideoUserReaction(null);
      setVideoReactionError("");

      try {
        const response = await api.get(`/videos/${id}/reactions`);
        if (cancelled) return;

        setVideoReactionCounts({
          likes: response.data.likes,
          dislikes: response.data.dislikes
        });

        if (localStorage.getItem("token")) {
          const mine = await api.get(`/videos/${id}/reactions/me`);
          if (!cancelled) {
            setVideoUserReaction(mine.data.user_reaction);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setVideoReactionError(
            err.response?.data?.message || "Unable to load reactions."
          );
        }
      }
    };

    loadReactions();
    return () => { cancelled = true; };
  }, [id]);

  const handleVideoReaction = async (reaction) => {
    if (!localStorage.getItem("token")) {
      setVideoReactionError("Please log in to like or dislike this video.");
      return;
    }

    if (videoReactionLoading) return;

    try {
      setVideoReactionLoading(true);
      setVideoReactionError("");

      const response = await api.post(`/videos/${id}/reactions`, {
        reaction
      });

      setVideoReactionCounts({
        likes: response.data.likes,
        dislikes: response.data.dislikes
      });
      setVideoUserReaction(response.data.user_reaction);
    } catch (err) {
      setVideoReactionError(
        err.response?.data?.message || "Unable to update reaction."
      );
    } finally {
      setVideoReactionLoading(false);
    }
  };

  const fetchQuota = useCallback(async () => {
    try {
      const response = await api.get("/downloads/quota");
      setQuota(response.data);
    } catch (err) {
      console.error("Download quota loading error:", err);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchQuota();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchQuota]);

  const handleDownload = async () => {
    try {
      setDownloading(true);
      setDownloadError("");
      setDownloadSuccess("");

      if (!downloadRequestKeyRef.current) {
        downloadRequestKeyRef.current = crypto.randomUUID();
      }

      const response = await api.get(`/downloads/${id}`, {
        responseType: "blob",
        headers: {
          "Idempotency-Key": downloadRequestKeyRef.current
        }
      });

      const blob = new Blob([response.data], {
        type: response.headers["content-type"] || "application/octet-stream"
      });

      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      const disposition = response.headers["content-disposition"];
      const filenameMatch = disposition?.match(/filename="([^"]+)"/i);

      const filename =
        filenameMatch?.[1] || `YourTube-Video-${id}.mp4`;

      link.href = downloadUrl;
      link.download = filename;

      document.body.appendChild(link);
      link.click();
      link.remove();

      setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 60000);

      setDownloadSuccess("Your video download has started.");
      downloadRequestKeyRef.current = null;

      await fetchQuota();
    } catch (err) {
      console.error("Video download error:", err);

      let message =
        err.response?.data?.message || "Unable to download video.";

      if (err.response?.data instanceof Blob) {
        try {
          const errorText = await err.response.data.text();
          const errorData = JSON.parse(errorText);
          message = errorData.message || message;
        } catch {
          // Keep the default error message.
        }
      }

      setDownloadError(message);
      await fetchQuota();
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090d] p-10 text-center text-white">
        Loading video...
      </div>
    );
  }

  if (error || !video) {
    return (
      <div className="min-h-screen bg-[#09090d] p-10 text-center text-white">
        <p className="mb-5 text-red-400">
          {error || "Video not found."}
        </p>

        <button
          onClick={() => navigate("/videos")}
          className="rounded-lg bg-red-600 px-5 py-2"
        >
          Back to Videos
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090d] px-4 py-8 text-white md:px-10">

      <button
        onClick={() => navigate("/videos")}
        className="mb-6 flex items-center gap-2 text-slate-300 hover:text-white"
      >
        <ArrowLeft size={20} />
        Back to Videos
      </button>

      <div className="mx-auto max-w-6xl">

        <div className="overflow-hidden rounded-2xl bg-black">
          {video.video_url ? (
            <video
              key={video.video_url}
              src={video.video_url}
              poster={video.thumbnail_url || undefined}
              controls
              playsInline
              className="aspect-video w-full"
             preload="metadata">
              Your browser does not support video playback.
            </video>
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center text-slate-400">
              <Video size={60} />
              <p className="mt-3">Video URL is not available.</p>
            </div>
          )}
        </div>

        <div className="mt-6">

          <h1 className="text-2xl font-bold md:text-3xl">
            {video.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">

            <div>
              <p className="font-semibold">
                {video.username || video.channel_name || "YourTube Creator"}
              </p>

              <p className="mt-1 text-sm text-slate-400">
                {video.category_name || "Uncategorized"}
              </p>
            </div>

            <div className="flex gap-3">

              <button
                onClick={() => handleVideoReaction("like")}
                disabled={videoReactionLoading}
                aria-pressed={videoUserReaction === "like"}
                className={`flex items-center gap-2 rounded-full px-5 py-3 transition ${
                  videoUserReaction === "like"
                    ? "bg-green-600 text-white"
                    : "bg-white/10 hover:bg-white/15"
                } disabled:opacity-50`}
              >
                <ThumbsUp size={18} />
                Like {videoReactionCounts.likes}
              </button>

              <button
                onClick={() => handleVideoReaction("dislike")}
                disabled={videoReactionLoading}
                aria-pressed={videoUserReaction === "dislike"}
                className={`flex items-center gap-2 rounded-full px-5 py-3 transition ${
                  videoUserReaction === "dislike"
                    ? "bg-red-600 text-white"
                    : "bg-white/10 hover:bg-white/15"
                } disabled:opacity-50`}
              >
                <ThumbsDown size={18} />
                Dislike {videoReactionCounts.dislikes}
              </button>

            </div>
          </div>

          {/* Download section */}
          <div className="mt-6 rounded-xl border border-white/10 bg-[#14141a] p-5">

            <h2 className="mb-3 text-lg font-semibold">
              Download Video
            </h2>

            {quota && (
              <div className="mb-4 text-sm text-slate-300">
                <p>
                  Current Plan:{" "}
                  <span className="font-semibold text-white">
                    {quota.plan}
                  </span>
                </p>

                <p className="mt-1">
                  Daily Limit: {quota.dailyLimit} downloads
                </p>

                <p className="mt-1">
                  Used: {quota.downloadsUsed} | Remaining:{" "}
                  <span className="font-semibold text-green-400">
                    {quota.remaining}
                  </span>
                </p>
              </div>
            )}

            {video.is_downloadable ? (
              <button
                onClick={handleDownload}
                disabled={
                  downloading ||
                  (quota !== null && quota.remaining <= 0)
                }
                className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-6 py-3 font-semibold transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download size={19} />

                {downloading
                  ? "Preparing Download..."
                  : quota && quota.remaining <= 0
                    ? "Daily Limit Reached"
                    : "Download Video"}
              </button>
            ) : (
              <p className="text-sm text-yellow-400">
                Downloading is not available for this video.
              </p>
            )}

            {downloadError && (
              <p className="mt-3 text-sm text-red-400">
                {downloadError}
              </p>
            )}

            {downloadSuccess && (
              <p className="mt-3 text-sm text-green-400">
                {downloadSuccess}
              </p>
            )}

          </div>

          {/* Description */}
          <div className="mt-6 rounded-xl bg-[#14141a] p-5">
            <h2 className="mb-3 font-semibold">Description</h2>

            <p className="whitespace-pre-wrap text-slate-300">
              {video.description || "No description available."}
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}

export default VideoDetails;
