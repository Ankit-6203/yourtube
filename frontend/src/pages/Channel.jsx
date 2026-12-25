import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Users, Video, PlayCircle, ArrowLeft, UserPlus, UserCheck } from "lucide-react";
import api from "../services/api";

function Channel() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [channel, setChannel] = useState(null);
  const [videos, setVideos] = useState([]);
  const [subscribed, setSubscribed] = useState(false);
  const [isOwnChannel, setIsOwnChannel] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchChannel = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(`/channels/${id}`);
      setChannel(response.data.channel);
      setVideos(response.data.videos || []);

      if (localStorage.getItem("token")) {
        try {
          const statusResponse = await api.get(
            `/channels/${id}/subscription-status`
          );
          setSubscribed(statusResponse.data.subscribed);
          setIsOwnChannel(statusResponse.data.is_own_channel);
        } catch (statusError) {
          console.error("Subscription status error:", statusError);
        }
      } else {
        setSubscribed(false);
        setIsOwnChannel(false);
      }
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load this channel."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const timer = setTimeout(() => fetchChannel(), 0);
    return () => clearTimeout(timer);
  }, [fetchChannel]);

  const handleSubscription = async () => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }

    try {
      setActionLoading(true);

      const response = subscribed
        ? await api.delete(`/channels/${id}/subscribe`)
        : await api.post(`/channels/${id}/subscribe`);

      setSubscribed(response.data.subscribed);
      setChannel((current) => ({
        ...current,
        subscriber_count: response.data.subscriber_count
      }));
    } catch (err) {
      alert(err.response?.data?.message || "Unable to update subscription.");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <div className="min-h-screen bg-[#09090d] p-10 text-center text-gray-300">Loading channel...</div>;
  }

  if (error || !channel) {
    return (
      <div className="min-h-screen bg-[#09090d] p-10 text-center text-white">
        <p className="mb-4 text-red-400">{error || "Channel not found."}</p>
        <button onClick={() => navigate(-1)} className="rounded-lg bg-white/5 px-5 py-2">Go Back</button>
      </div>
    );
  }

  return (
    <div className="channel-page min-h-screen bg-[#09090d] px-4 py-8 text-white md:px-8">
      <div className="mx-auto max-w-7xl">
        <button onClick={() => navigate(-1)} className="mb-5 flex items-center gap-2 text-gray-400 hover:text-white">
          <ArrowLeft size={18} /> Back
        </button>

        <div className="channel-banner-shell relative mb-8 overflow-hidden rounded-2xl border border-white/10 bg-[#14141a]">
          {channel.banner_url ? (
            <img src={channel.banner_url} alt="Channel banner" className="channel-banner-image h-44 w-full object-cover md:h-64" decoding="async" />
          ) : (
            <div className="h-36 bg-gradient-to-r from-red-950 via-gray-800 to-gray-900 md:h-52" />
          )}

          <div className="channel-identity flex flex-col gap-5 p-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              {channel.profile_picture ? (
                <img src={channel.profile_picture} alt="" className="h-20 w-20 rounded-full border-4 border-gray-900 object-cover" decoding="async" loading="lazy" />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-700 text-3xl font-bold">
                  {(channel.channel_name || "C").charAt(0).toUpperCase()}
                </div>
              )}

              <div>
                <h1 className="text-2xl font-bold md:text-3xl">{channel.channel_name}</h1>
                <p className="mt-1 text-sm text-gray-400">@{channel.username}</p>
                <div className="mt-2 flex flex-wrap gap-4 text-sm text-gray-400">
                  <span className="flex items-center gap-1"><Users size={15} /> {Number(channel.subscriber_count || 0).toLocaleString()} subscribers</span>
                  <span className="flex items-center gap-1"><Video size={15} /> {channel.video_count || 0} videos</span>
                </div>
              </div>
            </div>

            {isOwnChannel ? (
              <Link to="/my-channel" className="rounded-lg bg-gray-700 px-5 py-3 text-center font-semibold hover:bg-gray-600">
                Edit Channel
              </Link>
            ) : (
              <button
                onClick={handleSubscription}
                disabled={actionLoading}
                className={`flex items-center justify-center gap-2 rounded-lg px-6 py-3 font-semibold disabled:opacity-60 ${
                  subscribed ? "bg-gray-700 hover:bg-gray-600" : "bg-red-600 hover:bg-red-700"
                }`}
              >
                {subscribed ? <UserCheck size={18} /> : <UserPlus size={18} />}
                {actionLoading ? "Please wait..." : subscribed ? "Subscribed" : "Subscribe"}
              </button>
            )}
          </div>

          {channel.description && (
            <div className="border-t border-white/10 px-6 py-5">
              <h2 className="mb-2 font-semibold">About</h2>
              <p className="whitespace-pre-wrap text-sm leading-6 text-gray-400">{channel.description}</p>
            </div>
          )}
        </div>

        <div className="channel-section-heading mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold">Videos</h2><p className="mt-1 text-sm text-gray-400">Explore this creator’s latest uploads</p></div><span className="text-sm text-gray-500">{videos.length} videos</span></div>

        {videos.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#14141a] p-10 text-center text-gray-400">
            This channel has not published any videos yet.
          </div>
        ) : (
          <div className="channel-video-grid grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {videos.map((video) => (
              <Link key={video.id} to={`/videos/${video.id}`} className="channel-video-card group overflow-hidden rounded-xl bg-[#14141a] transition hover:bg-white/10">
                <div className="channel-video-thumb relative flex items-center justify-center overflow-hidden bg-white/5">
                  {video.thumbnail_url ? (
                    <img src={video.thumbnail_url} alt={video.title} className="h-full w-full object-cover transition group-hover:scale-105" decoding="async" loading="lazy" />
                  ) : (
                    <PlayCircle size={42} className="text-gray-500" />
                  )}
                </div>
                <div className="channel-video-info p-4">
                  <h3 className="line-clamp-2 font-semibold">{video.title}</h3>
                  <p className="mt-2 text-xs text-gray-500">{video.duration_seconds || 0}s</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Channel;
