import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function AdminComments() {
  const [reports, setReports] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionLoading, setActionLoading] = useState(null);
  const [success, setSuccess] = useState("");

  const navigate = useNavigate();

  const fetchReports = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/comments/reports");
      setReports(response.data.reports || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load reported comments."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const updateStatus = async (report, status) => {
    if (actionLoading !== null) return;

    if (
      status === "action_taken" &&
      !window.confirm(
        "This will hide the reported comment and all its replies. Continue?"
      )
    ) {
      return;
    }

    try {
      setActionLoading(report.report_id);
      setError("");
      setSuccess("");

      const response = await api.put(
        `/admin/comments/reports/${report.report_id}/status`,
        { status }
      );

      setSuccess(
        response.data.message || "Report status updated successfully."
      );

      await fetchReports();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update report status."
      );
    } finally {
      setActionLoading(null);
    }
  };

  const filteredReports = useMemo(() => {
    const value = search.trim().toLowerCase();

    return reports.filter((report) => {
      const matchesStatus =
        statusFilter === "all" || report.status === statusFilter;

      const searchableText = [
        report.report_id,
        report.comment_id,
        report.reporter_name,
        report.comment_owner,
        report.video_title,
        report.comment_text,
        report.reason,
        report.details
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return matchesStatus && searchableText.includes(value);
    });
  }, [reports, search, statusFilter]);

  const counts = useMemo(() => {
    return reports.reduce(
      (result, report) => {
        result.total += 1;

        if (report.status === "pending") result.pending += 1;
        if (report.status === "reviewed") result.reviewed += 1;
        if (report.status === "dismissed") result.dismissed += 1;
        if (report.status === "action_taken") result.actionTaken += 1;

        return result;
      },
      { total: 0, pending: 0, reviewed: 0, dismissed: 0, actionTaken: 0 }
    );
  }, [reports]);

  const formatDate = (date) => {
    if (!date) return "-";

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "-"
      : parsed.toLocaleString();
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>Reported Comments</h1>
          <p style={styles.subtitle}>
            Review user reports and manage comment moderation.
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
            onClick={fetchReports}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      <div style={styles.statsGrid}>
        <StatCard title="Total Reports" value={counts.total} />
        <StatCard title="Pending" value={counts.pending} />
        <StatCard title="Reviewed" value={counts.reviewed} />
        <StatCard title="Dismissed" value={counts.dismissed} />
        <StatCard title="Action Taken" value={counts.actionTaken} />
      </div>

      {error && <div style={styles.error}>{error}</div>}
      {success && <div style={styles.success}>{success}</div>}

      <div style={styles.section}>
        <h2 style={styles.sectionHeading}>Moderation Reports</h2>

        <div style={styles.filters}>
          <input
            style={styles.search}
            type="text"
            placeholder="Search comments, users, video or reason..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            style={styles.select}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All Reports</option>
            <option value="pending">Pending</option>
            <option value="reviewed">Reviewed</option>
            <option value="dismissed">Dismissed</option>
            <option value="action_taken">Action Taken</option>
          </select>
        </div>

        {loading ? (
          <p style={styles.info}>Loading reports...</p>
        ) : filteredReports.length === 0 ? (
          <p style={styles.info}>No matching reports found.</p>
        ) : (
          <div style={styles.reportList}>
            {filteredReports.map((report) => (
              <article key={report.report_id} style={styles.reportCard}>
                <div style={styles.reportHeader}>
                  <div>
                    <strong>Report #{report.report_id}</strong>
                    <p style={styles.meta}>
                      Reported on {formatDate(report.created_at)}
                    </p>
                  </div>

                  <span
                    style={{
                      ...styles.status,
                      ...getStatusStyle(report.status)
                    }}
                  >
                    {(report.status || "unknown").replace("_", " ")}
                  </span>
                </div>

                <div style={styles.commentBox}>
                  <p style={styles.commentLabel}>Reported Comment</p>
                  <p style={styles.commentText}>
                    {report.comment_text || "[Comment unavailable]"}
                  </p>
                </div>

                <div style={styles.detailsGrid}>
                  <Detail label="Comment Author" value={report.comment_owner} />
                  <Detail label="Author ID" value={report.comment_owner_id} />
                  <Detail label="Reporter" value={report.reporter_name} />
                  <Detail label="Reporter ID" value={report.reporter_id} />
                  <Detail label="Video" value={report.video_title} />
                  <Detail label="Video ID" value={report.video_id} />
                  <Detail label="Comment ID" value={report.comment_id} />
                  <Detail label="Reason" value={report.reason} />
                </div>

                {report.details && (
                  <div style={styles.additionalDetails}>
                    <strong>Additional Details:</strong>
                    <p>{report.details}</p>
                  </div>
                )}

                {report.status === "pending" && (
                  <div style={styles.actions}>
                    <button
                      style={styles.reviewButton}
                      disabled={actionLoading !== null}
                      onClick={() => updateStatus(report, "reviewed")}
                    >
                      {actionLoading === report.report_id
                        ? "Processing..."
                        : "Mark Reviewed"}
                    </button>

                    <button
                      style={styles.dismissButton}
                      disabled={actionLoading !== null}
                      onClick={() => updateStatus(report, "dismissed")}
                    >
                      Dismiss Report
                    </button>

                    <button
                      style={styles.actionButton}
                      disabled={actionLoading !== null}
                      onClick={() => updateStatus(report, "action_taken")}
                    >
                      Take Action
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}

        {!loading && (
          <p style={styles.footer}>
            Showing {filteredReports.length} of {reports.length} reports.
          </p>
        )}
      </div>
    </div>
  );
}

function StatCard({ title, value }) {
  return (
    <div style={styles.statCard}>
      <p style={styles.statTitle}>{title}</p>
      <h2 style={styles.statValue}>{Number(value).toLocaleString()}</h2>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <span style={styles.detailLabel}>{label}</span>
      <p style={styles.detailValue}>{value ?? "-"}</p>
    </div>
  );
}

function getStatusStyle(status) {
  const statusStyles = {
    pending: { background: "#fef3c7", color: "#92400e" },
    reviewed: { background: "#dbeafe", color: "#1e40af" },
    dismissed: { background: "#f3f4f6", color: "#374151" },
    action_taken: { background: "#dcfce7", color: "#166534" }
  };

  return statusStyles[status] || statusStyles.pending;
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
  heading: { fontSize: "30px", margin: 0 },
  subtitle: { color: "#6b7280", marginTop: "7px" },
  headerActions: { display: "flex", gap: "10px", flexWrap: "wrap" },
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
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "15px",
    marginBottom: "25px"
  },
  statCard: {
    background: "#fff",
    padding: "20px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
  },
  statTitle: { color: "#6b7280", margin: 0 },
  statValue: { fontSize: "27px", margin: "12px 0 0" },
  section: {
    background: "#fff",
    padding: "22px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
  },
  sectionHeading: { fontSize: "21px", margin: "0 0 18px" },
  filters: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "20px"
  },
  search: {
    flex: "1",
    minWidth: "230px",
    padding: "11px",
    border: "1px solid #d1d5db",
    borderRadius: "6px"
  },
  select: {
    minWidth: "170px",
    padding: "11px",
    border: "1px solid #d1d5db",
    borderRadius: "6px",
    background: "#fff"
  },
  reportList: { display: "grid", gap: "18px" },
  reportCard: {
    border: "1px solid #e5e7eb",
    borderRadius: "9px",
    padding: "18px"
  },
  reportHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "12px",
    flexWrap: "wrap"
  },
  meta: { color: "#6b7280", fontSize: "13px", margin: "6px 0" },
  status: {
    padding: "6px 10px",
    borderRadius: "5px",
    fontSize: "12px",
    fontWeight: "bold",
    textTransform: "capitalize"
  },
  commentBox: {
    background: "#f9fafb",
    borderLeft: "4px solid #64748b",
    padding: "12px",
    margin: "15px 0"
  },
  commentLabel: {
    fontSize: "12px",
    color: "#6b7280",
    fontWeight: "bold",
    margin: "0 0 8px"
  },
  commentText: { margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" },
  detailsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "15px"
  },
  detailLabel: { color: "#6b7280", fontSize: "12px" },
  detailValue: { margin: "5px 0 0", overflowWrap: "anywhere" },
  additionalDetails: {
    background: "#fffbeb",
    padding: "12px",
    borderRadius: "6px",
    marginTop: "15px"
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginTop: "18px"
  },
  reviewButton: {
    background: "#2563eb",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    padding: "9px 13px",
    cursor: "pointer"
  },
  dismissButton: {
    background: "#6b7280",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    padding: "9px 13px",
    cursor: "pointer"
  },
  actionButton: {
    background: "#dc2626",
    color: "#fff",
    border: "none",
    borderRadius: "6px",
    padding: "9px 13px",
    cursor: "pointer"
  },
  info: {
    padding: "15px",
    background: "#f9fafb",
    borderRadius: "7px",
    color: "#6b7280"
  },
  error: {
    padding: "14px",
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: "7px",
    marginBottom: "15px"
  },
  success: {
    padding: "14px",
    background: "#dcfce7",
    color: "#166534",
    borderRadius: "7px",
    marginBottom: "15px"
  },
  footer: { color: "#6b7280", fontSize: "13px", marginTop: "18px" }
};

export default AdminComments;
