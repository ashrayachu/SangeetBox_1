// Which stored copy of a song to play. AUDIO_SOURCE=r2 switches playback to
// Cloudflare R2 (e.g. if Cloudinary's free credits run out).
// Without R2 credentials this is always false, so a stray AUDIO_SOURCE=r2 is harmless.
const useR2 = () =>
  (process.env.AUDIO_SOURCE || "cloudinary").toLowerCase() === "r2" &&
  require("../config/r2Config").isR2Configured();

const getPlaybackUrl = (song) => {
  if (!song) return null;
  return useR2()
    ? song.r2Url || song.cloudinaryUrl || null
    : song.cloudinaryUrl || song.r2Url || null;
};

module.exports = { getPlaybackUrl, useR2 };
