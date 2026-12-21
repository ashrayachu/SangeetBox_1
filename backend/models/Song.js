const mongoose = require('mongoose');

const songSchema = new mongoose.Schema({
  songId: { type: String, required: true, unique: true },
  cloudinaryUrl: { type: String },
  // Backup copy on Cloudflare R2.
  r2Key: { type: String },
  r2Url: { type: String },
  backedUpAt: { type: Date },
  name: { type: String, required: true },
  songDetails:{ type: Object, },
  createdAt: { type: Date, default: Date.now }
});

// A song must be stored somewhere playable.
songSchema.pre('validate', function (next) {
  if (!this.cloudinaryUrl && !this.r2Url) {
    this.invalidate('cloudinaryUrl', 'Either cloudinaryUrl or r2Url is required');
  }
  next();
});

module.exports = mongoose.model("Song", songSchema);
