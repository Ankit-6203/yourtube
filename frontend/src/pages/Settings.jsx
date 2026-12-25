import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { getThemePreference, applyThemePreference } from "../utils/theme";

function Settings() {
  const navigate = useNavigate();

  const [theme, setTheme] = useState(() => getThemePreference());

  const [devices, setDevices] = useState([]);
  const [deviceLimit, setDeviceLimit] = useState(3);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [deviceError, setDeviceError] = useState("");
  const [deviceMessage, setDeviceMessage] = useState("");
  const [revokingId, setRevokingId] = useState(null);
  const [loginHistory, setLoginHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");


  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");

  const loadDevices = useCallback(async () => {
    try {
      setDevicesLoading(true);
      setDeviceError("");

      const response = await api.get("/users/devices");

      setDevices(response.data.devices || []);
      setDeviceLimit(response.data.limit || 3);
    } catch (error) {
      setDeviceError(
        error.response?.data?.message || "Unable to load trusted devices."
      );
    } finally {
      setDevicesLoading(false);
    }
  }, []);

  const loadLoginHistory = useCallback(async () => {
    try {
      setHistoryLoading(true);
      setHistoryError("");

      const response = await api.get("/users/login-history");
      setLoginHistory(response.data.history || []);
    } catch (error) {
      setHistoryError(
        error.response?.data?.message || "Unable to load login history."
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      navigate("/login");
      return;
    }

    const timer = setTimeout(() => {
      loadDevices();
      loadLoginHistory();
    }, 0);

    return () => clearTimeout(timer);
  }, [navigate, loadDevices, loadLoginHistory]);

  const changeTheme = (selectedTheme) => {
    setTheme(selectedTheme);
    applyThemePreference(selectedTheme);
  };

  const revokeDevice = async (deviceId) => {
    const confirmed = window.confirm(
      "Are you sure you want to revoke this device? It will no longer be allowed to download videos."
    );

    if (!confirmed) return;

    try {
      setRevokingId(deviceId);
      setDeviceError("");
      setDeviceMessage("");

      await api.delete(`/users/devices/${deviceId}`);

      setDevices((current) =>
        current.filter((device) => device.id !== deviceId)
      );

      setDeviceMessage("Device revoked successfully.");
    } catch (error) {
      setDeviceError(
        error.response?.data?.message || "Unable to revoke this device."
      );
    } finally {
      setRevokingId(null);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();

    setPasswordError("");
    setPasswordMessage("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 8 || new TextEncoder().encode(newPassword).length > 72) {
      setPasswordError("New password must be at least 8 characters and no more than 72 UTF-8 bytes.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError("New password must be different from your current password.");
      return;
    }

    try {
      setPasswordLoading(true);

      const response = await api.put("/users/change-password", {
        currentPassword,
        newPassword
      });

      setPasswordMessage(
        response.data.message || "Password changed successfully."
      );

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      window.alert("Password changed successfully. Please log in again.");

      localStorage.removeItem("token");
      localStorage.removeItem("user");
      navigate("/login", { replace: true });
    } catch (error) {
      setPasswordError(
        error.response?.data?.message || "Unable to change password. Please try again."
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return "Not available";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? "Not available"
      : date.toLocaleString();
  };

  return (
    <div className="settings-page min-h-screen bg-slate-100 dark:bg-slate-950 p-6 md:p-10">
      <div className="settings-card max-w-2xl mx-auto p-8 rounded-2xl">

        <span className="settings-eyebrow">YOUR ACCOUNT</span>
        <h1 className="text-3xl font-bold">
          Settings
        </h1>

        <p className="text-slate-500 dark:text-slate-300 mt-2">
          Customize your Yourtube experience.
        </p>

        <section className="settings-section mt-8">
          <h2 className="text-xl font-semibold dark:text-white">
            Appearance
          </h2>

          <p className="text-slate-500 dark:text-slate-400 mt-2">
            Choose automatic IST scheduling or set your theme manually.
          </p>

          <div className="flex flex-wrap gap-3 mt-5">
            {[
              { value: "auto", label: "🕒 Auto (IST)" },
              { value: "light", label: "☀️ Light" },
              { value: "dark", label: "🌙 Dark" },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => changeTheme(option.value)}
                aria-pressed={theme === option.value}
                className={`px-5 py-3 rounded-lg border font-medium transition-colors ${
                  theme === option.value
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white dark:bg-slate-800 text-slate-800 dark:text-white border-slate-300 dark:border-slate-700"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
            Auto: Light from 5:00 AM to 11:59 AM IST; Dark for the rest of the day.
            Manual selection disables automatic scheduling.
          </p>
        </section>

        <section className="settings-section mt-10 border-t pt-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold dark:text-white">
                Trusted Devices
              </h2>

              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                Manage devices allowed to download videos.
              </p>
            </div>

            <span className="text-sm font-semibold text-blue-600">
              {devices.length}/{deviceLimit}
            </span>
          </div>

          {deviceError && (
            <p className="mt-4 text-sm text-red-500">
              {deviceError}
            </p>
          )}

          {deviceMessage && (
            <p className="mt-4 text-sm text-green-600">
              {deviceMessage}
            </p>
          )}

          {devicesLoading ? (
            <p className="mt-5 text-slate-500 dark:text-slate-400">
              Loading devices...
            </p>
          ) : devices.length === 0 ? (
            <p className="mt-5 text-slate-500 dark:text-slate-400">
              No trusted devices registered yet. Log in again to register this browser.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {devices.map((device) => (
                  <div
                    key={device.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-slate-200 dark:border-slate-700 p-4"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-800 dark:text-white break-words">
                          {device.device_name || "Unknown device"}
                        </p>

                        {Boolean(device.is_current) && (
                          <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-700">
                            Current device
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                        Registered: {formatDate(device.created_at)}
                      </p>

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Expires: {formatDate(device.expires_at)}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={revokingId === device.id}
                      onClick={() => revokeDevice(device.id)}
                      className="shrink-0 rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      {revokingId === device.id ? "Revoking..." : "Revoke"}
                    </button>
                  </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={loadDevices}
            disabled={devicesLoading}
            className="mt-5 text-sm font-semibold text-blue-600 disabled:opacity-50"
          >
            Refresh Devices
          </button>
</section>

<section className="settings-section mt-10 border-t pt-8">
          <h2 className="text-xl font-semibold dark:text-white">
            Change Password
          </h2>

          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            Update your password to keep your account secure.
          </p>

          {passwordError && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-600 dark:text-red-400">
              {passwordError}
            </p>
          )}

          {passwordMessage && (
            <p role="status" className="mt-4 rounded-lg bg-green-50 dark:bg-green-950/40 p-3 text-sm text-green-600 dark:text-green-400">
              {passwordMessage}
            </p>
          )}

          <form onSubmit={changePassword} className="mt-5 space-y-4">
            <div>
              <label htmlFor="currentPassword" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Current Password
              </label>
              <input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label htmlFor="newPassword" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                New Password
              </label>
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
                minLength={8}
                required
              />
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Minimum 8 characters.
              </p>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                Confirm New Password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
                minLength={8}
                required
              />
            </div>

            <button
              type="submit"
              disabled={passwordLoading}
              className="rounded-lg bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 font-semibold disabled:opacity-50"
            >
              {passwordLoading ? "Updating..." : "Update Password"}
            </button>
          </form>
        </section>


        <section className="settings-section mt-10 border-t pt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold dark:text-white">
                Login Activity
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                Review your latest 50 successful and failed login attempts.
              </p>
            </div>

            <button
              type="button"
              onClick={loadLoginHistory}
              disabled={historyLoading}
              className="text-sm font-semibold text-blue-600 disabled:opacity-50"
            >
              {historyLoading ? "Refreshing..." : "Refresh History"}
            </button>
          </div>

          {historyError && (
            <p role="alert" className="mt-4 text-sm text-red-500">
              {historyError}
            </p>
          )}

          {historyLoading ? (
            <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
              Loading login activity...
            </p>
          ) : loginHistory.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
              No login activity found.
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {loginHistory.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800 dark:text-white">
                      {entry.browser || "Unknown browser"} · {entry.operating_system || "Unknown OS"}
                    </span>

                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        entry.login_status === "success"
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {entry.login_status === "success" ? "Successful" : "Failed"}
                    </span>
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <p>Device: {entry.device_type || "Unknown"}</p>
                    <p>IP address: {entry.ip_address || "Not available"}</p>
                    <p>Location: {entry.location || "Not available"}</p>
                    <p>Date: {formatDate(entry.created_at)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="settings-section mt-10 border-t pt-8">
          <h2 className="text-xl font-semibold dark:text-white">
            Account
          </h2>

          <button
            onClick={() => navigate("/profile")}
            className="mt-4 text-blue-600"
          >
            Edit Profile →
          </button>
        </section>

        <button
          onClick={() => navigate("/dashboard")}
          className="mt-10 block text-blue-600"
        >
          Back to Dashboard
        </button>

      </div>
    </div>
  );
}

export default Settings;
