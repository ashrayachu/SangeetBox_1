const mongoose = require('mongoose');

// AI vocal separation result (see services/stemService.js). The instrumental is
// stored on Cloudinary as stems/<songId>/instrumental.
const stemsSchema = new mongoose.Schema(
  {
    status: { type: String, enum: ["none", "queued", "processing", "ready", "failed"], default: "none" },
    instrumentalUrl: { type: String },
    model: { type: String },
    error: { type: String },
    attempts: { type: Number, default: 0 },
    updatedAt: { type: Date },
  },
  { _id: false }
);

const songSchema = new mongoose.Schema({
  songId: { type: String, required: true, unique: true },
  cloudinaryUrl: { type: String, required: true },
  name: { type: String, required: true },
  songDetails:{ type: Object, },
  stems: { type: stemsSchema, default: () => ({}) },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("Song", songSchema);
