

import { useEffect, useState } from "react";
import api from "../services/api";

const MAX_VIDEO_SIZE = 500 * 1024 * 1024;

const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime"
];

const ALLOWED_VIDEO_EXTENSIONS = [".mp4", ".webm", ".mov"];

function AdminUpload() {
  const [categories, setCategories] = useState([]);
  const [videoFile, setVideoFile] = useState(null);
  const [form, setForm] = useState({
    title: "",
    description: "",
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
      } catch (error) {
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

    if (
      videoFile.type &&
      !ALLOWED_VIDEO_TYPES.includes(videoFile.type)
    ) {
      setMessage("Unsupported video file format.");
      return;
    }

    if (videoFile.size > MAX_VIDEO_SIZE) {
      setMessage("Video file size must not exceed 500 MB.");
      return;
    }

    const data = new FormData();

    Object.entries(form).forEach(([key, value]) => {
      data.append(key, value);
    });

    data.append("video", videoFile);

    try {
      setLoading(true);

      const token = localStorage.getItem("token");

      if (!token) {
        setMessage("Please log in as an admin first.");
        return;
      }

      const response = await api.post("/videos/upload", data, {
  headers: {
    Authorization: `Bearer ${token}`,
    
  }
});

      setMessage(
        response.data.message || "Video uploaded successfully!"
      );

      setForm({
        title: "",
        description: "",
        category_id: "",
        duration_seconds: "",
        thumbnail_url: "",
        is_downloadable: "true",
        status: "published"
      });

      setVideoFile(null);
      e.target.reset();

    } catch (error) {
      console.error("Upload error:", error.response?.data || error);

      setMessage(
        error.response?.data?.message || "Video upload failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-900 p-6">
      <div className="max-w-2xl mx-auto bg-white dark:bg-slate-800 p-6 rounded-xl shadow">

        <h1 className="text-2xl font-bold mb-6 dark:text-white">
          Upload a New Video
        </h1>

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
            placeholder="Duration in seconds"
            required
            className="w-full border p-3 rounded"
          />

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
            disabled={loading || !videoFile}
            className="w-full bg-blue-600 text-white p-3 rounded-lg disabled:opacity-50"
          >
            {loading ? "Uploading..." : "Upload Video"}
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
