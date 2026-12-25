import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function AdminActivity() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [summary, setSummary] = useState({
    totalUsers: 0, totalAttempts: 0, successful: 0, failed: 0
  });
  const [selectedUser, setSelectedUser] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState("");
  const [historyError, setHistoryError] = useState("");

  const navigate = useNavigate();

  const fetchActivity = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/activity", {
        params: { search: search.trim(), page, limit: 10 }
      });
      setUsers(response.data.users || []);
      setTotal(Number(response.data.total) || 0);
      setTotalPages(Number(response.data.totalPages) || 0);
      setSummary(response.data.summary || {
        totalUsers: 0, totalAttempts: 0, successful: 0, failed: 0
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load user activity."
      );
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchActivity();
    }, 350);

    return () => clearTimeout(timer);
  }, [fetchActivity]);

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

  const formatDate = (date) => {
    if (!date) return "-";

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "-"
      : parsed.toLocaleString();
  };

  return (
    <div className="admin-activity" style={styles.container}>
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
          <StatCard title="Total Users" value={summary.totalUsers} />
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
              onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
            />

            {users.length === 0 ? (
              <p style={styles.info}>No users found.</p>
            ) : (
              <div className="admin-table-scroll" style={styles.tableWrapper}>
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
                    {users.map((user) => (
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

          {total > 0 && (
            <div style={styles.pagination}>
              <button
                type="button"
                style={styles.pageButton}
                onClick={() => setPage((current) => current - 1)}
                disabled={page <= 1 || loading}
              >
                Previous
              </button>
              <span style={styles.pageText}>
                Page {page} of {totalPages} · Showing {users.length} of {total} users
              </span>
              <button
                type="button"
                style={styles.pageButton}
                onClick={() => setPage((current) => current + 1)}
                disabled={page >= totalPages || loading}
              >
                Next
              </button>
            </div>
          )}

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
                <div className="admin-table-scroll" style={styles.tableWrapper}>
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
                                    ? "#123322"
                                    : "#3a1820",
                                color:
                                  item.login_status === "success"
                                    ? "#86efac"
                                    : "#fda4af"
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
    background: "#0f0f0f",
    padding: "30px",
    color: "#f4f4f5"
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
    color: "#a1a1aa",
    marginTop: "7px"
  },
  headerActions: {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap"
  },
  primaryButton: {
    background: "#ef233c",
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
    background: "#18181b",
    padding: "20px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
  },
  statTitle: {
    color: "#a1a1aa",
    margin: 0
  },
  statValue: {
    fontSize: "27px",
    margin: "12px 0 0"
  },
  section: {
    background: "#18181b",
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
    border: "1px solid #303038",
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
    background: "#202027",
    padding: "12px",
    textAlign: "left",
    borderBottom: "1px solid #303038",
    whiteSpace: "nowrap"
  },
  td: {
    padding: "12px",
    borderBottom: "1px solid #303038",
    fontSize: "14px"
  },
  viewButton: {
    background: "#ef233c",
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
    background: "#18181b",
    borderRadius: "7px",
    color: "#a1a1aa"
  },
  error: {
    padding: "15px",
    background: "#3a1820",
    color: "#fda4af",
    borderRadius: "7px",
    marginBottom: "18px"
  },
  retryButton: {
    marginLeft: "12px",
    padding: "7px 12px",
    cursor: "pointer"
  },
  note: {
    color: "#a1a1aa",
    fontSize: "13px",
    marginTop: "15px"
  },
  pagination: {
    display: "flex", justifyContent: "center", alignItems: "center",
    flexWrap: "wrap", gap: "14px", marginTop: "18px"
  },
  pageButton: {
    padding: "9px 15px", border: "1px solid #303038",
    borderRadius: "6px", background: "#18181b", cursor: "pointer"
  },
  pageText: { color: "#a1a1aa", fontSize: "14px" }
};

export default AdminActivity;
