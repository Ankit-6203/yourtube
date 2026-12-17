

import { useEffect, useState } from "react";
import api from "../services/api";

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
    setMessage("");
console.log("Video file state:", videoFile);
    if (!videoFile) {
      setMessage("Please select a video file.");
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
  accept="video/*"
  onChange={(e) => {
    const selectedFile = e.target.files[0];

    console.log("Selected file:", selectedFile);

    setVideoFile(selectedFile || null);
  }}
/>

<p className="mt-2 text-sm text-green-600">
  {videoFile
    ? `Selected video: ${videoFile.name}`
    : "No video selected"}
</p>

            {videoFile && (
              <p className="mt-2 text-sm text-green-600">
                Selected video: {videoFile.name}
              </p>
            )}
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
            disabled={loading}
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
