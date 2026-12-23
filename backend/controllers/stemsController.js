const Song = require("../models/Song");
const { isValidSongId } = require("../utlis/songId");
const { StemsError, stemsView, requestStems } = require("../services/stemService");

// Each user may start at most this many separations per hour (each one uses the daily ZeroGPU quota).
// Asking about a song that is already ready or queued doesn't count.
const USER_JOBS_PER_HOUR = 20;
const userJobs = new Map(); // userId -> timestamps of recent requests

const allowUserJob = (userId) => {
  const hourAgo = Date.now() - 60 * 60 * 1000;
  const recent = (userJobs.get(userId) || []).filter((t) => t > hourAgo);
  if (recent.length >= USER_JOBS_PER_HOUR) {
    userJobs.set(userId, recent);
    return false;
  }
  recent.push(Date.now());
  userJobs.set(userId, recent);
  return true;
};

const sendError = (res, error, songId) => {
  if (error instanceof StemsError) return res.status(error.status).json({ error: error.message, code: error.code });
  console.log(`Stems error for ${songId}:`, error.message || error);
  return res.status(500).json({ error: "Something went wrong. Please try again." });
};

// GET /api/stems/:songId
const getStems = async (req, res) => {
  const { songId } = req.params;
  if (!isValidSongId(songId)) return res.status(400).json({ error: "Invalid songId" });
  try {
    const song = await Song.findOne({ songId }, { stems: 1 });
    return res.json({ songId, ...stemsView(song) });
  } catch (error) {
    return sendError(res, error, songId);
  }
};

// POST /api/stems/:songId: start AI separation for this song (if not done yet).
const createStems = async (req, res) => {
  const { songId } = req.params;
  if (!isValidSongId(songId)) return res.status(400).json({ error: "Invalid songId" });
  try {
    const existing = await Song.findOne({ songId }, { stems: 1 });
    const view = stemsView(existing);
    const alreadyHandled = existing && (view.status === "ready" || view.status === "queued" || view.status === "processing");
    if (alreadyHandled) return res.json({ songId, ...view });
    if (existing && !allowUserJob(req.user.id)) {
      return res.status(429).json({ error: "Too many karaoke requests. Try again later.", code: "RATE_LIMITED" });
    }
    const song = await requestStems(songId);
    return res.status(202).json({ songId, ...stemsView(song) });
  } catch (error) {
    return sendError(res, error, songId);
  }
};

module.exports = { getStems, createStems };
