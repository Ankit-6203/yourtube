
import { useEffect, useState } from "react";
import api from "../services/api";

function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [view, setView] = useState("active");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // ======================================
  // LOAD USERS
  // ======================================
  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");
      setMessage("");

      const endpoint =
        view === "deleted"
          ? "/admin/users/deleted"
          : "/admin/users";

      const response = await api.get(endpoint, {
        params: { search }
      });

      setUsers(response.data.users || []);
    } catch (err) {
      console.error("Fetch users error:", err);
      setError(
        err.response?.data?.message || "Unable to load users."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, [view, search]);

  // ======================================
  // BLOCK USER
  // ======================================
  const handleBlock = async (userId) => {
    if (!window.confirm("Are you sure you want to block this user?")) {
      return;
    }

    try {
      await api.put(`/admin/users/${userId}/block`);
      setMessage("User blocked successfully.");
      fetchUsers();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to block user."
      );
    }
  };

  // ======================================
  // UNBLOCK USER
  // ======================================
  const handleUnblock = async (userId) => {
    try {
      await api.put(`/admin/users/${userId}/unblock`);
      setMessage("User unblocked successfully.");
      fetchUsers();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to unblock user."
      );
    }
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

    try {
      await api.delete(`/admin/users/${userId}`);
      setMessage("User deleted successfully.");
      fetchUsers();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to delete user."
      );
    }
  };

  // ======================================
  // RESTORE USER
  // ======================================
  const handleRestore = async (userId) => {
    if (!window.confirm("Restore this user account?")) {
      return;
    }

    try {
      await api.put(`/admin/users/${userId}/restore`);
      setMessage("User restored successfully.");
      fetchUsers();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to restore user."
      );
    }
  };

  // ======================================
  // STYLES
  // ======================================
  const styles = {
    container: {
      padding: "30px",
      color: "#222",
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
      border: "1px solid #ccc",
      borderRadius: "6px",
      cursor: "pointer",
      fontWeight: "600"
    },
    search: {
      width: "100%",
      maxWidth: "400px",
      padding: "12px",
      marginBottom: "20px",
      border: "1px solid #ccc",
      borderRadius: "6px",
      fontSize: "15px"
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
      background: "#f1f3f5",
      padding: "13px",
      textAlign: "left",
      borderBottom: "1px solid #ddd"
    },
    td: {
      padding: "13px",
      borderBottom: "1px solid #ddd"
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
      background: "#e8f5e9",
      color: "#1b5e20",
      borderRadius: "5px",
      marginBottom: "15px"
    },
    error: {
      padding: "10px",
      background: "#ffebee",
      color: "#b71c1c",
      borderRadius: "5px",
      marginBottom: "15px"
    }
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.heading}>Admin User Management</h1>

      {/* ACTIVE / DELETED TABS */}
      <div style={styles.tabs}>
        <button
          style={{
            ...styles.tab,
            background: view === "active" ? "#222" : "#fff",
            color: view === "active" ? "#fff" : "#222"
          }}
          onClick={() => setView("active")}
        >
          Active Users
        </button>

        <button
          style={{
            ...styles.tab,
            background: view === "deleted" ? "#222" : "#fff",
            color: view === "deleted" ? "#fff" : "#222"
          }}
          onClick={() => setView("deleted")}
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
        <div style={styles.tableWrapper}>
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
    </div>
  );
}

export default AdminUsers;
