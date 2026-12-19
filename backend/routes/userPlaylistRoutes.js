const express = require("express");
const { requireAuth } = require("../middleware/auth");
const c = require("../controllers/userPlaylistController");

// The logged-in user's own playlists. (/api/playlist, singular, is Spotify playlists.)
const router = express.Router();
router.use("/playlists", requireAuth);

router.get("/playlists", c.listPlaylists);
router.post("/playlists", c.createPlaylist);
router.get("/playlists/:id", c.getPlaylist);
router.patch("/playlists/:id", c.updatePlaylist);
router.delete("/playlists/:id", c.deletePlaylist);
router.post("/playlists/:id/songs", c.addSong);
router.delete("/playlists/:id/songs/:songId", c.removeSong);

module.exports = router;
