import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

const PAGE_SIZE = 10;

const accessLevels = ["Free", "Bronze", "Silver", "Gold"];
const statuses = ["draft", "published", "archived"];

function AdminVideos() {
  const navigate = useNavigate();

  const [videos, setVideos] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [accessFilter, setAccessFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [editing, setEditing] = useState(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [videoResponse, categoryResponse] = await Promise.all([
        api.get("/videos/admin/all"),
        api.get("/videos/categories")
      ]);

      setVideos(videoResponse.data.videos || []);
      setCategories(categoryResponse.data.categories || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load video management data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadData();
    }, 0);

    return () => clearTimeout(timer);
  }, [loadData]);

  const filteredVideos = useMemo(() => {
    const term = search.trim().toLowerCase();

    return videos.filter((video) => {
      const matchesSearch =
        !term ||
        String(video.title || "").toLowerCase().includes(term) ||
        String(video.id).includes(term) ||
        String(video.uploader_name || "").toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "all" || video.status === statusFilter;

      const matchesCategory =
        categoryFilter === "all" ||
        String(video.category_id || "") === categoryFilter;

      const matchesAccess =
        accessFilter === "all" ||
        video.access_level === accessFilter;

      return (
        matchesSearch &&
        matchesStatus &&
        matchesCategory &&
        matchesAccess
      );
    });
  }, [videos, search, statusFilter, categoryFilter, accessFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredVideos.length / PAGE_SIZE)
  );

  const currentPage = Math.min(page, totalPages);

  const paginatedVideos = filteredVideos.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const updateStatus = async (video, status) => {
    if (video.status === status) return;

    const confirmed = window.confirm(
      `Change "${video.title}" status to ${status}?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setMessage("");

      await api.patch(`/videos/${video.id}/status`, { status });

      setVideos((previous) =>
        previous.map((item) =>
          item.id === video.id ? { ...item, status } : item
        )
      );

      setMessage(`Video "${video.title}" changed to ${status}.`);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to update video status."
      );
    }
  };

  const openEditor = (video) => {
    setEditing({
      id: video.id,
      title: video.title || "",
      description: video.description || "",
      video_url: video.video_url || "",
      thumbnail_url: video.thumbnail_url || "",
      duration_seconds: video.duration_seconds ?? 0,
      category_id: video.category_id ? String(video.category_id) : "",
      is_downloadable: Boolean(video.is_downloadable),
      status: video.status || "draft",
      access_level: video.access_level || "Free"
    });

    setError("");
    setMessage("");
  };

  const saveVideo = async (event) => {
    event.preventDefault();

    if (saving || !editing) return;

    if (!editing.title.trim()) {
      setError("Video title is required.");
      return;
    }

    if (!editing.category_id) {
      setError("Please select a category.");
      return;
    }

    if (
      !Number.isInteger(Number(editing.duration_seconds)) ||
      Number(editing.duration_seconds) < 0
    ) {
      setError("Enter a valid video duration.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      await api.put(`/videos/${editing.id}`, {
        title: editing.title.trim(),
        description: editing.description,
        video_url: editing.video_url,
        thumbnail_url: editing.thumbnail_url,
        duration_seconds: Number(editing.duration_seconds),
        category_id: Number(editing.category_id),
        is_downloadable: editing.is_downloadable,
        status: editing.status,
        access_level: editing.access_level
      });

      setVideos((previous) =>
        previous.map((video) =>
          video.id === editing.id
            ? {
                ...video,
                ...editing,
                category_id: Number(editing.category_id),
                duration_seconds: Number(editing.duration_seconds),
                is_downloadable: editing.is_downloadable
              }
            : video
        )
      );

      setEditing(null);
      setMessage("Video details updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to save video details."
      );
    } finally {
      setSaving(false);
    }
  };

  const changeFilter = (setter, value) => {
    setter(value);
    setPage(1);
  };

  const styles = {
    container: {
      minHeight: "100vh",
      padding: "28px",
      background: "#0f0f0f",
      color: "#f4f4f5"
    },
    header: {
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: "12px",
      marginBottom: "22px"
    },
    panel: {
      background: "#18181b",
      padding: "20px",
      borderRadius: "12px",
      boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
      marginBottom: "20px"
    },
    filters: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
      gap: "12px"
    },
    field: {
      width: "100%",
      padding: "10px",
      border: "1px solid #303038",
      borderRadius: "7px",
      boxSizing: "border-box",
      background: "#18181b",
      color: "#f4f4f5"
    },
    tableWrapper: {
      overflowX: "auto"
    },
    table: {
      width: "100%",
      borderCollapse: "collapse",
      minWidth: "950px"
    },
    cell: {
      textAlign: "left",
      padding: "12px",
      borderBottom: "1px solid #303038",
      verticalAlign: "middle"
    },
    button: {
      padding: "8px 11px",
      border: "none",
      borderRadius: "6px",
      cursor: "pointer",
      margin: "3px",
      color: "#fff",
      background: "#ef233c"
    },
    secondaryButton: {
      padding: "9px 13px",
      border: "1px solid #303038",
      borderRadius: "7px",
      background: "#18181b",
      cursor: "pointer"
    },
    modal: {
      position: "fixed",
      inset: 0,
      zIndex: 1000,
      background: "rgba(0,0,0,0.55)",
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
      padding: "16px"
    },
    modalContent: {
      background: "#18181b",
      width: "100%",
      maxWidth: "620px",
      maxHeight: "90vh",
      overflowY: "auto",
      borderRadius: "12px",
      padding: "24px",
      boxSizing: "border-box"
    },
    formGrid: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))",
      gap: "13px"
    },
    label: {
      display: "block",
      fontWeight: "600",
      marginBottom: "6px"
    },
    status: {
      textTransform: "capitalize",
      fontWeight: "600"
    }
  };

  return (
    <div className="admin-videos" style={styles.container}>
      <div style={styles.header}>
        <div>
          <h1 style={{ margin: 0 }}>Video Management</h1>
          <p style={{ color: "#a1a1aa" }}>
            Manage videos, publishing status and subscription access.
          </p>
        </div>

        <div>
          <button
            style={styles.secondaryButton}
            onClick={() => navigate("/admin/dashboard")}
          >
            Back to Dashboard
          </button>
          <button
            style={styles.button}
            onClick={() => navigate("/admin/upload")}
          >
            Upload Video
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" style={{ ...styles.panel, color: "#fda4af" }}>
          {error}
        </div>
      )}

      {message && (
        <div role="status" style={{ ...styles.panel, color: "#86efac" }}>
          {message}
        </div>
      )}

      <div style={styles.panel}>
        <div style={styles.filters}>
          <input
            style={styles.field}
            value={search}
            onChange={(event) => changeFilter(setSearch, event.target.value)}
            placeholder="Search title, ID or uploader..."
          />

          <select
            style={styles.field}
            value={statusFilter}
            onChange={(event) =>
              changeFilter(setStatusFilter, event.target.value)
            }
          >
            <option value="all">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>

          <select
            style={styles.field}
            value={categoryFilter}
            onChange={(event) =>
              changeFilter(setCategoryFilter, event.target.value)
            }
          >
            <option value="all">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </select>

          <select
            style={styles.field}
            value={accessFilter}
            onChange={(event) =>
              changeFilter(setAccessFilter, event.target.value)
            }
          >
            <option value="all">All access levels</option>
            {accessLevels.map((level) => (
              <option key={level} value={level}>{level}</option>
            ))}
          </select>
        </div>

        <p style={{ color: "#a1a1aa", marginBottom: 0 }}>
          Showing {filteredVideos.length} of {videos.length} videos
        </p>
      </div>

      <div style={styles.panel}>
        {loading ? (
          <p>Loading videos...</p>
        ) : filteredVideos.length === 0 ? (
          <p>No videos match the selected filters.</p>
        ) : (
          <div className="admin-table-scroll" style={styles.tableWrapper}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {[
                    "ID",
                    "Title",
                    "Category",
                    "Uploader",
                    "Access",
                    "Status",
                    "Downloads",
                    "Actions"
                  ].map((heading) => (
                    <th key={heading} style={styles.cell}>{heading}</th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {paginatedVideos.map((video) => (
                  <tr key={video.id}>
                    <td style={styles.cell}>{video.id}</td>
                    <td style={styles.cell}>
                      <strong>{video.title}</strong>
                      <div style={{ color: "#a1a1aa", fontSize: "12px" }}>
                        {video.duration_seconds || 0} seconds
                      </div>
                    </td>
                    <td style={styles.cell}>
                      {video.category_name || "Uncategorized"}
                    </td>
                    <td style={styles.cell}>
                      {video.uploader_name || "Unknown"}
                    </td>
                    <td style={styles.cell}>{video.access_level}</td>
                    <td style={styles.cell}>
                      <span style={styles.status}>{video.status}</span>
                    </td>
                    <td style={styles.cell}>
                      {video.is_downloadable ? "Enabled" : "Disabled"}
                    </td>
                    <td style={styles.cell}>
                      <button
                        style={styles.button}
                        onClick={() => openEditor(video)}
                      >
                        Edit
                      </button>

                      {video.status !== "published" && (
                        <button
                          style={{ ...styles.button, background: "#15803d" }}
                          onClick={() => updateStatus(video, "published")}
                        >
                          Publish
                        </button>
                      )}

                      {video.status !== "draft" && (
                        <button
                          style={{ ...styles.button, background: "#64748b" }}
                          onClick={() => updateStatus(video, "draft")}
                        >
                          Draft
                        </button>
                      )}

                      {video.status !== "archived" && (
                        <button
                          style={{ ...styles.button, background: "#b45309" }}
                          onClick={() => updateStatus(video, "archived")}
                        >
                          Archive
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredVideos.length > 0 && (
          <div style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            gap: "15px",
            marginTop: "20px"
          }}>
            <button
              style={styles.secondaryButton}
              disabled={currentPage <= 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Previous
            </button>

            <span>Page {currentPage} of {totalPages}</span>

            <button
              style={styles.secondaryButton}
              disabled={currentPage >= totalPages}
              onClick={() =>
                setPage((value) => Math.min(totalPages, value + 1))
              }
            >
              Next
            </button>
          </div>
        )}
      </div>

      {editing && (
        <div style={styles.modal}>
          <form style={styles.modalContent} onSubmit={saveVideo}>
            <h2 style={{ marginTop: 0 }}>Edit Video #{editing.id}</h2>

            <div style={styles.formGrid}>
              <div>
                <label style={styles.label}>Title</label>
                <input
                  style={styles.field}
                  value={editing.title}
                  onChange={(event) =>
                    setEditing({ ...editing, title: event.target.value })
                  }
                  required
                />
              </div>

              <div>
                <label style={styles.label}>Category</label>
                <select
                  style={styles.field}
                  value={editing.category_id}
                  onChange={(event) =>
                    setEditing({ ...editing, category_id: event.target.value })
                  }
                  required
                >
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={String(category.id)}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={styles.label}>Duration (seconds)</label>
                <input
                  style={styles.field}
                  type="number"
                  min="0"
                  step="1"
                  value={editing.duration_seconds}
                  onChange={(event) =>
                    setEditing({
                      ...editing,
                      duration_seconds: event.target.value
                    })
                  }
                  required
                />
              </div>

              <div>
                <label style={styles.label}>Video access level</label>
                <select
                  style={styles.field}
                  value={editing.access_level}
                  onChange={(event) =>
                    setEditing({ ...editing, access_level: event.target.value })
                  }
                >
                  {accessLevels.map((level) => (
                    <option key={level} value={level}>{level}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={styles.label}>Publishing status</label>
                <select
                  style={styles.field}
                  value={editing.status}
                  onChange={(event) =>
                    setEditing({ ...editing, status: event.target.value })
                  }
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={styles.label}>Video URL</label>
                <input
                  style={styles.field}
                  value={editing.video_url}
                  onChange={(event) =>
                    setEditing({ ...editing, video_url: event.target.value })
                  }
                  required
                />
              </div>

              <div>
                <label style={styles.label}>Thumbnail URL</label>
                <input
                  style={styles.field}
                  value={editing.thumbnail_url}
                  onChange={(event) =>
                    setEditing({ ...editing, thumbnail_url: event.target.value })
                  }
                />
              </div>
            </div>

            <div style={{ marginTop: "14px" }}>
              <label style={styles.label}>Description</label>
              <textarea
                style={{ ...styles.field, minHeight: "90px" }}
                value={editing.description}
                onChange={(event) =>
                  setEditing({ ...editing, description: event.target.value })
                }
              />
            </div>

            <label style={{ display: "flex", gap: "9px", marginTop: "15px" }}>
              <input
                type="checkbox"
                checked={editing.is_downloadable}
                onChange={(event) =>
                  setEditing({
                    ...editing,
                    is_downloadable: event.target.checked
                  })
                }
              />
              Allow video downloads
            </label>

            <div style={{
              display: "flex",
              justifyContent: "flex-end",
              gap: "10px",
              marginTop: "22px"
            }}>
              <button
                type="button"
                style={styles.secondaryButton}
                disabled={saving}
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>

              <button
                type="submit"
                style={styles.button}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default AdminVideos;
