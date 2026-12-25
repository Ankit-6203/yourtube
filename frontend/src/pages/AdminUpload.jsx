

import { useEffect, useState } from "react";
import api from "../services/api";

const MAX_VIDEO_SIZE = 500 * 1024 * 1024;

const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime"
];

const ALLOWED_VIDEO_EXTENSIONS = [".mp4", ".webm", ".mov"];

function getYouTubeThumbnailUrl(value) {
  try {
    const url = new URL(value);
    const allowedHosts = [
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "youtu.be"
    ];

    if (url.protocol !== "https:" || !allowedHosts.includes(url.hostname)) {
      return "";
    }

    let videoId = "";

    if (url.hostname === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] || "";
    } else if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v") || "";
    } else {
      const match = url.pathname.match(/^\/(?:shorts|live|embed)\/([a-zA-Z0-9_-]{11})\/?$/);
      videoId = match?.[1] || "";
    }

    return /^[a-zA-Z0-9_-]{11}$/.test(videoId)
      ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      : "";
  } catch {
    return "";
  }
}

function AdminUpload() {
  const [categories, setCategories] = useState([]);
  const [videoFile, setVideoFile] = useState(null);
  const [uploadMode, setUploadMode] = useState("file");
  const [form, setForm] = useState({
    title: "",
    description: "",
    youtube_url: "",
    category_id: "",
    duration_seconds: "",
    thumbnail_url: "",
    is_downloadable: "true",
    status: "published"
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fetchCategories = async () => {
      try {
        const response = await api.get("/videos/categories");
        setCategories(response.data.categories || []);
      } catch {
        setMessage("Unable to load categories.");
      }
    };

    fetchCategories();
  }, []);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setMessage("");

    if (!form.title.trim() || !form.category_id) {
      setMessage("Title and category are required.");
      return;
    }

    if (
      uploadMode === "file" &&
      (!Number.isInteger(Number(form.duration_seconds)) ||
        Number(form.duration_seconds) <= 0)
    ) {
      setMessage("Enter a valid video duration in seconds.");
      return;
    }

    if (uploadMode === "youtube" && !form.youtube_url.trim()) {
      setMessage("Please enter a YouTube video URL.");
      return;
    }

    if (uploadMode === "file") {
      if (!videoFile) {
        setMessage("Please select a video file.");
        return;
      }

      const extension = videoFile.name
        .slice(videoFile.name.lastIndexOf("."))
        .toLowerCase();

      if (!ALLOWED_VIDEO_EXTENSIONS.includes(extension)) {
        setMessage("Only MP4, WebM, and MOV video files are allowed.");
        return;
      }

      if (videoFile.type && !ALLOWED_VIDEO_TYPES.includes(videoFile.type)) {
        setMessage("Unsupported video file format.");
        return;
      }

      if (videoFile.size > MAX_VIDEO_SIZE) {
        setMessage("Video file size must not exceed 500 MB.");
        return;
      }
    }

    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      if (!token) {
        setMessage("Please log in as an admin first.");
        return;
      }

      const headers = { Authorization: `Bearer ${token}` };
      let response;

      if (uploadMode === "youtube") {
        response = await api.post("/videos", {
          title: form.title.trim(),
          description: form.description,
          video_url: form.youtube_url.trim(),
          thumbnail_url:
            form.thumbnail_url.trim() ||
            getYouTubeThumbnailUrl(form.youtube_url),
          duration_seconds: Number(form.duration_seconds || 0),
          category_id: Number(form.category_id),
          is_downloadable: "false",
          status: form.status,
          access_level: "Free"
        }, { headers });
      } else {
        const data = new FormData();

        Object.entries(form).forEach(([key, value]) => {
          if (key !== "youtube_url") data.append(key, value);
        });

        data.append("video", videoFile);

        response = await api.post("/videos/upload", data, { headers });
      }

      setMessage(response.data.message || "Video saved successfully!");

      setForm({
        title: "",
        description: "",
        youtube_url: "",
        category_id: "",
        duration_seconds: "",
        thumbnail_url: "",
        is_downloadable: "true",
        status: "published"
      });

      setVideoFile(null);
      e.target.reset();
    } catch (error) {
      console.error("Video upload error:", error.response?.data || error);
      setMessage(error.response?.data?.message || "Unable to save video.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-upload min-h-screen bg-slate-100 dark:bg-slate-900 p-4 sm:p-6">
      <div className="w-full max-w-2xl mx-auto bg-white dark:bg-slate-800 p-5 sm:p-6 rounded-xl shadow">

        <h1 className="text-2xl font-bold mb-6 dark:text-white">
          Upload a New Video
        </h1>
        <div className="mb-6 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-700">
          <button
            type="button"
            onClick={() => {
              setUploadMode("file");
              setMessage("");
            }}
            className={`rounded-lg px-3 py-3 text-sm font-semibold transition ${
              uploadMode === "file"
                ? "bg-white text-slate-900 shadow dark:bg-slate-900 dark:text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Local Video File
          </button>
          <button
            type="button"
            onClick={() => {
              setUploadMode("youtube");
              setMessage("");
            }}
            className={`rounded-lg px-3 py-3 text-sm font-semibold transition ${
              uploadMode === "youtube"
                ? "bg-white text-slate-900 shadow dark:bg-slate-900 dark:text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            YouTube Link
          </button>
        </div>


        <form onSubmit={handleSubmit} className="space-y-4">

          <input
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="Video title"
            required
            className="w-full border p-3 rounded"
          />

          <textarea
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Video description"
            className="w-full border p-3 rounded"
          />

          <select
            name="category_id"
            value={form.category_id}
            onChange={handleChange}
            required
            className="w-full border p-3 rounded"
          >
            <option value="">Select category</option>

            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>

          <input
            name="thumbnail_url"
            value={form.thumbnail_url}
            onChange={handleChange}
            placeholder="Thumbnail image URL (optional)"
            className="w-full border p-3 rounded"
          />

          <input
            name="duration_seconds"
            type="number"
            min="1"
            value={form.duration_seconds}
            onChange={handleChange}
            placeholder={
              uploadMode === "youtube"
                ? "Duration in seconds (optional for YouTube)"
                : "Duration in seconds"
            }
            required={uploadMode === "file"}
            disabled={loading}
            className="w-full border p-3 rounded"
          />

          {uploadMode === "file" ? (
          <div>
            <label className="block mb-2 font-medium dark:text-white">
              Select video file
            </label>

            <input
              type="file"
              name="video"
              accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
              disabled={loading}
              onChange={(e) => {
                const selectedFile = e.target.files?.[0] || null;
                setMessage("");

                if (!selectedFile) {
                  setVideoFile(null);
                  return;
                }

                const extension = selectedFile.name
                  .slice(selectedFile.name.lastIndexOf("."))
                  .toLowerCase();

                if (!ALLOWED_VIDEO_EXTENSIONS.includes(extension)) {
                  setVideoFile(null);
                  setMessage("Only MP4, WebM, and MOV video files are allowed.");
                  e.target.value = "";
                  return;
                }

                if (
                  selectedFile.type &&
                  !ALLOWED_VIDEO_TYPES.includes(selectedFile.type)
                ) {
                  setVideoFile(null);
                  setMessage("Unsupported video file format.");
                  e.target.value = "";
                  return;
                }

                if (selectedFile.size > MAX_VIDEO_SIZE) {
                  setVideoFile(null);
                  setMessage("Video file size must not exceed 500 MB.");
                  e.target.value = "";
                  return;
                }

                setVideoFile(selectedFile);
              }}
            />

            <p className="mt-2 text-sm text-green-600">
              {videoFile
                ? `Selected: ${videoFile.name} (${(videoFile.size / (1024 * 1024)).toFixed(2)} MB)`
                : "No video selected. Maximum size: 500 MB."}
            </p>
          </div>

          ) : (
            <div>
              <label className="mb-2 block font-medium dark:text-white">
                YouTube video URL
              </label>
              <input
                type="url"
                name="youtube_url"
                value={form.youtube_url}
                onChange={handleChange}
                placeholder="https://www.youtube.com/watch?v=..."
                disabled={loading}
                required
                className="w-full rounded-lg border p-3 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
              />
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Supported: YouTube video, Shorts, Live and youtu.be links.
                Thumbnail is generated automatically when a custom one is not provided.
                Embedded YouTube videos cannot use YourTube downloads.
              </p>
            </div>
          )}

          <select
            name="is_downloadable"
            value={form.is_downloadable}
            onChange={handleChange}
            className="w-full border p-3 rounded"
          >
            <option value="true">Allow downloads</option>
            <option value="false">Do not allow downloads</option>
          </select>

          <select
            name="status"
            value={form.status}
            onChange={handleChange}
            className="w-full border p-3 rounded"
          >
            <option value="published">Publish now</option>
            <option value="draft">Save as draft</option>
          </select>

          <button
            type="submit"
            disabled={loading || (uploadMode === "file" && !videoFile)}
            className="w-full bg-blue-600 text-white p-3 rounded-lg disabled:opacity-50"
          >
            {loading ? "Saving..." : uploadMode === "youtube" ? "Add YouTube Video" : "Upload Video"}
          </button>

          {message && (
            <p className="text-sm font-medium dark:text-white">
              {message}
            </p>
          )}

        </form>
      </div>
    </div>
  );
}

export default AdminUpload;
