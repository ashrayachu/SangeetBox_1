const fetchPlaylist = require("../utlis/fetchPlaylist");
const cache = require("../services/cacheService");

// GET /api/playlist?playlistId=...&offset=0&limit=30
// One page of a Spotify playlist's tracks: { items, total, offset, limit, next }.
// Without offset/limit it returns the first 100 (what older app builds expect).
// Pages are cached in Redis, so scrolling back and repeat visits don't use RapidAPI.
const TTL_SECONDS = Number(process.env.PLAYLIST_CACHE_TTL) || 6 * 60 * 60; // 6 hours
const inFlight = new Map(); // cache key -> Promise, so parallel misses share one call

const int = (value, fallback, min, max) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback;
};

const playlistModule = async (req, res) => {
  const playlistId = String(req.query.playlistId || "").trim();
  if (!playlistId) {
    return res.status(400).json({ message: "Missing playlistId in request query" });
  }
  if (!/^[A-Za-z0-9]{1,64}$/.test(playlistId)) {
    return res.status(400).json({ message: "Invalid playlistId" });
  }
  const offset = int(req.query.offset, 0, 0, 10000);
  const limit = int(req.query.limit, 100, 1, 100);
  const key = `playlist:tracks:${playlistId}:${offset}:${limit}`;

  try {
    const cached = await cache.get(key);
    if (cached) return res.status(200).json({ success: true, data: cached, cached: true });

    if (!inFlight.has(key)) {
      inFlight.set(
        key,
        fetchPlaylist(playlistId, { offset, limit })
          .then(async (page) => {
            const data = {
              items: page.items,
              total: Number.isFinite(page.total) ? page.total : null,
              offset,
              limit,
              next: page.next || null,
            };
            await cache.set(key, data, TTL_SECONDS);
            return data;
          })
          .finally(() => inFlight.delete(key))
      );
    }
    res.status(200).json({ success: true, data: await inFlight.get(key) });
  } catch (error) {
    console.log("Error fetching playlist:", error.message);
    res.status(500).json({ message: "error fetching playlist, might be rapid api error" });
  }
};

module.exports = { playlistModule };
