
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";

function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [view, setView] = useState("active");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ======================================
  // LOAD USERS
  // ======================================
  const fetchUsers = useCallback(async ({ preserveMessages = false } = {}) => {
    try {
      setLoading(true);

      if (!preserveMessages) {
        setError("");
        setMessage("");
      }

      const endpoint =
        view === "deleted"
          ? "/admin/users/deleted"
          : "/admin/users";

      const response = await api.get(endpoint, {
        params: {
          search: debouncedSearch,
          page,
          limit: 10
        }
      });

      setUsers(response.data.users || []);
      setTotal(Number(response.data.total) || 0);
      setTotalPages(Number(response.data.totalPages) || 0);
      return true;
    } catch (err) {
      console.error("Fetch users error:", err);
      setError(
        err.response?.data?.message || "Unable to load users."
      );
      return false;
    } finally {
      setLoading(false);
    }
  }, [view, debouncedSearch, page]);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // Load users when tab, search, or page changes
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers();
    }, 0);

    return () => clearTimeout(timer);
  }, [fetchUsers]);

  // ======================================
  // BLOCK USER
  // ======================================
  // ======================================
  // ADMIN USER ACTIONS
  // ======================================
  const runUserAction = async (action, successMessage) => {
    if (actionLoading) return;

    setActionLoading(true);
    setError("");
    setMessage("");

    try {
      await action();

      const refreshed = await fetchUsers({
        preserveMessages: true
      });

      if (refreshed) {
        setMessage(successMessage);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to complete user action."
      );
    } finally {
      setActionLoading(false);
    }
  };

  // ======================================
  // BLOCK USER
  // ======================================
  const handleBlock = async (userId) => {
    if (!window.confirm("Are you sure you want to block this user?")) {
      return;
    }

    await runUserAction(
      () => api.put(`/admin/users/${userId}/block`),
      "User blocked successfully."
    );
  };

  // ======================================
  // UNBLOCK USER
  // ======================================
  const handleUnblock = async (userId) => {
    await runUserAction(
      () => api.put(`/admin/users/${userId}/unblock`),
      "User unblocked successfully."
    );
  };

  // ======================================
  // DELETE USER
  // ======================================
  const handleDelete = async (userId) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this user? You can restore the account later."
      )
    ) {
      return;
    }

    await runUserAction(
      () => api.delete(`/admin/users/${userId}`),
      "User deleted successfully."
    );
  };

  // ======================================
  // RESTORE USER
  // ======================================
  const handleRestore = async (userId) => {
    if (!window.confirm("Restore this user account?")) {
      return;
    }

    await runUserAction(
      () => api.put(`/admin/users/${userId}/restore`),
      "User restored successfully."
    );
  };

  // ======================================
  // STYLES
  // ======================================

