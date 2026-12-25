const express = require("express");
const router = express.Router();

const verifyToken = require("../middleware/authMiddleware");
const {
  createPlaylist,
  getMyPlaylists,
  getPublicPlaylists,
  getPlaylistById,
  updatePlaylist,
  deletePlaylist,
  addVideoToPlaylist,
  removeVideoFromPlaylist,
  reorderPlaylistVideos
} = require("../controllers/playlistController");

// Public route
router.get("/public", getPublicPlaylists);

// User routes
router.get("/my", verifyToken, getMyPlaylists);
router.post("/", verifyToken, createPlaylist);
router.get(
  "/:id",
  (req, res, next) => {
    if (!req.headers.authorization) return next();
    return verifyToken(req, res, next);
  },
  getPlaylistById
);
router.put("/:id", verifyToken, updatePlaylist);
router.delete("/:id", verifyToken, deletePlaylist);

// Playlist video management
router.post("/:id/videos", verifyToken, addVideoToPlaylist);
router.delete("/:id/videos/:videoId", verifyToken, removeVideoFromPlaylist);
router.put("/:id/reorder", verifyToken, reorderPlaylistVideos);

module.exports = router;
