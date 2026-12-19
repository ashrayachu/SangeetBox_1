const mongoose = require("mongoose");

// Lyrics cached per Spotify track. `notFound` caches a miss so LRCLIB isn't asked
// again on every play; misses are retried after a while (see lyricsController).
const lyricsSchema = new mongoose.Schema({
  songId: { type: String, required: true, unique: true },
  synced: { type: Boolean, default: false },
  lines: [{ _id: false, t: Number, text: String }], // t = start time in ms, sorted
  plain: { type: String, default: "" },
  source: { type: String, default: "lrclib" },
  notFound: { type: Boolean, default: false },
  fetchedAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Lyrics", lyricsSchema);
