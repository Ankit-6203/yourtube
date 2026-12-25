import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Users, Video, UserRound } from "lucide-react";
import api from "../services/api";

function Subscriptions() {
  const [channels, setChannels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadSubscriptions = async () => {
      try {
        const response = await api.get("/channels/my/subscriptions");
        setChannels(response.data.channels || []);
      } catch (err) {
        setError(err.response?.data?.message || "Unable to load subscriptions.");
      } finally {
        setLoading(false);
      }
    };

    loadSubscriptions();
  }, []);

  return (
    <div className="subscriptions-page min-h-screen bg-[#0f0f0f] px-4 py-10 text-white md:px-8">
      <div className="mx-auto max-w-6xl">
        <h1 className="text-3xl font-bold">Your Subscriptions</h1>
        <p className="mt-2 text-gray-400">Channels you follow on YourTube.</p>

        {loading ? (
          <p className="py-16 text-center text-gray-400">Loading subscriptions...</p>
        ) : error ? (
          <p className="py-16 text-center text-red-400">{error}</p>
        ) : channels.length === 0 ? (
          <div className="mt-8 rounded-xl border border-white/10 bg-[#14141a] p-10 text-center">
            <Users size={42} className="mx-auto text-gray-500" />
            <h2 className="mt-4 text-xl font-semibold">No subscriptions yet</h2>
            <p className="mt-2 text-gray-400">Explore videos and subscribe to creators you like.</p>
            <Link to="/videos" className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-3 font-semibold hover:bg-red-700">
              Explore Videos
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {channels.map((channel) => (
              <Link key={channel.id} to={`/channels/${channel.id}`} className="subscription-channel-card flex items-center gap-4 rounded-2xl border border-white/10 bg-[#181818] p-5 transition duration-300 hover:border-red-500/30 hover:bg-[#202020]">
                {channel.profile_picture ? (
                  <img
                    src={
                      channel.profile_picture.startsWith("/uploads/")
                        ? `http://localhost:5001${channel.profile_picture}`
                        : channel.profile_picture
                    }
                    alt=""
                    className="h-16 w-16 rounded-full object-cover" decoding="async" loading="lazy" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gray-700">
                    <UserRound size={28} />
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{channel.channel_name}</h2>
                  <p className="mt-1 text-sm text-gray-400">@{channel.username}</p>
                  <div className="mt-2 flex gap-3 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><Users size={13} /> {channel.subscriber_count}</span>
                    <span className="flex items-center gap-1"><Video size={13} /> {channel.video_count}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default Subscriptions;
