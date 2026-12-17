
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ThumbsUp, ThumbsDown, ArrowLeft, Video } from "lucide-react";
import api from "../services/api";

function VideoDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 p-10 text-center text-white">
        Loading video...
      </div>
    );
  }

  if (error || !video) {
    return (
      <div className="min-h-screen bg-gray-950 p-10 text-center text-white">
        <p className="mb-5 text-red-400">{error || "Video not found."}</p>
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
    <div className="min-h-screen bg-gray-950 px-4 py-8 text-white md:px-10">

      <button
        onClick={() => navigate("/videos")}
        className="mb-6 flex items-center gap-2 text-gray-300 hover:text-white"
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
            >
              Your browser does not support video playback.
            </video>
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center text-gray-400">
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
              <p className="mt-1 text-sm text-gray-400">
                {video.category_name || "Uncategorized"}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                disabled
                title="Like feature will be connected next"
                className="flex items-center gap-2 rounded-full bg-gray-800 px-5 py-3 opacity-70"
              >
                <ThumbsUp size={18} />
                Like
              </button>

              <button
                disabled
                title="Dislike feature will be connected next"
                className="flex items-center gap-2 rounded-full bg-gray-800 px-5 py-3 opacity-70"
              >
                <ThumbsDown size={18} />
                Dislike
              </button>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-gray-900 p-5">
            <h2 className="mb-3 font-semibold">Description</h2>
            <p className="whitespace-pre-wrap text-gray-300">
              {video.description || "No description available."}
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}

export default VideoDetails;
