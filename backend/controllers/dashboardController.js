const axios = require("axios");
const getSpotifyToken = require("../utlis/spotifyAuth");

const categoryQueries = {
  trending: "bollywoodplaylist",
  tamil: "tamiltrendingplaylist",
  malayalam: "malayalamtrendingplaylist",
  hindi: "hindipopplaylist",
  english: "englishpopplaylists",
  kpop: "kpopplaylists",
};

const getDashboardPlaylists = async (req, res) => {
  const query = categoryQueries[req.query.category];
  if (!query) {
    return res.status(400).json({ error: "Unknown playlist category" });
  }

  try {
    const token = await getSpotifyToken();
    const response = await axios.get("https://api.spotify.com/v1/search", {
      params: { q: query, type: "playlist", limit: 10 },
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json(response.data?.playlists?.items || []);
  } catch (error) {
    console.error("Dashboard playlist request failed:", error.response?.data || error.message);
    return res.status(error.response?.status || 500).json({
      error: "Failed to load dashboard playlists",
    });
  }
};

module.exports = { getDashboardPlaylists };
