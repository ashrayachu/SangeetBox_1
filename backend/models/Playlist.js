const mongoose = require("mongoose");

// A user's own playlist. Songs keep a small snapshot (name, artist, cover) so the
// list shows without looking each song up; songId is the Spotify track id used by /api/play.
const playlistSongSchema = new mongoose.Schema(
  {
    songId: { type: String, required: true },
    name: { type: String, default: "Unknown song" },
    artists: [{ type: String }],
    album: { type: String, default: "" },
    image: { type: String, default: "" },
    durationMs: { type: Number, default: 0 },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const playlistSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: "", trim: true, maxlength: 300 },
    songs: { type: [playlistSongSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Playlist", playlistSchema);
