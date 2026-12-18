const express = require("express");
const { getDashboardPlaylists } = require("../controllers/dashboardController");

const router = express.Router();
router.get("/dashboard/playlists", getDashboardPlaylists);

module.exports = router;
