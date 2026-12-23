const axios = require("axios");
const { Client } = require("@gradio/client");
const cloudinary = require("../config/cloudinaryConfig");
const Song = require("../models/Song");

// AI vocal separation. The separator is a Gradio app on a Hugging Face ZeroGPU Space
// (see /separator/hf-space). For each song:
//   1. requestStems() marks the song "queued" (only one caller wins) and starts runSeparation().
//   2. runSeparation() calls the Space's /separate endpoint with the song's Cloudinary URL
//      and waits for the instrumental MP3 (usually well under a few minutes).
//   3. It uploads the MP3 to Cloudinary as stems/<songId>/instrumental and marks the song "ready".
// Jobs run inside this backend process; one interrupted by a restart is retried after STALE_MS.

const STALE_MS = 20 * 60 * 1000; // a job running longer than this is assumed lost and may be retried
const MAX_ATTEMPTS = 3;
const MODEL = "htdemucs";

class StemsError extends Error {
  constructor(code, status, message) {
    super(message || code);
    this.code = code;
    this.status = status;
  }
}

// SEPARATOR_SPACE: "<hf-username>/<space-name>". SEPARATOR_AUTH_TOKEN: a Hugging Face
// token (hf_...). With it, ZeroGPU time is counted against that account's daily quota,
// and a private Space can be reached.
const isConfigured = () => !!process.env.SEPARATOR_SPACE;
const hfToken = () => process.env.SEPARATOR_AUTH_TOKEN || undefined;

// What clients see. The URL is only given out once the instrumental is ready.
const stemsView = (song) => {
  const stems = song?.stems || {};
  const status = stems.status || "none";
  return {
    status,
    instrumentalUrl: status === "ready" ? stems.instrumentalUrl || null : null,
    retryable: status !== "failed" || (stems.attempts || 0) < MAX_ATTEMPTS,
  };
};

const setStems = (songId, fields) =>
  Song.findOneAndUpdate(
    { songId },
    { $set: Object.fromEntries(Object.entries({ ...fields, updatedAt: new Date() }).map(([k, v]) => [`stems.${k}`, v])) },
    { new: true }
  );

// Gradio errors are plain objects or Errors; keep a short readable message
// (e.g. ZeroGPU's "You have exceeded your GPU quota").
const errorMessage = (error) => {
  const text = error?.message || error?.error || (typeof error === "string" ? error : "") || "Separation failed";
  return String(text).slice(0, 300);
};

// Upload an MP3 from the Space to Cloudinary, the same way original songs are stored.
async function uploadInstrumental(songId, fileUrl) {
  const host = new URL(fileUrl).hostname;
  if (!host.endsWith(".hf.space")) throw new Error("Unexpected result URL from the separator");

  const token = hfToken();
  const download = await axios.get(fileUrl, {
    responseType: "stream",
    timeout: 120000,
    maxContentLength: 80 * 1024 * 1024,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  return new Promise((resolve, reject) => {
    const upload = cloudinary.uploader.upload_stream(
      {
        resource_type: "video", // Cloudinary keeps audio under "video"
        public_id: `stems/${songId}/instrumental`,
        overwrite: true,
        tags: ["stems", songId],
        context: { songId, stem: "instrumental", model: MODEL },
      },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    download.data.on("error", reject);
    upload.on("error", reject);
    download.data.pipe(upload);
  });
}

async function runSeparation(songId, audioUrl) {
  try {
    await setStems(songId, { status: "processing" });
    const client = await Client.connect(process.env.SEPARATOR_SPACE, { token: hfToken() });
    const result = await client.predict("/separate", [audioUrl]);
    const file = Array.isArray(result?.data) ? result.data[0] : null;
    if (!file?.url) throw new Error("The separator returned no file");

    const uploaded = await uploadInstrumental(songId, file.url);
    await setStems(songId, { status: "ready", instrumentalUrl: uploaded.secure_url, model: MODEL, error: null });
    console.log(`Stems ready for ${songId}`);
  } catch (error) {
    const message = errorMessage(error);
    console.log(`Separation failed for ${songId}:`, message);
    await setStems(songId, { status: "failed", error: message }).catch(() => {});
  }
}

// Start separation for a song cached on Cloudinary. Safe to call repeatedly:
// only one caller "claims" the job (atomic update), everyone else just gets the
// current status.
async function requestStems(songId) {
  if (!isConfigured()) throw new StemsError("NOT_CONFIGURED", 503, "AI karaoke isn't set up on the server");

  const staleBefore = new Date(Date.now() - STALE_MS);
  const claimed = await Song.findOneAndUpdate(
    {
      songId,
      $or: [
        { "stems.status": { $in: [null, "none"] } }, // null also matches songs saved before stems existed
        { "stems.status": "failed", "stems.attempts": { $lt: MAX_ATTEMPTS } },
        { "stems.status": { $in: ["queued", "processing"] }, "stems.updatedAt": { $lt: staleBefore } },
      ],
    },
    {
      $set: { "stems.status": "queued", "stems.updatedAt": new Date(), "stems.error": null },
      $inc: { "stems.attempts": 1 },
    },
    { new: true }
  );

  if (!claimed) {
    const song = await Song.findOne({ songId });
    if (!song) throw new StemsError("NOT_CACHED", 409, "This song isn't ready yet. Try again after it has played once.");
    return song; // already ready, queued, or out of retries
  }

  // Runs in the background; the client polls GET /api/stems/:songId for the result.
  runSeparation(songId, claimed.cloudinaryUrl);
  return claimed;
}

module.exports = { StemsError, isConfigured, stemsView, requestStems };
