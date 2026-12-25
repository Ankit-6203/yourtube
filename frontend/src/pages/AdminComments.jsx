import { useCallback, useEffect, useState } from "react";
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
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({
    total: 0, pending: 0, reviewed: 0, dismissed: 0, actionTaken: 0
  });

  const navigate = useNavigate();

  const fetchReports = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/comments/reports", {
        params: { search: search.trim(), status: statusFilter, page, limit: 10 }
      });

      setReports(response.data.reports || []);
      setCounts(response.data.counts || {
        total: 0, pending: 0, reviewed: 0, dismissed: 0, actionTaken: 0
      });
      setTotal(Number(response.data.total) || 0);
      setTotalPages(Number(response.data.totalPages) || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load reported comments."
      );
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page]);

  useEffect(() => {
    const timer = setTimeout(fetchReports, 350);
    return () => clearTimeout(timer);
  }, [fetchReports]);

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

  const formatDate = (date) => {
    if (!date) return "-";

    const parsed = new Date(date);

    return Number.isNaN(parsed.getTime())
      ? "-"
      : parsed.toLocaleString();
  };

  return (
    <div className="admin-comments" style={styles.container}>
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
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          />

          <select
            style={styles.select}
            value={statusFilter}
            onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}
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
        ) : reports.length === 0 ? (
          <p style={styles.info}>No matching reports found.</p>
        ) : (
          <div style={styles.reportList}>
            {reports.map((report) => (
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
            Showing {reports.length} of {total} matching reports.
          </p>
        )}

        {!loading && totalPages > 1 && (
          <div style={styles.pagination}>
            <button
              style={styles.secondaryButton}
              disabled={page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>
            <span style={styles.pageText}>
              Page {page} of {totalPages}
            </span>
            <button
              style={styles.secondaryButton}
              disabled={page >= totalPages}
              onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            >
              Next
            </button>
          </div>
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
    pending: { background: "#3a2b12", color: "#fcd34d" },
    reviewed: { background: "#172b45", color: "#93c5fd" },
    dismissed: { background: "#27272a", color: "#d4d4d8" },
    action_taken: { background: "#123322", color: "#86efac" }
  };

  return statusStyles[status] || statusStyles.pending;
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
  heading: { fontSize: "30px", margin: 0 },
  subtitle: { color: "#a1a1aa", marginTop: "7px" },
  headerActions: { display: "flex", gap: "10px", flexWrap: "wrap" },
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
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "15px",
    marginBottom: "25px"
  },
  statCard: {
    background: "#18181b",
    padding: "20px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.05)"
  },
  statTitle: { color: "#a1a1aa", margin: 0 },
  statValue: { fontSize: "27px", margin: "12px 0 0" },
  section: {
    background: "#18181b",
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
    border: "1px solid #303038",
    borderRadius: "6px"
  },
  select: {
    minWidth: "170px",
    padding: "11px",
    border: "1px solid #303038",
    borderRadius: "6px",
    background: "#18181b"
  },
  reportList: { display: "grid", gap: "18px" },
  reportCard: {
    border: "1px solid #303038",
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
  meta: { color: "#a1a1aa", fontSize: "13px", margin: "6px 0" },
  status: {
    padding: "6px 10px",
    borderRadius: "5px",
    fontSize: "12px",
    fontWeight: "bold",
    textTransform: "capitalize"
  },
  commentBox: {
    background: "#202027",
    borderLeft: "4px solid #64748b",
    padding: "12px",
    margin: "15px 0"
  },
  commentLabel: {
    fontSize: "12px",
    color: "#a1a1aa",
    fontWeight: "bold",
    margin: "0 0 8px"
  },
  commentText: { margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" },
  detailsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: "15px"
  },
  detailLabel: { color: "#a1a1aa", fontSize: "12px" },
  detailValue: { margin: "5px 0 0", overflowWrap: "anywhere" },
  additionalDetails: {
    background: "#302515",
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
    background: "#ef233c",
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
    background: "#202027",
    borderRadius: "7px",
    color: "#a1a1aa"
  },
  error: {
    padding: "14px",
    background: "#3a1820",
    color: "#fda4af",
    borderRadius: "7px",
    marginBottom: "15px"
  },
  success: {
    padding: "14px",
    background: "#123322",
    color: "#86efac",
    borderRadius: "7px",
    marginBottom: "15px"
  },
  footer: { color: "#a1a1aa", fontSize: "13px", marginTop: "18px" },
  pagination: {
    display: "flex", justifyContent: "center", alignItems: "center",
    gap: "14px", marginTop: "20px", flexWrap: "wrap"
  },
  pageText: { color: "#a1a1aa", fontSize: "14px" }
};

export default AdminComments;
