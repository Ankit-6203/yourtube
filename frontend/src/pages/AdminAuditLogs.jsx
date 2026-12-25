import { Fragment, useEffect, useState } from "react";
import api from "../services/api";

function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [action, setAction] = useState("");
  const [targetType, setTargetType] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const [expandedLog, setExpandedLog] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const controller = new AbortController();

    const fetchLogs = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/admin/audit-logs", {
          params: {
            search: debouncedSearch,
            action,
            targetType,
            startDate,
            endDate,
            page,
            limit: 10
          },
          signal: controller.signal
        });

        if (controller.signal.aborted) return;

        setLogs(response.data.logs || []);
        setTotal(Number(response.data.total) || 0);
        setTotalPages(Number(response.data.totalPages) || 0);
      } catch (err) {
        if (controller.signal.aborted) return;

        console.error("Fetch audit logs error:", err);
        setError(
          err.response?.data?.message ||
          "Unable to load admin audit logs."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchLogs();

    return () => controller.abort();
  }, [debouncedSearch, action, targetType, startDate, endDate, page]);

  const exportAuditLogs = async () => {
    try {
      setExporting(true);
      setError("");

      const response = await api.get("/admin/audit-logs/export", {
        params: {
          search: debouncedSearch,
          action,
          targetType,
          startDate,
          endDate
        },
        responseType: "blob"
      });

      const blob = new Blob([response.data], {
        type: "text/csv;charset=utf-8;"
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `yourtube-admin-audit-logs-${new Date()
        .toISOString()
        .slice(0, 10)}.csv`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export audit logs error:", err);

      let message = "Unable to export audit logs. Please try again.";
      const responseData = err.response?.data;

      if (responseData instanceof Blob) {
        try {
          const errorText = await responseData.text();
          const errorData = JSON.parse(errorText);

          if (typeof errorData.message === "string") {
            message = errorData.message;
          }
        } catch {
          // Keep the fallback message if the response is not valid JSON.
        }
      } else if (typeof responseData?.message === "string") {
        message = responseData.message;
      }

      setError(message);
    } finally {
      setExporting(false);
    }
  };

  const handleFilterChange = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
    setExpandedLog(null);
  };

  const formatDate = (date) => {
    if (!date) return "—";

    return new Date(date).toLocaleString();
  };

  const formatDetails = (details) => {
    if (!details) return "No additional details";

    try {
      const parsed =
        typeof details === "string" ? JSON.parse(details) : details;

      return JSON.stringify(parsed, null, 2);
    } catch {
      return String(details);
    }
  };

  const styles = {
    container: {
      maxWidth: "1400px",
      margin: "0 auto",
      padding: "30px 20px",
      color: "var(--text-primary, #f4f4f5)"
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "12px",
      marginBottom: "24px"
    },
    title: {
      fontSize: "28px",
      fontWeight: "700",
      margin: 0
    },
    summary: {
      background: "var(--card-bg, #18181b)",
      padding: "16px 20px",
      borderRadius: "10px",
      marginBottom: "20px"
    },
    filters: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
      gap: "12px",
      marginBottom: "20px"
    },
    input: {
      width: "100%",
      padding: "11px 12px",
      border: "1px solid var(--border-color, #303038)",
      borderRadius: "8px",
      background: "var(--input-bg, #18181b)",
      color: "var(--text-primary, #f4f4f5)",
      boxSizing: "border-box"
    },
    tableWrapper: {
      width: "100%",
      overflowX: "auto",
      border: "1px solid var(--border-color, #303038)",
      borderRadius: "10px"
    },
    table: {
      width: "100%",
      minWidth: "1050px",
      borderCollapse: "collapse"
    },
    th: {
      padding: "13px",
      textAlign: "left",
      background: "var(--card-bg, #18181b)",
      borderBottom: "1px solid var(--border-color, #303038)",
      fontSize: "13px"
    },
    td: {
      padding: "13px",
      borderBottom: "1px solid var(--border-color, #303038)",
      fontSize: "13px",
      verticalAlign: "top"
    },
    button: {
      padding: "8px 12px",
      border: "1px solid var(--border-color, #303038)",
      borderRadius: "7px",
      cursor: "pointer",
      background: "var(--card-bg, #18181b)",
      color: "var(--text-primary, #f4f4f5)"
    },
    details: {
      whiteSpace: "pre-wrap",
      overflowWrap: "anywhere",
      background: "var(--card-bg, #18181b)",
      padding: "12px",
      borderRadius: "8px",
      fontSize: "12px",
      maxWidth: "500px"
    },
    message: {
      padding: "14px",
      borderRadius: "8px",
      marginBottom: "16px"
    }
  };

  return (
    <div className="admin-audit-logs" style={styles.container}>
      <div style={styles.header}>
        <h1 style={styles.title}>Admin Audit Logs</h1>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button
            style={{
              ...styles.button,
              background: "var(--button-primary, #ef233c)",
              color: "#ffffff",
              opacity: exporting ? 0.6 : 1
            }}
            onClick={exportAuditLogs}
            disabled={exporting}
          >
            {exporting ? "Exporting..." : "Download CSV"}
          </button>

          <button
            style={styles.button}
            onClick={() => {
              setSearch("");
              setAction("");
              setTargetType("");
              setStartDate("");
              setEndDate("");
              setPage(1);
              setExpandedLog(null);
            }}
          >
            Clear Filters
          </button>
        </div>
      </div>

      <div style={styles.summary}>
        <strong>Total Audit Records:</strong> {total}
      </div>

      <div style={styles.filters}>
        <input
          style={styles.input}
          type="text"
          placeholder="Search admin, action, target ID, IP..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <select
          style={styles.input}
          value={action}
          onChange={handleFilterChange(setAction)}
        >
          <option value="">All Actions</option>
          <option value="USER_BLOCKED">User Blocked</option>
          <option value="USER_UNBLOCKED">User Unblocked</option>
          <option value="USER_DELETED">User Deleted</option>
          <option value="USER_RESTORED">User Restored</option>
          <option value="REPORT_REVIEWED">Report Reviewed</option>
          <option value="REPORT_DISMISSED">Report Dismissed</option>
          <option value="COMMENT_ACTION_TAKEN">Comment Action Taken</option>
        </select>

        <select
          style={styles.input}
          value={targetType}
          onChange={handleFilterChange(setTargetType)}
        >
          <option value="">All Target Types</option>
          <option value="user">User</option>
          <option value="report">Report</option>
          <option value="comment">Comment</option>
        </select>

        <input
          style={styles.input}
          type="date"
          aria-label="Start date"
          title="Start Date"
          value={startDate}
          max={endDate || undefined}
          onChange={handleFilterChange(setStartDate)}
        />

        <input
          style={styles.input}
          type="date"
          aria-label="End date"
          title="End Date"
          value={endDate}
          min={startDate || undefined}
          onChange={handleFilterChange(setEndDate)}
        />
      </div>

      {error && (
        <div
          style={{
            ...styles.message,
            background: "#3a1820",
            color: "#fda4af"
          }}
        >
          {error}
        </div>
      )}

      {loading ? (
        <p>Loading audit logs...</p>
      ) : (
        <div className="admin-table-scroll" style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>ID</th>
                <th style={styles.th}>Admin</th>
                <th style={styles.th}>Action</th>
                <th style={styles.th}>Target</th>
                <th style={styles.th}>Target ID</th>
                <th style={styles.th}>IP Address</th>
                <th style={styles.th}>Date & Time</th>
                <th style={styles.th}>Details</th>
              </tr>
            </thead>

            <tbody>
              {logs.length === 0 ? (
                <tr>
                  <td style={styles.td} colSpan="8">
                    No audit records found.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <Fragment key={log.id}>
                    <tr>
                      <td style={styles.td}>{log.id}</td>
                      <td style={styles.td}>
                        {log.admin_name}
                        <br />
                        <small>ID: {log.admin_id ?? "N/A"}</small>
                      </td>
                      <td style={styles.td}>
                        <strong>{log.action}</strong>
                      </td>
                      <td style={styles.td}>{log.target_type}</td>
                      <td style={styles.td}>{log.target_id ?? "N/A"}</td>
                      <td style={styles.td}>{log.ip_address || "N/A"}</td>
                      <td style={styles.td}>{formatDate(log.created_at)}</td>
                      <td style={styles.td}>
                        <button
                          style={styles.button}
                          onClick={() =>
                            setExpandedLog(
                              expandedLog === log.id ? null : log.id
                            )
                          }
                        >
                          {expandedLog === log.id ? "Hide" : "View"}
                        </button>
                      </td>
                    </tr>

                    {expandedLog === log.id && (
                      <tr key={`${log.id}-details`}>
                        <td style={styles.td} colSpan="8">
                          <strong>Action Details</strong>
                          <pre style={styles.details}>
                            {formatDetails(log.details)}
                          </pre>
                          <strong>User Agent:</strong>{" "}
                          {log.user_agent || "N/A"}
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "12px",
          marginTop: "20px"
        }}
      >
        <p>
          Total: <strong>{total}</strong> | Page{" "}
          <strong>{totalPages === 0 ? 0 : page}</strong> of{" "}
          <strong>{totalPages}</strong>
        </p>

        <div style={{ display: "flex", gap: "8px" }}>
          <button
            style={styles.button}
            disabled={page <= 1 || loading}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Previous
          </button>

          <button
            style={styles.button}
            disabled={page >= totalPages || loading}
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

export default AdminAuditLogs;
