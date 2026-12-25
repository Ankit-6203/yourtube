import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ListVideo, Trash2, Play, Plus, ArrowUp, ArrowDown, Pencil, X } from "lucide-react";
import api from "../services/api";

function PlaylistDetails() {
  const { id } = useParams();
  const [playlist, setPlaylist] = useState(null);
  const [videos, setVideos] = useState([]);
  const [availableVideos, setAvailableVideos] = useState([]);
  const [selectedVideo, setSelectedVideo] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editVisibility, setEditVisibility] = useState("private");

  let currentUser = null;
  try {
    currentUser = JSON.parse(localStorage.getItem("user") || "null");
  } catch {}

  const isOwner = Boolean(currentUser && playlist && String(currentUser.id) === String(playlist.user_id));

  const loadPlaylist = useCallback(async () => {
    try {
      setError("");
      const response = await api.get(`/playlists/${id}`);
      setPlaylist(response.data.playlist);
      setVideos(response.data.videos || []);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load playlist.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => loadPlaylist(), 0);
    return () => clearTimeout(timer);
  }, [loadPlaylist]);

  useEffect(() => {
    if (!isOwner) return;

    api.get("/videos")
      .then(response => setAvailableVideos(response.data.videos || []))
      .catch(() => setAvailableVideos([]));
  }, [isOwner]);

  const startEditing = () => {
    setEditTitle(playlist.title || "");
    setEditDescription(playlist.description || "");
    setEditVisibility(playlist.visibility || "private");
    setEditing(true);
    setError("");
  };

  const savePlaylist = async (e) => {
    e.preventDefault();
    if (busy) return;

    try {
      setBusy(true);
      await api.put(`/playlists/${id}`, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        visibility: editVisibility
      });

      setPlaylist(prev => ({
        ...prev,
        title: editTitle.trim(),
        description: editDescription.trim(),
        visibility: editVisibility
      }));
      setEditing(false);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update playlist.");
    } finally {
      setBusy(false);
    }
  };

  const addVideo = async () => {
    if (!selectedVideo || busy) return;
    try {
      setBusy(true);
      await api.post(`/playlists/${id}/videos`, { video_id: selectedVideo });
      setSelectedVideo("");
      await loadPlaylist();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to add video.");
    } finally {
      setBusy(false);
    }
  };

  const removeVideo = async (videoId) => {
    try {
      await api.delete(`/playlists/${id}/videos/${videoId}`);
      await loadPlaylist();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to remove video.");
    }
  };

  const moveVideo = async (index, direction) => {
    const next = [...videos];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;

    [next[index], next[target]] = [next[target], next[index]];

    try {
      setBusy(true);
      await api.put(`/playlists/${id}/reorder`, {
        video_ids: next.map(video => video.id)
      });
      setVideos(next);
    } catch (err) {
      setError(err.response?.data?.message || "Unable to reorder videos.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <main role="status" aria-live="polite" className="min-h-screen bg-[#09090d] p-10 text-center text-gray-400">Loading playlist...</main>;

  if (error && !playlist) {
    return <main className="min-h-screen bg-[#09090d] p-10 text-center text-red-400">{error}<div><Link to="/playlists" className="mt-5 inline-block text-white underline focus-visible:outline-2 focus-visible:outline-red-500">Back to playlists</Link></div></main>;
  }

  if (!playlist) return null;

  return (
    <main className="playlist-details-page min-h-screen bg-[#09090d] px-4 py-10 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <Link to="/playlists" className="text-sm text-gray-400 hover:text-white">← Back to playlists</Link>

        <div className="playlist-details-hero mt-6 rounded-2xl border border-white/10 bg-[#14141a] p-6 md:p-8">
          <div className="flex items-center gap-3">
            <ListVideo size={35} className="text-red-500" />
            <div>
              <h1 className="text-3xl font-bold">{playlist.title}</h1>
              <p className="mt-1 text-sm text-gray-400">By {playlist.creator_name} · {playlist.visibility}</p>
            </div>
          </div>
          {playlist.description && <p className="mt-5 text-gray-300">{playlist.description}</p>}
          <p className="mt-3 text-sm text-gray-500">{videos.length} videos</p>

          {isOwner && (
            <div className="mt-5">
              {!editing ? (
                <button
                  onClick={startEditing}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-2 text-sm font-semibold text-gray-200 hover:border-red-500 hover:text-white"
                >
                  <Pencil size={16} /> Edit Playlist
                </button>
              ) : (
                <form onSubmit={savePlaylist} className="playlist-edit-form mt-4 space-y-4 rounded-xl border border-white/10 bg-gray-950 p-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold">Edit playlist details</h2>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-lg p-2 text-gray-400 hover:bg-white/10 hover:text-white"
                      aria-label="Cancel editing"
                    >
                      <X size={18} />
                    </button>
                  </div>

                  <div>
                    <label htmlFor="edit-playlist-title" className="mb-2 block text-sm text-gray-300">Playlist title</label>
                    <input
                      id="edit-playlist-title"
                      type="text"
                      required
                      minLength={2}
                      maxLength={150}
                      value={editTitle}
                      onChange={e => setEditTitle(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#14141a] px-4 py-3 text-white outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                      placeholder="Enter playlist title"
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-playlist-description" className="mb-2 block text-sm text-gray-300">Description</label>
                    <textarea
                      id="edit-playlist-description"
                      maxLength={5000}
                      rows={3}
                      value={editDescription}
                      onChange={e => setEditDescription(e.target.value)}
                      className="w-full resize-y rounded-lg border border-white/10 bg-[#14141a] px-4 py-3 text-white outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                      placeholder="Describe your playlist"
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-playlist-visibility" className="mb-2 block text-sm text-gray-300">Visibility</label>
                    <select
                      id="edit-playlist-visibility"
                      value={editVisibility}
                      onChange={e => setEditVisibility(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#14141a] px-4 py-3 text-white outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
                    >
                      <option value="public">Public</option>
                      <option value="private">Private</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="submit"
                      disabled={busy || editTitle.trim().length < 2}
                      className="rounded-lg bg-red-600 px-5 py-2.5 font-semibold hover:bg-red-700 disabled:opacity-50"
                    >
                      {busy ? "Saving..." : "Save Changes"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      disabled={busy}
                      className="rounded-lg bg-white/5 px-5 py-2.5 font-semibold hover:bg-white/10 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {error && <p role="alert" className="mt-5 rounded-lg bg-red-950/50 p-3 text-red-300">{error}</p>}

        {isOwner && (
          <div className="playlist-add-video-bar mt-6 flex flex-col gap-3 rounded-xl border border-white/10 bg-[#14141a] p-5 sm:flex-row">
            <select aria-label="Select a video to add to this playlist" value={selectedVideo} onChange={e => setSelectedVideo(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-white/10 bg-gray-950 px-4 py-3">
              <option value="">Select a published video</option>
              {availableVideos.filter(v => !videos.some(item => String(item.id) === String(v.id))).map(v => (
                <option key={v.id} value={v.id}>{v.title}</option>
              ))}
            </select>
            <button onClick={addVideo} disabled={!selectedVideo || busy} className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-3 font-semibold hover:bg-red-700 disabled:opacity-50">
              <Plus size={18} /> Add video
            </button>
          </div>
        )}

        <section className="mt-8 space-y-4">
          {videos.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#14141a] p-10 text-center text-gray-400">This playlist has no videos yet.</div>
          ) : videos.map((video, index) => (
            <div key={video.id} className="playlist-video-row flex flex-col gap-4 rounded-xl border border-white/10 bg-[#14141a] p-4 sm:flex-row sm:items-center">
              <Link to={`/videos/${video.id}`} className="playlist-video-thumbnail relative block aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-white/5 sm:w-52">
                {video.thumbnail_url ? <img src={video.thumbnail_url.startsWith("/uploads/") ? `http://localhost:5001${video.thumbnail_url}` : video.thumbnail_url} alt="" className="h-full w-full object-cover" decoding="async" loading="lazy" /> : <div className="flex h-full items-center justify-center"><Play size={30} /></div>}
              </Link>
              <div className="min-w-0 flex-1">
                <Link to={`/videos/${video.id}`} className="font-semibold hover:text-red-400">{video.title}</Link>
                <p className="mt-2 line-clamp-2 text-sm text-gray-400">{video.description}</p>
                <p className="mt-2 text-xs text-gray-500">{video.uploader_name || "YourTube creator"}</p>
              </div>
              {isOwner && (
                <div className="flex items-center gap-2">
                  <button title="Move up" aria-label={`Move ${video.title} up`} disabled={index === 0 || busy} onClick={() => moveVideo(index, -1)} className="rounded-lg bg-white/5 p-2 hover:bg-white/10 disabled:opacity-30"><ArrowUp size={18} /></button>
                  <button title="Move down" aria-label={`Move ${video.title} down`} disabled={index === videos.length - 1 || busy} onClick={() => moveVideo(index, 1)} className="rounded-lg bg-white/5 p-2 hover:bg-white/10 disabled:opacity-30"><ArrowDown size={18} /></button>
                  <button title="Remove video" aria-label={`Remove ${video.title} from playlist`} onClick={() => removeVideo(video.id)} className="rounded-lg bg-red-950 p-2 text-red-400 hover:bg-red-900"><Trash2 size={18} /></button>
                </div>
              )}
            </div>
          ))}
        </section>
      </div>
    </main>
  );
}

export default PlaylistDetails;
