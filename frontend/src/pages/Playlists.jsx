import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ListVideo, Plus, Trash2, Lock, Globe } from "lucide-react";
import api from "../services/api";

function Playlists() {
  const isLoggedIn = Boolean(localStorage.getItem("token"));
  const [mine, setMine] = useState([]);
  const [publicLists, setPublicLists] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("private");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadPlaylists = useCallback(async () => {
    setError("");

    try {
      const response = await api.get("/playlists/public");
      setPublicLists(response.data.playlists || []);
    } catch (err) {
      setPublicLists([]);
      setError(err.response?.data?.message || "Unable to load public playlists.");
    }

    if (isLoggedIn) {
      try {
        const response = await api.get("/playlists/my");
        setMine(response.data.playlists || []);
      } catch (err) {
        setMine([]);
        setError(err.response?.data?.message || "Unable to load your playlists.");
      }
    } else {
      setMine([]);
    }

    setLoading(false);
  }, [isLoggedIn]);

  useEffect(() => {
    const timer = setTimeout(() => loadPlaylists(), 0);
    return () => clearTimeout(timer);
  }, [loadPlaylists]);

  const createPlaylist = async (e) => {
    e.preventDefault();
    if (saving) return;

    try {
      setSaving(true);
      setError("");
      await api.post("/playlists", { title, description, visibility });
      setTitle("");
      setDescription("");
      setVisibility("private");
      await loadPlaylists();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create playlist.");
    } finally {
      setSaving(false);
    }
  };

  const deletePlaylist = async (id) => {
    if (!window.confirm("Delete this playlist?")) return;

    try {
      await api.delete(`/playlists/${id}`);
      await loadPlaylists();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to delete playlist.");
    }
  };

  const PlaylistCard = ({ playlist, owned = false }) => (
    <div key={playlist.id} className="playlist-library-card group overflow-hidden rounded-xl border border-white/10 bg-[#14141a] shadow-lg shadow-black/10 transition duration-300 hover:-translate-y-1 hover:border-red-500/30 hover:shadow-xl hover:shadow-black/20">
      <Link to={`/playlists/${playlist.id}`} className="block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500">
        <div className="playlist-library-thumbnail flex aspect-video items-center justify-center bg-white/5">
          {playlist.thumbnail_url ? (
            <img src={playlist.thumbnail_url.startsWith("/uploads/") ? `http://localhost:5001${playlist.thumbnail_url}` : playlist.thumbnail_url} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" decoding="async" loading="lazy" />
          ) : (
            <ListVideo size={48} className="text-gray-600" />
          )}
        </div>
        <div className="playlist-library-info p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="truncate text-lg font-semibold text-white">{playlist.title}</h3>
            {owned && (
              playlist.visibility === "public"
                ? <Globe size={16} className="shrink-0 text-green-400" />
                : <Lock size={16} className="shrink-0 text-gray-400" />
            )}
          </div>
          <p className="mt-2 line-clamp-2 text-sm text-gray-400">{playlist.description || "No description"}</p>
          <p className="mt-3 text-xs text-gray-500">
            {playlist.video_count || 0} videos
            {playlist.creator_name ? ` · By ${playlist.creator_name}` : ""}
          </p>
        </div>
      </Link>
      {owned && (
        <div className="border-t border-white/10 px-5 py-3">
          <button onClick={() => deletePlaylist(playlist.id)} className="flex items-center gap-2 text-sm text-red-400 hover:text-red-300">
            <Trash2 size={15} /> Delete playlist
          </button>
        </div>
      )}
    </div>
  );

  return (
    <main className="playlists-page min-h-screen bg-[#09090d] px-4 py-10 text-white md:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="playlist-library-heading"><p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-red-400">Your library</p><h1 className="text-3xl font-bold">Playlists</h1>
        <p className="mt-2 text-gray-400">Collect and organize videos you love.</p></div>

        {error && <p role="alert" className="mt-5 rounded-lg bg-red-950/50 p-3 text-red-300">{error}</p>}

        {isLoggedIn && (
          <form onSubmit={createPlaylist} className="playlists-create-form mt-8 w-full max-w-2xl rounded-2xl border border-white/10 bg-[#14141a] p-6">
            <h2 className="mb-5 flex items-center gap-2 text-xl font-semibold"><Plus size={21} /> Create a playlist</h2>
            <label htmlFor="playlist-title" className="mb-2 block text-sm text-gray-300">Playlist title</label>
            <input id="playlist-title" value={title} onChange={e => setTitle(e.target.value)} minLength={2} maxLength={150} required placeholder="e.g. Learn Python" className="mb-4 w-full rounded-lg border border-white/10 bg-gray-950 px-4 py-3 outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15" />
            <label htmlFor="playlist-description" className="mb-2 block text-sm text-gray-300">Description</label>
            <textarea id="playlist-description" value={description} onChange={e => setDescription(e.target.value)} maxLength={5000} rows={3} placeholder="What is this playlist about?" className="mb-4 w-full rounded-lg border border-white/10 bg-gray-950 px-4 py-3 outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15" />
            <label htmlFor="playlist-visibility" className="mb-2 block text-sm text-gray-300">Visibility</label>
            <select id="playlist-visibility" value={visibility} onChange={e => setVisibility(e.target.value)} className="mb-5 w-full rounded-lg border border-white/10 bg-gray-950 px-4 py-3">
              <option value="private">Private — only me</option>
              <option value="public">Public — everyone</option>
            </select>
            <button disabled={saving} className="rounded-lg bg-red-600 px-6 py-3 font-semibold hover:bg-red-700 disabled:opacity-50">
              {saving ? "Creating..." : "Create Playlist"}
            </button>
          </form>
        )}

        {loading ? (
          <p role="status" aria-live="polite" className="py-16 text-center text-gray-400">Loading playlists...</p>
        ) : (
          <>
            {isLoggedIn && (
              <section className="mt-12">
                <h2 className="mb-5 text-2xl font-bold">My Playlists</h2>
                {mine.length ? (
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {mine.map(p => <PlaylistCard key={p.id} playlist={p} owned />)}
                  </div>
                ) : (
                  <p className="rounded-xl border border-white/10 bg-[#14141a] p-6 text-gray-400">You haven't created any playlists yet.</p>
                )}
              </section>
            )}

            <section className="mt-12">
              <h2 className="mb-5 text-2xl font-bold">Explore Public Playlists</h2>
              {publicLists.length ? (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {publicLists.map(p => <PlaylistCard key={p.id} playlist={p} />)}
                </div>
              ) : (
                <p className="rounded-xl border border-white/10 bg-[#14141a] p-6 text-gray-400">No public playlists available yet.</p>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

export default Playlists;