const styles = {
    container: {
      padding: "30px",
      color: "#f4f4f5",
      maxWidth: "1200px",
      margin: "0 auto"
    },
    heading: {
      fontSize: "28px",
      marginBottom: "20px"
    },
    tabs: {
      display: "flex",
      gap: "10px",
      marginBottom: "20px",
      flexWrap: "wrap"
    },
    tab: {
      padding: "10px 18px",
      border: "1px solid #303038",
      borderRadius: "6px",
      cursor: "pointer",
      fontWeight: "600"
    },
    search: {
      width: "100%",
      maxWidth: "400px",
      padding: "12px",
      marginBottom: "20px",
      border: "1px solid #303038",
      borderRadius: "6px",
      fontSize: "15px",
      background: "#18181b",
      color: "#f4f4f5"
    },
    tableWrapper: {
      overflowX: "auto"
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: "750px"
    },
    th: {
      background: "#202027",
      padding: "13px",
      textAlign: "left",
      borderBottom: "1px solid #303038"
    },
    td: {
      padding: "13px",
      borderBottom: "1px solid #303038"
    },
    button: {
      padding: "7px 11px",
      margin: "3px",
      border: "none",
      borderRadius: "5px",
      cursor: "pointer",
      color: "#fff",
      fontWeight: "600"
    },
    active: {
      background: "#198754",
      color: "#fff"
    },
    deleted: {
      background: "#dc3545",
      color: "#fff"
    },
    blocked: {
      background: "#fd7e14",
      color: "#fff"
    },
    message: {
      padding: "10px",
      background: "#123322",
      color: "#86efac",
      borderRadius: "5px",
      marginBottom: "15px"
    },
    error: {
      padding: "10px",
      background: "#3a1820",
      color: "#fda4af",
      borderRadius: "5px",
      marginBottom: "15px"
    }
  };

  return (
    <div className="admin-users" style={styles.container}>
      <h1 style={styles.heading}>Admin User Management</h1>

      {/* ACTIVE / DELETED TABS */}
      <div style={styles.tabs}>
        <button
          style={{
            ...styles.tab,
            background: view === "active" ? "#ef233c" : "#202027",
            color: "#f4f4f5"
          }}
          onClick={() => {
            setView("active");
            setPage(1);
          }}
        >
          Active Users
        </button>

        <button
          style={{
            ...styles.tab,
            background: view === "deleted" ? "#ef233c" : "#202027",
            color: "#f4f4f5"
          }}
          onClick={() => {
            setView("deleted");
            setPage(1);
          }}
        >
          Deleted Users
        </button>
      </div>

      {/* SEARCH */}
      <input
        type="text"
        placeholder="Search by username or email..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        style={styles.search}
      />

      {/* SUCCESS MESSAGE */}
      {message && (
        <div style={styles.message}>
          {message}
        </div>
      )}

      {/* ERROR MESSAGE */}
      {error && (
        <div style={styles.error}>
          {error}
        </div>
      )}

      {/* USERS TABLE */}
      {loading ? (
        <p>Loading users...</p>
      ) : users.length === 0 ? (
        <p>No users found.</p>
      ) : (
        <div className="admin-table-scroll" style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>ID</th>
                <th style={styles.th}>Username</th>
                <th style={styles.th}>Email</th>
                <th style={styles.th}>Location</th>
                <th style={styles.th}>Language</th>
                <th style={styles.th}>Role</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td style={styles.td}>{user.id}</td>
                  <td style={styles.td}>{user.username}</td>
                  <td style={styles.td}>{user.email}</td>
                  <td style={styles.td}>
                    {user.location || "-"}
                  </td>
                  <td style={styles.td}>
                    {user.preferred_language || "-"}
                  </td>
                  <td style={styles.td}>{user.role}</td>

                  <td style={styles.td}>
                    <span
                      style={{
                        padding: "5px 9px",
                        borderRadius: "5px",
                        fontSize: "12px",
                        fontWeight: "bold",
                        ...(user.status === "deleted"
                          ? styles.deleted
                          : user.status === "blocked"
                          ? styles.blocked
                          : styles.active)
                      }}
                    >
                      {user.status}
                    </span>
                  </td>

                  <td style={styles.td}>
                    {view === "deleted" ? (
                      <button
                        style={{
                          ...styles.button,
                          background: "#198754"
                        }}
                        disabled={actionLoading}
                        onClick={() => handleRestore(user.id)}
                      >
                        Restore
                      </button>
                    ) : (
                      <>
                        {user.status === "blocked" ? (
                          <button
                            style={{
                              ...styles.button,
                              background: "#198754"
                            }}
                            disabled={actionLoading}
                            onClick={() => handleUnblock(user.id)}
                          >
                            Unblock
                          </button>
                        ) : (
                          <button
                            style={{
                              ...styles.button,
                              background: "#fd7e14"
                            }}
                            disabled={actionLoading}
                            onClick={() => handleBlock(user.id)}
                          >
                            Block
                          </button>
                        )}

                        <button
                          style={{
                            ...styles.button,
                            background: "#dc3545"
                          }}
                          disabled={actionLoading}
                          onClick={() => handleDelete(user.id)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* PAGINATION */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
          marginTop: "20px"
        }}
      >
        <p style={{ margin: 0 }}>
          Total users: <strong>{total}</strong>
          {" | "}
          Page <strong>{totalPages === 0 ? 0 : page}</strong> of{" "}
          <strong>{totalPages}</strong>
        </p>

        <div style={{ display: "flex", gap: "8px" }}>
          <button
            style={{
              ...styles.tab,
              opacity: page <= 1 || loading ? 0.5 : 1,
              cursor: page <= 1 || loading ? "not-allowed" : "pointer"
            }}
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>

          <button
            style={{
              ...styles.tab,
              opacity: page >= totalPages || loading ? 0.5 : 1,
              cursor: page >= totalPages || loading ? "not-allowed" : "pointer"
            }}
            disabled={page >= totalPages || loading}
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminUsers;
