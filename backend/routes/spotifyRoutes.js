const express = require("express");
const { searchTracks } = require("../controllers/spotifyController");
const { getTrendingPlaylists } = require("../controllers/trendingPlaylistsController");

const router = express.Router();

router.get("/search", searchTracks);
router.get("/playlists/trending", getTrendingPlaylists);

module.exports = router;
