const axios = require("axios");
const cache = require("../services/cacheService");
require("dotenv").config();

// category -> RapidAPI search query
const CATEGORY_QUERIES = {
  trending: "bollywood playlist",
  tamil: "tamil trending playlist",
  malayalam: "malayalam trending playlist",
  hindi: "hindi pop playlist",
  english: "english pop playlists",
  kpop: "kpop playlists",
};

const TTL_SECONDS = Number(process.env.PLAYLIST_CACHE_TTL) || 6 * 60 * 60; // 6 hours
const inFlight = new Map(); // cache key -> Promise, so parallel misses share one RapidAPI call
// Pages of PAGE_SIZE: ?offset=0, 10, 20... (the frontend loads the next one on scroll).
const PAGE_SIZE = 10;
const MAX_OFFSET = 90;

const fetchFromRapidApi = async (query, offset) => {
  const response = await axios.get("https://spotify81.p.rapidapi.com/search", {
    params: { q: query, type: "playlists", offset, limit: PAGE_SIZE, numberOfTopResults: 5 },
    headers: {
      "x-rapidapi-key": process.env.RAPIDAPI_KEY,
      "x-rapidapi-host": "spotify81.p.rapidapi.com",
    },
  });

  // Same shape the frontend already renders: { id, name, uri, images: [{ url }] }
  return (response.data?.playlists?.items || [])
    .map((item) => item?.data)
    .filter(Boolean)
    .map((playlist) => {
      const imageUrl = playlist.images?.items?.[0]?.sources?.[0]?.url;
      return {
        id: playlist.uri?.split(":").pop(),
        name: playlist.name,
        uri: playlist.uri,
        images: imageUrl ? [{ url: imageUrl }] : [],
      };
    })
    .filter((p) => p.id);
};

const getTrendingPlaylists = async (req, res) => {
  const category = String(req.query.category || "trending").toLowerCase();
  const query = CATEGORY_QUERIES[category];
  if (!query) {
    return res.status(400).json({
      success: false,
      message: `Unknown category. Use one of: ${Object.keys(CATEGORY_QUERIES).join(", ")}`,
    });
  }

  const offset = Math.min(Math.max(Number.parseInt(req.query.offset, 10) || 0, 0), MAX_OFFSET);
  // The first page keeps its old key, so what's already cached is still used.
  const key = offset ? `playlists:${category}:${offset}` : `playlists:${category}`;
  // hasMore: a full page came back, so there may be another.
  const reply = (data, cached) =>
    res.json({ success: true, data, cached, offset, hasMore: data.length >= PAGE_SIZE && offset + PAGE_SIZE <= MAX_OFFSET });
  try {
    const cached = await cache.get(key);
    if (cached) return reply(cached, true);

    if (!process.env.RAPIDAPI_KEY) {
      return res.status(500).json({ success: false, message: "Missing RAPIDAPI_KEY" });
    }

    if (!inFlight.has(key)) {
      inFlight.set(
        key,
        fetchFromRapidApi(query, offset)
          .then(async (playlists) => {
            if (playlists.length) await cache.set(key, playlists, TTL_SECONDS);
            return playlists;
          })
          .finally(() => inFlight.delete(key))
      );
    }
    reply(await inFlight.get(key), false);
  } catch (error) {
    const status = error.response?.status;
    console.log("Error fetching trending playlists:", error.response?.data || error.message);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      success: false,
      message: "Failed to fetch playlists",
    });
  }
};

module.exports = { getTrendingPlaylists };
