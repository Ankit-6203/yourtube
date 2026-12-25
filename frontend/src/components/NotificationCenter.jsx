import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Bell, X, Trash2, CheckCheck } from "lucide-react";
import api from "../services/api";

function NotificationCenter() {
  const location = useLocation();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const getConfig = () => {
    const token = localStorage.getItem("token");

    return token
      ? { headers: { Authorization: `Bearer ${token}` } }
      : null;
  };

  const refreshUnreadCount = useCallback(async () => {
    const config = getConfig();

    if (!config) {
      setUnreadCount(0);
      setNotifications([]);
      setIsOpen(false);
      return;
    }

    try {
      const response = await api.get(
        "/notifications/unread-count",
        config
      );

      setUnreadCount(Number(response.data.unreadCount) || 0);
    } catch (err) {
      console.error("Unread notification count error:", err);
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    const config = getConfig();

    if (!config) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [listResponse, countResponse] = await Promise.all([
        api.get("/notifications", config),
        api.get("/notifications/unread-count", config)
      ]);

      setNotifications(listResponse.data.notifications || []);
      setUnreadCount(Number(countResponse.data.unreadCount) || 0);
    } catch (err) {
      console.error("Notification loading error:", err);

      setError(
        err.response?.data?.message ||
        "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => refreshUnreadCount(), 0);
    const interval = setInterval(refreshUnreadCount, 30000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [refreshUnreadCount, location.pathname]);

  const handleMarkRead = async (id) => {
    const config = getConfig();
    if (!config) return;

    try {
      await api.put(`/notifications/${id}/read`, {}, config);
      await loadNotifications();
    } catch (err) {
      console.error("Mark notification read error:", err);
      setError("Unable to update notification.");
    }
  };

  const handleMarkAllRead = async () => {
    const config = getConfig();
    if (!config) return;

    try {
      await api.put("/notifications/read-all", {}, config);
      await loadNotifications();
    } catch (err) {
      console.error("Mark all notifications read error:", err);
      setError("Unable to update notifications.");
    }
  };

  const handleDelete = async (id) => {
    const config = getConfig();
    if (!config) return;

    try {
      await api.delete(`/notifications/${id}`, config);
      await loadNotifications();
    } catch (err) {
      console.error("Delete notification error:", err);
      setError("Unable to delete notification.");
    }
  };

  const getTypeLabel = (type) => {
    switch (type) {
      case "payment_success":
        return "PAYMENT";
      case "expiry_reminder":
        return "REMINDER";
      case "subscription_expired":
        return "EXPIRED";
      default:
        return "NOTIFICATION";
    }
  };

  const getTypeStyle = (type) => {
    switch (type) {
      case "payment_success":
        return "bg-emerald-500/15 text-emerald-400";
      case "expiry_reminder":
        return "bg-amber-500/15 text-amber-400";
      case "subscription_expired":
        return "bg-red-500/15 text-red-400";
      default:
        return "bg-blue-500/15 text-blue-400";
    }
  };

  if (!localStorage.getItem("token")) {
    return null;
  }

  return (
    <div className="notification-center relative z-[110]">
      <button
        type="button"
        onClick={() => {
          const next = !isOpen;
          setIsOpen(next);

          if (next) {
            loadNotifications();
          }
        }}
        className="relative flex h-11 w-11 items-center justify-center rounded-full border border-gray-300 bg-white text-gray-800 shadow-lg transition hover:bg-gray-100"
        aria-label="Notifications"
        aria-expanded={isOpen}
      >
        <Bell size={21} />

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-14 w-[min(92vw,380px)] overflow-hidden rounded-xl border border-white/10 bg-[#18181b] text-[#f1f1f1] shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 p-4">
            <div>
              <h3 className="font-bold">Notifications</h3>
              <p className="text-xs text-[#a1a1aa]">
                {unreadCount} unread
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={unreadCount === 0}
                className="text-xs font-semibold text-red-400 hover:text-red-300 disabled:opacity-40"
                title="Mark all as read"
              >
                <CheckCheck size={19} />
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-[#a1a1aa] hover:text-white"
                aria-label="Close notifications"
              >
                <X size={19} />
              </button>
            </div>
          </div>

          {error && (
            <p className="p-3 text-sm text-red-600">
              {error}
            </p>
          )}

          <div className="max-h-[420px] overflow-y-auto">
            {loading ? (
              <p className="p-5 text-center text-sm text-[#a1a1aa]">
                Loading notifications...
              </p>
            ) : notifications.length === 0 ? (
              <p className="p-6 text-center text-sm text-[#a1a1aa]">
                You have no notifications yet.
              </p>
            ) : (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`border-b border-white/5 p-4 ${
                    Number(notification.is_read) === 0
                      ? "bg-red-500/10"
                      : ""
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span
                        className={`mb-2 inline-block rounded px-2 py-1 text-[10px] font-bold tracking-wide ${getTypeStyle(notification.notification_type)}`}
                      >
                        {getTypeLabel(notification.notification_type)}
                      </span>

                      <p className="font-semibold text-[#f1f1f1]">
                        {notification.title}
                      </p>

                      <p className="mt-1 break-words text-sm text-[#a1a1aa]">
                        {notification.message}
                      </p>

                      <p className="mt-2 text-xs text-[#71717a]">
                        {new Date(notification.created_at).toLocaleString()}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDelete(notification.id)}
                      className="text-[#71717a] hover:text-red-400"
                      aria-label="Delete notification"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>

                  {Number(notification.is_read) === 0 && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(notification.id)}
                      className="mt-3 text-xs font-semibold text-red-400 hover:text-red-300"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationCenter;
