import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Save } from "lucide-react";
import api from "../services/api";

function MyChannel() {
  const navigate = useNavigate();
  const [channel, setChannel] = useState(null);
  const [channelName, setChannelName] = useState("");
  const [description, setDescription] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadChannel = async () => {
      try {
        const response = await api.get("/channels/my");
        const data = response.data.channel;

        setChannel(data);
        setChannelName(data.channel_name || "");
        setDescription(data.description || "");
        setBannerUrl(data.banner_url || "");
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load your channel.");
      } finally {
        setLoading(false);
      }
    };

    loadChannel();
  }, []);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await api.put("/channels/my", {
        channel_name: channelName,
        description,
        banner_url: bannerUrl
      });

      setChannel(response.data.channel);
      setMessage("Channel updated successfully.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update channel.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-[#09090d] p-10 text-center text-gray-300">Loading your channel...</div>;
  }

  if (error && !channel) {
    return (
      <div className="min-h-screen bg-[#09090d] p-10 text-center text-white">
        <p className="mb-4 text-red-400">{error}</p>
        <Link to="/dashboard" className="text-red-400 hover:underline">Back to Dashboard</Link>
      </div>
    );
  }

  return (
    <div className="creator-editor-page min-h-screen bg-[#09090d] px-4 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <button onClick={() => navigate(-1)} className="mb-6 flex items-center gap-2 text-gray-400 hover:text-white">
          <ArrowLeft size={18} /> Back
        </button>

        <div className="creator-editor-heading mb-7 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">My Channel</h1>
            <p className="mt-2 text-gray-400">Customize your creator profile.</p>
          </div>
          {channel?.id && (
            <Link to={`/channels/${channel.id}`} className="text-red-400 hover:underline">
              View Public Channel
            </Link>
          )}
        </div>

        <form onSubmit={handleSubmit} className="creator-editor-form space-y-5 rounded-2xl border border-white/10 bg-[#14141a] p-6">
          <div>
            <label className="mb-2 block text-sm font-medium">Channel Name</label>
            <input
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              minLength={2}
              maxLength={100}
              required
              className="w-full rounded-lg border border-white/10 bg-gray-950 px-4 py-3 outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Description / About</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={5000}
              rows={6}
              placeholder="Tell viewers about your channel..."
              className="w-full resize-y rounded-lg border border-white/10 bg-gray-950 px-4 py-3 outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
            />
            <p className="mt-1 text-right text-xs text-gray-500">{description.length}/5000</p>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Banner Image URL (HTTPS)</label>
            <input
              type="url"
              value={bannerUrl}
              onChange={(e) => setBannerUrl(e.target.value)}
              placeholder="https://example.com/banner.jpg"
              className="w-full rounded-lg border border-white/10 bg-gray-950 px-4 py-3 outline-none transition-colors focus:border-red-500 focus:ring-2 focus:ring-red-500/15"
            />
            <p className="mt-1 text-xs text-gray-500">Optional. Use a publicly accessible HTTPS image URL.</p>
          </div>

          {message && <p className="text-sm text-green-400">{message}</p>}
          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-5 py-3 font-semibold hover:bg-red-700 disabled:opacity-60"
          >
            <Save size={18} /> {saving ? "Saving..." : "Save Channel"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default MyChannel;
