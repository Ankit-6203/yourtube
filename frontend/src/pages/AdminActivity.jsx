import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function AdminActivity() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");

  const navigate = useNavigate();

  const fetchActivity = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/activity");
      setUsers(response.data.users || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load user activity."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivity();
  }, []);

  const fetchUserHistory = async (user) => {
    try {
      setSelectedUser(user);
      setHistory([]);
      setHistoryError("");
      setHistoryLoading(true);

      const response = await api.get(`/admin/activity/${user.id}`);

      setSelectedUser(response.data.user);
      setHistory(response.data.history || []);
    } catch (err) {
      setHistoryError(
        err.response?.data?.message ||
        "Unable to load login history."
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const filteredUsers = users.filter((user) => {
    const value = search.toLowerCase();

    return (
      String(user.username || "").toLowerCase().includes(value) ||
      String(user.email || "").toLowerCase().includes(value) ||
      String(user.id || "").includes(value)
    );
  });

  const formatDate = (date) => {
    if (!date) return "-";

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "-"
      : parsed.toLocaleString();
  };

  const summary = users.reduce(
    (result, user) => {
      result.totalAttempts += Number(user.total_login_attempts) || 0;
      result.successful += Number(user.successful_logins) || 0;
      result.failed += Number(user.failed_logins) || 0;
      return result;
    },
    { totalAttempts: 0, successful: 0, failed: 0 }
  );

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>User Activity</h1>
          <p style={styles.subtitle}>
            Monitor login attempts and user login history.
          </p>
        </div>

        <div style={styles.headerActions}>
          <button
            style={styles.secondaryButton}
            onClick={() => navigate("/admin/dashboard")}
          >
            Back to Dashboard
          </button>

          <button
            style={styles.primaryButton}
            onClick={fetchActivity}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      {!loading && !error && (
        <div style={styles.statsGrid}>
          <StatCard title="Total Users" value={users.length} />
          <StatCard title="Login Attempts" value={summary.totalAttempts} />
          <StatCard title="Successful Logins" value={summary.successful} />
          <StatCard title="Failed Logins" value={summary.failed} />
        </div>
      )}

      {error && (
        <div style={styles.error}>
          {error}
          <button style={styles.retryButton} onClick={fetchActivity}>
            Try Again
          </button>
        </div>
      )}

      {loading ? (
        <p style={styles.info}>Loading user activity...</p>
      ) : !error ? (
        <>
          <div style={styles.section}>
            <h2 style={styles.sectionHeading}>Login Summary</h2>

            <input
              style={styles.search}
              type="text"
              placeholder="Search by username, email or user ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            {filteredUsers.length === 0 ? (
              <p style={styles.info}>No users found.</p>
            ) : (
              <div style={styles.tableWrapper}>
                <table style={styles.table}>
                  <thead>
                    <tr>
                      <th style={styles.th}>ID</th>
                      <th style={styles.th}>Username</th>
                      <th style={styles.th}>Email</th>
                      <th style={styles.th}>Role</th>
                      <th style={styles.th}>Status</th>
                      <th style={styles.th}>Total Attempts</th>
                      <th style={styles.th}>Successful</th>
                      <th style={styles.th}>Failed</th>
                      <th style={styles.th}>Last Login</th>
                      <th style={styles.th}>Details</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredUsers.map((user) => (
                      <tr key={user.id}>
                        <td style={styles.td}>{user.id}</td>
                        <td style={styles.td}>{user.username}</td>
                        <td style={styles.td}>{user.email}</td>
                        <td style={styles.td}>{user.role}</td>
                        <td style={styles.td}>{user.status}</td>
                        <td style={styles.td}>
                          {Number(user.total_login_attempts) || 0}
                        </td>
                        <td style={styles.td}>
                          {Number(user.successful_logins) || 0}
                        </td>
                        <td style={styles.td}>
                          {Number(user.failed_logins) || 0}
                        </td>
                        <td style={styles.td}>
                          {formatDate(user.last_login)}
                        </td>
                        <td style={styles.td}>
                          <button
                            style={styles.viewButton}
                            onClick={() => fetchUserHistory(user)}
                          >
                            View History
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedUser && (
            <div style={styles.section}>
              <div style={styles.detailHeader}>
                <div>
                  <h2 style={styles.sectionHeading}>
                    Login History: {selectedUser.username}
                  </h2>
                  <p style={styles.subtitle}>
                    {selectedUser.email} · User ID: {selectedUser.id}
                  </p>
                </div>

                <button
                  style={styles.secondaryButton}
                  onClick={() => {
                    setSelectedUser(null);
                    setHistory([]);
                    setHistoryError("");
                  }}
                >
                  Close History
                </button>
              </div>

              {historyLoading ? (
                <p style={styles.info}>Loading login history...</p>
              ) : historyError ? (
                <div style={styles.error}>{historyError}</div>
              ) : history.length === 0 ? (
                <p style={styles.info}>No login history available.</p>
              ) : (
                <div style={styles.tableWrapper}>
                  <table style={styles.table}>
                    <thead>
                      <tr>
                        <th style={styles.th}>Date & Time</th>
                        <th style={styles.th}>Status</th>
                        <th style={styles.th}>IP Address</th>
                        <th style={styles.th}>Browser</th>
                        <th style={styles.th}>Operating System</th>
                        <th style={styles.th}>Device</th>
                        <th style={styles.th}>Location</th>
                      </tr>
                    </thead>

                    <tbody>
                      {history.map((item) => (
                        <tr key={item.id}>
                          <td style={styles.td}>
                            {formatDate(item.created_at)}
                          </td>
                          <td style={styles.td}>
                            <span
                              style={{
                                ...styles.status,
                                background:
                                  item.login_status === "success"
                                    ? "#dcfce7"
                                    : "#fee2e2",
                                color:
                                  item.login_status === "success"
                                    ? "#166534"
                                    : "#991b1b"
                              }}
                            >
                              {item.login_status}
                            </span>
                          </td>
                          <td style={styles.td}>{item.ip_address || "-"}</td>
                          <td style={styles.td}>{item.browser || "-"}</td>
                          <td style={styles.td}>
                            {item.operating_system || "-"}
                          </td>
                          <td style={styles.td}>{item.device_type || "-"}</td>
                          <td style={styles.td}>{item.location || "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p style={styles.note}>
                Showing up to the latest 100 login records.
              </p>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}

function StatCard({ title, value }) {
  return (
    <div style={styles.statCard}>
      <p style={styles.statTitle}>{title}</p>
      <h2 style={styles.statValue}>
        {Number(value).toLocaleString()}
      </h2>
    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    background: "#f3f4f6",
    padding: "30px",
    color: "#1f2937"
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "15px",
    marginBottom: "25px"
  },
  heading: {
    fontSize: "30px",
    margin: 0
  },
  subtitle: {
    color: "#6b7280",
    marginTop: "7px"
  },
  headerActions: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap"
  },
  primaryButton: {
    background: "#2563eb",
    color: "#fff",
    border: "none",
    padding: "11px 17px",
    borderRadius: "7px",
    cursor: "pointer"
  },
  secondaryButton: {
    background: "#374151",
    color: "#fff",
    border: "none",
    padding: "11px 17px",
    borderRadius: "7px",
    cursor: "pointer"
  },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: "15px",
    marginBottom: "25px"
  },
  statCard: {
    background: "#fff",
    padding: "20px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
  },
  statTitle: {
    color: "#6b7280",
    margin: 0
  },
  statValue: {
    fontSize: "27px",
    margin: "12px 0 0"
  },
  section: {
    background: "#fff",
    padding: "22px",
    borderRadius: "10px",
    marginBottom: "25px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
  },
  sectionHeading: {
    fontSize: "21px",
    margin: "0 0 15px"
  },
  search: {
    width: "100%",
    maxWidth: "420px",
    padding: "11px",
    marginBottom: "18px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    boxSizing: "border-box"
  },
  tableWrapper: {
    overflowX: "auto"
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    minWidth: "1050px"
  },
  th: {
    background: "#f1f5f9",
    padding: "12px",
    textAlign: "left",
    borderBottom: "1px solid #e5e7eb",
    whiteSpace: "nowrap"
  },
  td: {
    padding: "12px",
    borderBottom: "1px solid #e5e7eb",
    fontSize: "14px"
  },
  viewButton: {
    background: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "5px",
    padding: "8px 11px",
    cursor: "pointer",
    whiteSpace: "nowrap"
  },
  status: {
    padding: "5px 9px",
    borderRadius: "5px",
    fontSize: "12px",
    fontWeight: "bold"
  },
  detailHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px"
  },
  info: {
    padding: "15px",
    background: "#fff",
    borderRadius: "7px",
    color: "#6b7280"
  },
  error: {
    padding: "15px",
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: "7px",
    marginBottom: "18px"
  },
  retryButton: {
    marginLeft: "12px",
    padding: "7px 12px",
    cursor: "pointer"
  },
  note: {
    color: "#6b7280",
    fontSize: "13px",
    marginTop: "15px"
  }
};

export default AdminActivity;
