const db = require("../config/db");

const validId = (id) => /^\d+$/.test(String(id || "")) && Number(id) > 0;

const getOwnedPlaylist = async (playlistId, userId) => {
  const [rows] = await db.execute(
    "SELECT id, user_id, title, description, visibility FROM playlists WHERE id = ? AND user_id = ?",
    [playlistId, userId]
  );
  return rows[0] || null;
};

// CREATE PLAYLIST
exports.createPlaylist = async (req, res) => {
  try {
    const userId = req.user.id;
    const { title, description = "", visibility = "private" } = req.body || {};

    if (typeof title !== "string" || title.trim().length < 2 || title.trim().length > 150) {
      return res.status(400).json({ message: "Title must be between 2 and 150 characters." });
    }

    if (typeof description !== "string" || description.length > 5000) {
      return res.status(400).json({ message: "Description cannot exceed 5000 characters." });
    }

    if (!["public", "private"].includes(visibility)) {
      return res.status(400).json({ message: "Invalid playlist visibility." });
    }

    const [result] = await db.execute(
      "INSERT INTO playlists (user_id, title, description, visibility) VALUES (?, ?, ?, ?)",
      [userId, title.trim(), description.trim(), visibility]
    );

    return res.status(201).json({
      success: true,
      message: "Playlist created successfully.",
      playlist: {
        id: result.insertId,
        title: title.trim(),
        description: description.trim(),
        visibility
      }
    });
  } catch (error) {
    console.error("Create playlist error:", error);
    return res.status(500).json({ message: "Unable to create playlist." });
  }
};

// GET MY PLAYLISTS
exports.getMyPlaylists = async (req, res) => {
  try {
    const [playlists] = await db.execute(
      `SELECT p.id, p.title, p.description, p.visibility,
              p.created_at, p.updated_at,
              COUNT(pv.id) AS video_count,
              (SELECT v.thumbnail_url
               FROM playlist_videos pv2
               JOIN videos v ON v.id = pv2.video_id
               WHERE pv2.playlist_id = p.id
               ORDER BY pv2.position, pv2.id
               LIMIT 1) AS thumbnail_url
       FROM playlists p
       LEFT JOIN playlist_videos pv ON pv.playlist_id = p.id
       WHERE p.user_id = ?
       GROUP BY p.id
       ORDER BY p.updated_at DESC`,
      [req.user.id]
    );

    return res.json({ success: true, playlists });
  } catch (error) {
    console.error("Get my playlists error:", error);
    return res.status(500).json({ message: "Unable to load playlists." });
  }
};

// GET PUBLIC PLAYLISTS
exports.getPublicPlaylists = async (req, res) => {
  try {
    const [playlists] = await db.execute(
      `SELECT p.id, p.title, p.description, p.created_at,
              u.username AS creator_name,
              COUNT(pv.id) AS video_count,
              (SELECT v.thumbnail_url
               FROM playlist_videos pv2
               JOIN videos v ON v.id = pv2.video_id
               WHERE pv2.playlist_id = p.id
               ORDER BY pv2.position, pv2.id
               LIMIT 1) AS thumbnail_url
       FROM playlists p
       JOIN users u ON u.id = p.user_id AND u.status = 'active'
       LEFT JOIN playlist_videos pv ON pv.playlist_id = p.id
       WHERE p.visibility = 'public'
       GROUP BY p.id
       ORDER BY p.updated_at DESC
       LIMIT 100`
    );

    return res.json({ success: true, playlists });
  } catch (error) {
    console.error("Get public playlists error:", error);
    return res.status(500).json({ message: "Unable to load public playlists." });
  }
};

// GET PLAYLIST DETAILS
exports.getPlaylistById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!validId(id)) return res.status(400).json({ message: "Invalid playlist ID." });

    const [rows] = await db.execute(
      `SELECT p.id, p.user_id, p.title, p.description, p.visibility,
              p.created_at, p.updated_at, u.username AS creator_name
       FROM playlists p
       JOIN users u ON u.id = p.user_id
       WHERE p.id = ? AND (p.visibility = 'public' OR p.user_id = ?)
       LIMIT 1`,
      [id, req.user?.id || 0]
    );

    if (!rows.length) return res.status(404).json({ message: "Playlist not found." });

    const playlist = rows[0];

    const [videos] = await db.execute(
      `SELECT v.id, v.title, v.description, v.thumbnail_url,
              v.duration_seconds, v.created_at,
              u.username AS uploader_name,
              ch.id AS channel_id, ch.channel_name,
              pv.position, pv.added_at
       FROM playlist_videos pv
       JOIN videos v ON v.id = pv.video_id
       LEFT JOIN users u ON u.id = v.uploaded_by
       LEFT JOIN channels ch ON ch.user_id = v.uploaded_by
       WHERE pv.playlist_id = ? AND v.status = 'published'
       ORDER BY pv.position ASC, pv.id ASC`,
      [id]
    );

    return res.json({ success: true, playlist, videos });
  } catch (error) {
    console.error("Get playlist error:", error);
    return res.status(500).json({ message: "Unable to load playlist." });
  }
};

