
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [videoAnalytics, setVideoAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const loadStats = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/admin/stats");

      setStats(response.data.stats);

      // Video analytics are independent of the main dashboard statistics.
      try {
        const videoResponse = await api.get("/admin/video-analytics");
        setVideoAnalytics(videoResponse.data.analytics || null);
      } catch (analyticsError) {
        console.error("Unable to load video analytics:", analyticsError);
        setVideoAnalytics(null);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load dashboard statistics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStats();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadStats]);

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
    },
    {
      title: "Total Downloads",
      value: stats?.totalDownloads ?? 0,
      color: "#0d9488",
      icon: "📥"
    },
    {
      title: "Completed Downloads",
      value: stats?.completedDownloads ?? 0,
      color: "#16a34a",
      icon: "✅"
    },
    {
      title: "Failed Downloads",
      value: stats?.failedDownloads ?? 0,
      color: "#dc2626",
      icon: "⚠️"
    },
    {
      title: "Total Subscriptions",
      value: stats?.totalSubscriptions ?? 0,
      color: "#2563eb",
      icon: "📊"
    },
    {
      title: "Active Subscriptions",
      value: stats?.activeSubscriptions ?? 0,
      color: "#16a34a",
      icon: "⭐"
    },
    {
      title: "Pending Subscriptions",
      value: stats?.pendingSubscriptions ?? 0,
      color: "#d97706",
      icon: "⏳"
    },
    {
      title: "Expired Subscriptions",
      value: stats?.expiredSubscriptions ?? 0,
      color: "#dc2626",
      icon: "⌛"
    },
    {
      title: "Cancelled Subscriptions",
      value: stats?.cancelledSubscriptions ?? 0,
      color: "#64748b",
      icon: "❌"
    }
  ];

  const subscriptionPlans = stats?.subscriptionPlans || [];
  const monthlyTrend = stats?.monthlySubscriptionTrend || [];

  const videoStatus = videoAnalytics?.videoStatus || {};
  const watchHistory = videoAnalytics?.watchHistory || {};
  const categoryDistribution = videoAnalytics?.categoryDistribution || [];
  const mostWatchedVideos = videoAnalytics?.mostWatchedVideos || [];
  const monthlyUploads = videoAnalytics?.monthlyUploads || [];
  const accessLevelDistribution = videoAnalytics?.accessLevelDistribution || [];

  const maxCategoryVideos = Math.max(
    1,
    ...categoryDistribution.map((item) => Number(item.totalVideos) || 0)
  );

  const maxMonthlyUploads = Math.max(
    1,
    ...monthlyUploads.map((item) => Number(item.totalUploads) || 0)
  );

  const maxAccessVideos = Math.max(
    1,
    ...accessLevelDistribution.map((item) => Number(item.totalVideos) || 0)
  );

  const videoStatusCards = [
    { title: "Total Videos", value: videoStatus.total, color: "#2563eb", icon: "🎬" },
    { title: "Published", value: videoStatus.published, color: "#16a34a", icon: "✅" },
    { title: "Draft", value: videoStatus.draft, color: "#d97706", icon: "📝" },
    { title: "Archived", value: videoStatus.archived, color: "#64748b", icon: "📦" }
  ];

  const watchHistoryCards = [
    { title: "Watch Records", value: watchHistory.totalRecords, color: "#2563eb" },
    { title: "Unique Viewers", value: watchHistory.uniqueViewers, color: "#7c3aed" },
    { title: "Completed", value: watchHistory.completed, color: "#16a34a" },
    { title: "Incomplete", value: watchHistory.incomplete, color: "#d97706" }
  ];

  const maxPlanSubscriptions = Math.max(
    1,
    ...subscriptionPlans.map((plan) => Number(plan.totalSubscriptions) || 0)
  );

  const maxMonthlySubscriptions = Math.max(
    1,
    ...monthlyTrend.map((item) => Number(item.total) || 0)
  );

  const formatMonth = (month) => {
    const [year, monthNumber] = month.split("-").map(Number);
    return new Date(year, monthNumber - 1, 1).toLocaleDateString("en-IN", {
      month: "short",
      year: "numeric"
    });
  };

  return (
    <div className="admin-dashboard" style={styles.container}>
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

          <div style={styles.analyticsGrid}>
            <div style={styles.analyticsCard}>
              <h2>Plan-wise Subscriptions</h2>
              <p style={styles.analyticsSubtitle}>
                Total and active subscriptions for each plan.
              </p>

              {subscriptionPlans.length === 0 ? (
                <p style={styles.emptyAnalytics}>No plan data available.</p>
              ) : (
                subscriptionPlans.map((plan) => (
                  <div key={plan.planId} style={styles.barGroup}>
                    <div style={styles.barLabel}>
                      <strong>{plan.planName}</strong>
                      <span>{Number(plan.totalSubscriptions || 0).toLocaleString()} total</span>
                    </div>

                    <div style={styles.barTrack}>
                      <div style={{
                        ...styles.barFill,
                        width: `${(Number(plan.totalSubscriptions || 0) / maxPlanSubscriptions) * 100}%`,
                        background: "#2563eb"
                      }} />
                    </div>

                    <div style={styles.barLabel}>
                      <span style={styles.activeLabel}>Active</span>
                      <span>{Number(plan.activeSubscriptions || 0).toLocaleString()}</span>
                    </div>

                    <div style={styles.barTrack}>
                      <div style={{
                        ...styles.barFill,
                        width: `${(Number(plan.activeSubscriptions || 0) / maxPlanSubscriptions) * 100}%`,
                        background: "#16a34a"
                      }} />
                    </div>
                  </div>
                ))
              )}
            </div>

            <div style={styles.analyticsCard}>
              <h2>Monthly Subscription Trends</h2>
              <p style={styles.analyticsSubtitle}>
                New subscription records created per month.
              </p>

              {monthlyTrend.length === 0 ? (
                <p style={styles.emptyAnalytics}>No monthly data available.</p>
              ) : (
                monthlyTrend.map((item) => (
                  <div key={item.month} style={styles.barGroup}>
                    <div style={styles.barLabel}>
                      <strong>{formatMonth(item.month)}</strong>
                      <span>{Number(item.total || 0).toLocaleString()}</span>
                    </div>

                    <div style={styles.barTrack}>
                      <div style={{
                        ...styles.barFill,
                        width: `${(Number(item.total || 0) / maxMonthlySubscriptions) * 100}%`,
                        background: "#7c3aed"
                      }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* VIDEO ANALYTICS */}
          <div style={styles.videoAnalyticsSection}>
            <h2 style={styles.videoSectionHeading}>Video Analytics</h2>
            <p style={styles.analyticsSubtitle}>
              Monitor video publishing, viewing activity and content distribution.
            </p>

            {!videoAnalytics ? (
              <p style={styles.emptyAnalytics}>
                Video analytics are currently unavailable. Refresh the dashboard to try again.
              </p>
            ) : (
              <>
                <h3 style={styles.videoSubheading}>Video Status</h3>

                <div style={styles.videoSummaryGrid}>
                  {videoStatusCards.map((item) => (
                    <div
                      key={item.title}
                      style={{
                        ...styles.videoSummaryCard,
                        borderLeft: `4px solid ${item.color}`
                      }}
                    >
                      <span style={styles.videoSummaryIcon}>{item.icon}</span>
                      <strong style={styles.videoSummaryValue}>
                        {Number(item.value || 0).toLocaleString()}
                      </strong>
                      <span style={styles.videoSummaryTitle}>{item.title}</span>
                    </div>
                  ))}
                </div>

                <h3 style={styles.videoSubheading}>Watch History Overview</h3>

                <div style={styles.videoSummaryGrid}>
                  {watchHistoryCards.map((item) => (
                    <div
                      key={item.title}
                      style={{
                        ...styles.videoSummaryCard,
                        borderLeft: `4px solid ${item.color}`
                      }}
                    >
                      <strong style={styles.videoSummaryValue}>
                        {Number(item.value || 0).toLocaleString()}
                      </strong>
                      <span style={styles.videoSummaryTitle}>{item.title}</span>
                    </div>
                  ))}
                </div>

                <div style={styles.analyticsGrid}>
                  <div style={styles.analyticsCard}>
                    <h2>Category-wise Videos</h2>
                    <p style={styles.analyticsSubtitle}>
                      Total videos available in each category.
                    </p>

                    {categoryDistribution.length === 0 ? (
                      <p style={styles.emptyAnalytics}>No category data available.</p>
                    ) : (
                      categoryDistribution.map((item) => (
                        <div key={item.categoryName} style={styles.barGroup}>
                          <div style={styles.barLabel}>
                            <strong>{item.categoryName}</strong>
                            <span>{Number(item.totalVideos || 0).toLocaleString()}</span>
                          </div>
                          <div style={styles.barTrack}>
                            <div
                              style={{
                                ...styles.barFill,
                                width: `${(Number(item.totalVideos || 0) / maxCategoryVideos) * 100}%`,
                                background: "#7c3aed"
                              }}
                            />
                          </div>
                          <div style={styles.barLabel}>
                            <span style={styles.activeLabel}>Published</span>
                            <span>{Number(item.publishedVideos || 0).toLocaleString()}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div style={styles.analyticsCard}>
                    <h2>Monthly Video Uploads</h2>
                    <p style={styles.analyticsSubtitle}>
                      Videos uploaded during the last six months.
                    </p>

                    {monthlyUploads.length === 0 ? (
                      <p style={styles.emptyAnalytics}>No monthly upload data available.</p>
                    ) : (
                      monthlyUploads.map((item) => (
                        <div key={item.month} style={styles.barGroup}>
                          <div style={styles.barLabel}>
                            <strong>{formatMonth(item.month)}</strong>
                            <span>{Number(item.totalUploads || 0).toLocaleString()}</span>
                          </div>
                          <div style={styles.barTrack}>
                            <div
                              style={{
                                ...styles.barFill,
                                width: `${(Number(item.totalUploads || 0) / maxMonthlyUploads) * 100}%`,
                                background: "#0891b2"
                              }}
                            />
                          </div>
                          <div style={styles.barLabel}>
                            <span style={styles.activeLabel}>Published uploads</span>
                            <span>{Number(item.publishedUploads || 0).toLocaleString()}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div style={styles.analyticsCard}>
                    <h2>Access Level Distribution</h2>
                    <p style={styles.analyticsSubtitle}>
                      Videos grouped by subscription access level.
                    </p>

                    {accessLevelDistribution.length === 0 ? (
                      <p style={styles.emptyAnalytics}>No access-level data available.</p>
                    ) : (
                      accessLevelDistribution.map((item) => {
                        const colors = {
                          Free: "#16a34a",
                          Bronze: "#b45309",
                          Silver: "#64748b",
                          Gold: "#d97706"
                        };

                        return (
                          <div key={item.accessLevel} style={styles.barGroup}>
                            <div style={styles.barLabel}>
                              <strong>{item.accessLevel}</strong>
                              <span>{Number(item.totalVideos || 0).toLocaleString()}</span>
                            </div>
                            <div style={styles.barTrack}>
                              <div
                                style={{
                                  ...styles.barFill,
                                  width: `${(Number(item.totalVideos || 0) / maxAccessVideos) * 100}%`,
                                  background: colors[item.accessLevel] || "#2563eb"
                                }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div style={styles.analyticsCard}>
                  <h2>Most Watched Videos</h2>
                  <p style={styles.analyticsSubtitle}>
                    Ranked by watch history records, not raw playback events.
                  </p>

                  {mostWatchedVideos.length === 0 ? (
                    <p style={styles.emptyAnalytics}>No watch history records available.</p>
                  ) : (
                    <div style={styles.videoTableWrapper}>
                      <table style={styles.videoTable}>
                        <thead>
                          <tr>
                            <th style={styles.videoTableCell}>Video</th>
                            <th style={styles.videoTableCell}>Status</th>
                            <th style={styles.videoTableCell}>Watch Records</th>
                            <th style={styles.videoTableCell}>Unique Viewers</th>
                            <th style={styles.videoTableCell}>Completed Records</th>
                          </tr>
                        </thead>
                        <tbody>
                          {mostWatchedVideos.map((video, index) => (
                            <tr key={video.id}>
                              <td style={styles.videoTableCell}>
                                {index + 1}. {video.title}
                              </td>
                              <td style={styles.videoTableCell}>
                                {video.status}
                              </td>
                              <td style={styles.videoTableCell}>
                                {Number(video.watchHistoryRecords || 0).toLocaleString()}
                              </td>
                              <td style={styles.videoTableCell}>
                                {Number(video.uniqueViewers || 0).toLocaleString()}
                              </td>
                              <td style={styles.videoTableCell}>
                                {Number(video.completedRecords || 0).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div style={styles.section}>
            <h2>Admin Management</h2>
            <p>
              Review reported comments and manage moderation actions.
            </p>

            <div style={styles.managementActions}>
              <button
                onClick={() => navigate("/admin/comments")}
                style={styles.manageButton}
              >
                Manage Reported Comments
              </button>

              <button
                onClick={() => navigate("/admin/users")}
                style={styles.manageButton}
              >
                Manage Users
              </button>

              <button
                onClick={() => navigate("/admin/activity")}
                style={styles.manageButton}
              >
                User Activity
              </button>

              <button
                onClick={() => navigate("/admin/audit-logs")}
                style={styles.manageButton}
              >
                Admin Audit Logs
              </button>

              <button
                onClick={() => navigate("/admin/videos")}
                style={styles.manageButton}
              >
                Manage Videos
              </button>

              <button
                onClick={() => navigate("/admin/upload")}
                style={styles.manageButton}
              >
                Upload Video
              </button>

              <button
                onClick={() => navigate("/admin/payments")}
                style={styles.manageButton}
              >
                Manage Payments
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    background: "#09090d",
    padding: "35px",
    color: "#f5f5f7"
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
    color: "#a1a1aa",
    marginTop: "8px"
  },
  refreshButton: {
    background: "#ef233c",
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
    background: "#14141a",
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
    color: "#a1a1aa",
    fontSize: "15px",
    marginTop: "18px"
  },
  section: {
    background: "#14141a",
    padding: "25px",
    borderRadius: "12px",
    marginTop: "30px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)"
  },
  analyticsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
    gap: "20px",
    marginTop: "30px"
  },
  analyticsCard: {
    background: "#14141a",
    padding: "25px",
    borderRadius: "12px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
    minWidth: 0
  },
  videoAnalyticsSection: {
    background: "#14141a",
    padding: "25px",
    borderRadius: "12px",
    marginTop: "30px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.06)"
  },
  videoSectionHeading: {
    marginTop: 0,
    marginBottom: "8px"
  },
  videoSubheading: {
    marginTop: "28px",
    marginBottom: "15px",
    fontSize: "18px"
  },
  videoSummaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
    gap: "15px"
  },
  videoSummaryCard: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    background: "#202029",
    padding: "18px",
    borderRadius: "9px"
  },
  videoSummaryIcon: {
    fontSize: "22px"
  },
  videoSummaryValue: {
    fontSize: "25px"
  },
  videoSummaryTitle: {
    color: "#a1a1aa",
    fontSize: "13px"
  },
  videoTableWrapper: {
    width: "100%",
    overflowX: "auto"
  },
  videoTable: {
    width: "100%",
    borderCollapse: "collapse",
    textAlign: "left",
    fontSize: "13px"
  },
  videoTableCell: {
    padding: "12px 10px",
    borderBottom: "1px solid #30303a",
    whiteSpace: "nowrap"
  },
  analyticsSubtitle: {
    color: "#a1a1aa",
    fontSize: "14px",
    marginBottom: "25px"
  },
  barGroup: {
    marginBottom: "22px"
  },
  barLabel: {
    display: "flex",
    justifyContent: "space-between",
    gap: "10px",
    fontSize: "14px",
    marginBottom: "7px"
  },
  activeLabel: {
    color: "#4ade80"
  },
  barTrack: {
    height: "10px",
    background: "#30303a",
    borderRadius: "10px",
    overflow: "hidden",
    marginBottom: "9px"
  },
  barFill: {
    height: "100%",
    borderRadius: "10px",
    transition: "width 0.3s ease"
  },
  emptyAnalytics: {
    color: "#a1a1aa",
    padding: "15px 0"
  },
  managementActions: {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px"
  },
  manageButton: {
    background: "#ef233c",
    color: "white",
    border: "none",
    padding: "12px 20px",
    borderRadius: "7px",
    cursor: "pointer",
    marginTop: "10px"
  },
  message: {
    padding: "20px",
    background: "#14141a",
    borderRadius: "8px"
  },
  error: {
    padding: "20px",
    background: "#14141a",
    color: "#ff7b8b",
    borderRadius: "8px"
  }
};

export default AdminDashboard;
