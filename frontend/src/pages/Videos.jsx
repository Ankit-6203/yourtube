
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, PlayCircle, Video, RefreshCw } from "lucide-react";
import api from "../services/api";

function Videos() {
  const [videos, setVideos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const fetchData = async () => {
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
  };

  useEffect(() => {
    fetchData();
  }, []);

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

  return (
    <div className="min-h-screen bg-gray-950 text-white px-4 py-8 md:px-8">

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
          onClick={() => navigate("/")}
          className="rounded-lg bg-red-600 px-5 py-3 font-semibold hover:bg-red-700"
        >
          Home
        </button>
      </div>

      <div className="mb-8 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-3.5 text-gray-400" size={20} />

          <input
            type="text"
            placeholder="Search videos, descriptions or categories..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-gray-700 bg-gray-900 py-3 pl-12 pr-4 text-white outline-none focus:border-red-500"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="rounded-xl border border-gray-700 bg-gray-900 px-4 py-3 text-white"
        >
          <option value="">All Categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="py-20 text-center text-gray-400">
          <RefreshCw className="mx-auto mb-3 animate-spin" size={32} />
          Loading videos...
        </div>
      ) : error ? (
        <div className="py-16 text-center">
          <p className="mb-4 text-red-400">{error}</p>
          <button
            onClick={fetchData}
            className="rounded-lg bg-red-600 px-5 py-2"
          >
            Try Again
          </button>
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="py-20 text-center text-gray-400">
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
            {filteredVideos.length} videos available
          </p>

          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredVideos.map((video) => (
              <div
                key={video.id}
                onClick={() => navigate(`/videos/${video.id}`)}
                className="group cursor-pointer overflow-hidden rounded-xl bg-gray-900 transition hover:-translate-y-1 hover:bg-gray-800"
              >
                <div className="relative h-48 overflow-hidden bg-gray-800">
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={video.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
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
                </div>

                <div className="p-4">
                  <h2 className="line-clamp-2 text-lg font-semibold">
                    {video.title}
                  </h2>

                  <p className="mt-2 line-clamp-2 text-sm text-gray-400">
                    {video.description || "No description available."}
                  </p>

                  <p className="mt-3 text-sm text-red-400">
                    {video.category_name || "Uncategorized"}
                  </p>

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/videos/${video.id}`);
                    }}
                    className="mt-4 w-full rounded-lg bg-red-600 py-2 font-semibold transition hover:bg-red-700"
                  >
                    Watch Video
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export default Videos;
