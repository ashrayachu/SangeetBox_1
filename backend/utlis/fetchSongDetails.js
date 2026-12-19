const axios = require("axios");
require("dotenv").config();

const fetchSongDetails = async (songId) => {
  if (!songId) {
    throw new Error("Missing songId");
  }

  if (!process.env.RAPIDAPI_KEY) {
    throw new Error("Missing RAPIDAPI_KEY");
  }

  try {
    const response = await axios.get("https://spotify81.p.rapidapi.com/tracks", {
      params: { ids: songId },
      headers: {
        "x-rapidapi-key": process.env.RAPIDAPI_KEY,
        "x-rapidapi-host": "spotify81.p.rapidapi.com",
      },
    });

    const track = response.data?.tracks?.[0];
    if (!track) {
      throw new Error("Track not found");
    }

    // Normalize to the shape expected by the frontend/MusicPlayer.
    return {
      id: track.id,
      name: track.name,
      uri: track.uri,
      duration_ms: track.duration_ms,
      external_urls: track.external_urls || {
        spotify: `https://open.spotify.com/track/${track.id}`,
      },
      artists: (track.artists || []).map((a) => ({ name: a.name })),
      album: {
        images: (track.album?.images || []).map((img) => ({
          url: img.url,
          height: img.height,
          width: img.width,
        })),
        name: track.album?.name,
      },
    };
  } catch (error) {
    console.error("Error fetching track details:", error.response?.data || error.message);
    throw error;
  }
};

module.exports = { fetchSongDetails };
