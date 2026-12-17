
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const loadStats = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/stats");

      setStats(response.data.stats);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load dashboard statistics."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const cards = [
    {
      title: "Total Users",
      value: stats?.totalUsers ?? 0,
      color: "#2563eb",
      icon: "👥"
    },
    {
      title: "Total Videos",
      value: stats?.totalVideos ?? 0,
      color: "#7c3aed",
      icon: "🎬"
    },
    {
      title: "Total Comments",
      value: stats?.totalComments ?? 0,
      color: "#0891b2",
      icon: "💬"
    },
    {
      title: "Total Reports",
      value: stats?.totalReports ?? 0,
      color: "#ea580c",
      icon: "🚩"
    },
    {
      title: "Pending Reports",
      value: stats?.pendingReports ?? 0,
      color: "#d97706",
      icon: "⏳"
    },
    {
      title: "Reviewed Reports",
      value: stats?.reviewedReports ?? 0,
      color: "#16a34a",
      icon: "✅"
    },
    {
      title: "Dismissed Reports",
      value: stats?.dismissedReports ?? 0,
      color: "#64748b",
      icon: "❌"
    },
    {
      title: "Action Taken",
      value: stats?.actionTakenReports ?? 0,
      color: "#dc2626",
      icon: "🛡️"
    }
  ];

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>YourTube Admin Dashboard</h1>
          <p style={styles.subtitle}>
            Monitor and manage your platform.
          </p>
        </div>

        <button onClick={loadStats} style={styles.refreshButton}>
          Refresh Statistics
        </button>
      </div>

      {loading ? (
        <p style={styles.message}>Loading dashboard statistics...</p>
      ) : error ? (
        <div style={styles.error}>
          <p>{error}</p>
          <button onClick={loadStats} style={styles.refreshButton}>
            Try Again
          </button>
        </div>
      ) : (
        <>
          <div style={styles.grid}>
            {cards.map((card) => (
              <div
                key={card.title}
                style={{
                  ...styles.card,
                  borderTop: `4px solid ${card.color}`
                }}
              >
                <div style={styles.cardTop}>
                  <span style={styles.icon}>{card.icon}</span>
                  <span style={styles.cardValue}>
                    {Number(card.value).toLocaleString()}
                  </span>
                </div>

                <h3 style={styles.cardTitle}>{card.title}</h3>
              </div>
            ))}
          </div>

          <div style={styles.section}>
            <h2>Admin Management</h2>
            <p>
              Review reported comments and manage moderation actions.
            </p>

            <button
              onClick={() => navigate("/admin/comments")}
              style={styles.manageButton}
            >
              Manage Reported Comments
            </button>
          </div>
        </>
      )}
    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    background: "#f3f4f6",
    padding: "35px",
    color: "#1f2937"
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "15px",
    marginBottom: "30px"
  },
  heading: {
    fontSize: "30px",
    fontWeight: "bold",
    margin: 0
  },
  subtitle: {
    color: "#6b7280",
    marginTop: "8px"
  },
  refreshButton: {
    background: "#2563eb",
    color: "white",
    border: "none",
    padding: "11px 18px",
    borderRadius: "7px",
    cursor: "pointer"
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
    gap: "20px"
  },
  card: {
    background: "white",
    padding: "22px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)"
  },
  cardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center"
  },
  icon: {
    fontSize: "30px"
  },
  cardValue: {
    fontSize: "28px",
    fontWeight: "bold"
  },
  cardTitle: {
    color: "#6b7280",
    fontSize: "15px",
    marginTop: "18px"
  },
  section: {
    background: "white",
    padding: "25px",
    borderRadius: "12px",
    marginTop: "30px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)"
  },
  manageButton: {
    background: "#111827",
    color: "white",
    border: "none",
    padding: "12px 20px",
    borderRadius: "7px",
    cursor: "pointer",
    marginTop: "10px"
  },
  message: {
    padding: "20px",
    background: "white",
    borderRadius: "8px"
  },
  error: {
    padding: "20px",
    background: "white",
    color: "#dc2626",
    borderRadius: "8px"
  }
};

export default AdminDashboard;
