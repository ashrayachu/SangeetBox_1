const axios = require("axios");
const cache = require("../services/cacheService");
require("dotenv").config();

// Results are cached in Redis for a few hours: repeat searches (and the home
// page's suggestions, which search by artist) don't use RapidAPI again.
const SEARCH_TTL = 6 * 60 * 60;
const searchKey = (query) => `search:${query.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 100)}`;

const searchTracks = async (req, res) => {
  const query = typeof req.query.query === "string" ? req.query.query.trim() : "";

  if (!query) {
    return res.status(400).json({ error: "Missing search query" });
  }

  if (!process.env.RAPIDAPI_KEY) {
    return res.status(500).json({ error: "Missing RAPIDAPI_KEY" });
  }

  try {
    const cached = await cache.get(searchKey(query));
    if (cached) return res.json(cached);

    const response = await axios.get("https://spotify81.p.rapidapi.com/search", {
      params: {
        q: query,
        type: "multi",
        offset: 0,
        limit: 10,
        numberOfTopResults: 5,
      },
      headers: {
        "x-rapidapi-key": process.env.RAPIDAPI_KEY,
        "x-rapidapi-host": "spotify81.p.rapidapi.com",
      },
    });

    const data = response.data || {};

    const tracks = (data.tracks || [])
      .map((item) => item?.data)
      .filter(Boolean)
      .map((track) => ({
        id: track.id,
        name: track.name,
        external_urls: {
          spotify: track.uri ? `https://open.spotify.com/track/${track.id}` : `https://open.spotify.com/track/${track.id}`,
        },
        album: {
          images: (track.albumOfTrack?.coverArt?.sources || []).map((img) => ({
            url: img.url,
            height: img.height,
            width: img.width,
          })),
        },
        artists: (track.artists?.items || []).map((a) => ({
          name: a?.profile?.name,
        })),
      }));

    const playlists = (data.playlists?.items || [])
      .map((item) => item?.data)
      .filter(Boolean)
      .map((playlist) => {
        const playlistId = playlist.uri?.split(":").pop();
        const imageUrl = playlist.images?.items?.[0]?.sources?.[0]?.url;
        return {
          id: playlistId,
          name: playlist.name,
          uri: playlist.uri,
          images: imageUrl ? [{ url: imageUrl }] : [],
        };
      });

    const result = {
      tracks: { items: tracks },
      playlists: { items: playlists },
    };
    if (tracks.length || playlists.length) await cache.set(searchKey(query), result, SEARCH_TTL);
    res.json(result);
  } catch (error) {
    const status = error.response?.status;
    const details = error.response?.data || error.message;
    console.log("Error searching tracks:", details);
    res.status(status && status >= 400 && status < 600 ? status : 500).json({
      error: "Failed to fetch songs from search API",
      details,
    });
  }
};

module.exports = { searchTracks };
