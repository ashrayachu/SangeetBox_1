// Turn the different song shapes into the player's queue items.

// A row from /api/tracks (song stored on Cloudinary).
export const libraryTrackToQueueItem = (track) => {
  const details = track.songDetails || {};
  const id = track.songId || details.id;
  return {
    songId: id,
    songUrl: details.external_urls?.spotify || (id ? `https://open.spotify.com/track/${id}` : null),
    title: track.name || details.name || "Unknown song",
    image: details.album?.images?.[0]?.url,
    artist: (details.artists || []).map((item) => item.name).filter(Boolean).join(", "),
    // Already stored (Cloudinary or R2), so it can play without asking the server.
    url: track.url || track.cloudinaryUrl || track.r2Url,
    songDetails: details,
  };
};

// A song in one of the user's playlists.
export const playlistSongToQueueItem = (song) => ({
  songId: song.songId,
  songUrl: `https://open.spotify.com/track/${song.songId}`,
  title: song.name,
  image: song.image || null,
  artist: (song.artists || []).join(", "),
});

export const formatDuration = (ms) => {
  if (!ms) return "";
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