// UPDATE PLAYLIST
exports.updatePlaylist = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description = "", visibility } = req.body || {};

    if (!validId(id)) return res.status(400).json({ message: "Invalid playlist ID." });
    if (typeof title !== "string" || title.trim().length < 2 || title.trim().length > 150) {
      return res.status(400).json({ message: "Title must be between 2 and 150 characters." });
    }
    if (typeof description !== "string" || description.length > 5000) {
      return res.status(400).json({ message: "Description cannot exceed 5000 characters." });
    }
    if (!["public", "private"].includes(visibility)) {
      return res.status(400).json({ message: "Invalid playlist visibility." });
    }

    const playlist = await getOwnedPlaylist(id, req.user.id);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });

    await db.execute(
      "UPDATE playlists SET title = ?, description = ?, visibility = ? WHERE id = ? AND user_id = ?",
      [title.trim(), description.trim(), visibility, id, req.user.id]
    );

    return res.json({ success: true, message: "Playlist updated successfully." });
  } catch (error) {
    console.error("Update playlist error:", error);
    return res.status(500).json({ message: "Unable to update playlist." });
  }
};

// DELETE PLAYLIST
exports.deletePlaylist = async (req, res) => {
  try {
    const { id } = req.params;
    if (!validId(id)) return res.status(400).json({ message: "Invalid playlist ID." });

    const [result] = await db.execute(
      "DELETE FROM playlists WHERE id = ? AND user_id = ?",
      [id, req.user.id]
    );

    if (!result.affectedRows) return res.status(404).json({ message: "Playlist not found." });

    return res.json({ success: true, message: "Playlist deleted successfully." });
  } catch (error) {
    console.error("Delete playlist error:", error);
    return res.status(500).json({ message: "Unable to delete playlist." });
  }
};

// ADD VIDEO
exports.addVideoToPlaylist = async (req, res) => {
  try {
    const { id } = req.params;
    const { video_id } = req.body || {};

    if (!validId(id) || !validId(video_id)) {
      return res.status(400).json({ message: "Valid playlist and video IDs are required." });
    }

    const playlist = await getOwnedPlaylist(id, req.user.id);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });

    const [videos] = await db.execute(
      "SELECT id FROM videos WHERE id = ? AND status = 'published'",
      [video_id]
    );
    if (!videos.length) return res.status(404).json({ message: "Published video not found." });

    const [existing] = await db.execute(
      "SELECT id FROM playlist_videos WHERE playlist_id = ? AND video_id = ?",
      [id, video_id]
    );
    if (existing.length) return res.status(409).json({ message: "Video is already in this playlist." });

    const [position] = await db.execute(
      "SELECT COALESCE(MAX(position), -1) + 1 AS next_position FROM playlist_videos WHERE playlist_id = ?",
      [id]
    );

    await db.execute(
      "INSERT INTO playlist_videos (playlist_id, video_id, position) VALUES (?, ?, ?)",
      [id, video_id, position[0].next_position]
    );

    await db.execute("UPDATE playlists SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", [id]);

    return res.status(201).json({ success: true, message: "Video added to playlist." });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ message: "Video is already in this playlist." });
    }
    console.error("Add playlist video error:", error);
    return res.status(500).json({ message: "Unable to add video." });
  }
};

// REMOVE VIDEO
exports.removeVideoFromPlaylist = async (req, res) => {
  try {
    const { id, videoId } = req.params;
    if (!validId(id) || !validId(videoId)) {
      return res.status(400).json({ message: "Invalid playlist or video ID." });
    }

    const playlist = await getOwnedPlaylist(id, req.user.id);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });

    const [result] = await db.execute(
      "DELETE FROM playlist_videos WHERE playlist_id = ? AND video_id = ?",
      [id, videoId]
    );

    if (!result.affectedRows) return res.status(404).json({ message: "Video not found in playlist." });

    await db.execute("UPDATE playlists SET updated_at = CURRENT_TIMESTAMP WHERE id = ?", [id]);

    return res.json({ success: true, message: "Video removed from playlist." });
  } catch (error) {
    console.error("Remove playlist video error:", error);
    return res.status(500).json({ message: "Unable to remove video." });
  }
};

// REORDER VIDEOS
exports.reorderPlaylistVideos = async (req, res) => {
  let connection = null;
  let transactionStarted = false;

  try {
    const { id } = req.params;
    const { video_ids } = req.body || {};

    if (!validId(id) || !Array.isArray(video_ids) || video_ids.some(v => !validId(v))) {
      return res.status(400).json({ message: "A valid ordered video_ids array is required." });
    }

    if (new Set(video_ids.map(String)).size !== video_ids.length) {
      return res.status(400).json({ message: "Duplicate video IDs are not allowed." });
    }

    const playlist = await getOwnedPlaylist(id, req.user.id);
    if (!playlist) return res.status(404).json({ message: "Playlist not found." });

    connection = await db.getConnection();

    const [items] = await connection.execute(
      "SELECT video_id FROM playlist_videos WHERE playlist_id = ?",
      [id]
    );

    const current = items.map(item => String(item.video_id)).sort();
    const requested = video_ids.map(String).sort();

    if (current.length !== requested.length || current.some((v, i) => v !== requested[i])) {
      return res.status(400).json({ message: "Provide every playlist video exactly once." });
    }

    await connection.beginTransaction();
    transactionStarted = true;

    for (let index = 0; index < video_ids.length; index++) {
      await connection.execute(
        "UPDATE playlist_videos SET position = ? WHERE playlist_id = ? AND video_id = ?",
        [index, id, video_ids[index]]
      );
    }

    await connection.execute(
      "UPDATE playlists SET updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      [id]
    );

    await connection.commit();
    transactionStarted = false;

    return res.json({ success: true, message: "Playlist order updated." });
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Playlist reorder rollback error:", rollbackError);
      }
    }

    console.error("Reorder playlist error:", error);
    return res.status(500).json({ message: "Unable to reorder playlist." });
  } finally {
    if (connection) connection.release();
  }
};
