const Song = require("../models/Song");
const cloudinary = require("../config/cloudinaryConfig");
const fetchSong = require("../utlis/fetchSong");
const { fetchSongDetails } = require("../utlis/fetchSongDetails");
const axios = require("axios");
const { PassThrough } = require("stream");
const { isR2Configured } = require("../config/r2Config");
const { uploadStreamToR2, extFromContentType, songKey } = require("../services/r2Storage");
const { getPlaybackUrl, useR2 } = require("../utlis/songUrl");

// Spotify track IDs are 22 base-62 characters.
const SONG_ID_PATTERN = /^[A-Za-z0-9]{22}$/;

// Songs being fetched/uploaded right now, keyed by songId. Concurrent plays of the
// same new song share one job instead of downloading and uploading it twice.
const inFlight = new Map();

const uploadStreamToCloudinary = (songId, stream) =>
  new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { resource_type: "video", folder: "songs", public_id: songId, overwrite: true },
      (error, result) => (error ? reject(error) : resolve(result))
    );
    uploadStream.on("error", reject);
    stream.on("error", reject);
    stream.pipe(uploadStream);
  });

// Download the audio once and stream it to every storage target at the same time:
// Cloudinary + R2 backup by default, or only R2 when AUDIO_SOURCE=r2.
// (Cloudinary remote-fetch can time out on some CDN URLs, so we stream ourselves.)
const storeSong = async (songId, audioUrl) => {
  const toR2 = isR2Configured();
  // Until R2 is set up, everything keeps going to Cloudinary exactly as before.
  const toCloudinary = !useR2() || !toR2;

  const audioResponse = await axios.get(audioUrl, {
    responseType: "stream",
    timeout: 120000,
    maxRedirects: 5,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
    headers: {
      "User-Agent": "Mozilla/5.0",
      Accept: "*/*",
    },
    validateStatus: (s) => s >= 200 && s < 400,
  });

  const source = audioResponse.data;
  const contentType = audioResponse.headers["content-type"];
  const branches = [];

  // Each target reads its own copy of the one download.
  const branch = (run) => {
    const pass = new PassThrough();
    source.pipe(pass);
    branches.push(pass);
    return run(pass).catch((error) => {
      // A failed target stops reading; drain its copy so the other target isn't stalled.
      source.unpipe(pass);
      pass.resume();
      throw error;
    });
  };

  const cloudinaryJob = toCloudinary
    ? branch((stream) => uploadStreamToCloudinary(songId, stream))
    : Promise.resolve(null);
  const r2Job = toR2
    ? branch((stream) =>
        uploadStreamToR2(songKey(songId, extFromContentType(contentType)), stream, contentType)
      )
    : Promise.resolve(null);

  source.on("error", (error) => branches.forEach((pass) => pass.destroy(error)));

  const [cloudinaryResult, r2Result] = await Promise.allSettled([cloudinaryJob, r2Job]);

  if (cloudinaryResult.status === "rejected") {
    console.log(`Cloudinary upload failed for ${songId}:`, cloudinaryResult.reason?.message || cloudinaryResult.reason);
  }
  if (r2Result.status === "rejected") {
    console.log(`R2 upload failed for ${songId}:`, r2Result.reason?.message || r2Result.reason);
  }

  const update = {};
  if (cloudinaryResult.status === "fulfilled" && cloudinaryResult.value) {
    update.cloudinaryUrl = cloudinaryResult.value.secure_url;
  }
  if (r2Result.status === "fulfilled" && r2Result.value) {
    update.r2Key = r2Result.value.key;
    update.r2Url = r2Result.value.url;
    update.backedUpAt = new Date();
  }
  if (!update.cloudinaryUrl && !update.r2Url) throw new Error("No storage upload succeeded");
  return update;
};

// Resolve a playable source URL for a song that isn't cached yet, then upload it
// to Cloudinary in the background. The returned promise resolves as soon as the
// source URL is known, so the client can start playing without waiting for the upload.
const resolveNewSong = (songId) => {
  if (inFlight.has(songId)) return inFlight.get(songId);

  const songUrl = `https://open.spotify.com/track/${songId}`;

  const job = Promise.all([fetchSongDetails(songId), fetchSong(songUrl)]).then(
    ([songDetails, { audioUrl, songName }]) => {
      if (!songDetails) throw new Error("Failed to fetch song details");
      if (!audioUrl) throw new Error("Failed to fetch song audio");

      // Background upload: only permanent storage URLs are ever saved. If every
      // upload fails nothing is stored, so a later play simply tries again. A song
      // missing its R2 copy is picked up by `npm run backup:r2`.
      storeSong(songId, audioUrl)
        .then((stored) =>
          Song.findOneAndUpdate(
            { songId },
            {
              songId,
              name: songName || songDetails.name || "Unknown song",
              songDetails,
              ...stored,
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
          ).then(() => stored)
        )
        .then((stored) =>
          console.log(
            `Cached song ${songId} on ${[stored.cloudinaryUrl && "Cloudinary", stored.r2Url && "R2"].filter(Boolean).join(" + ")}`
          )
        )
        .catch((error) => console.log(`Storing song ${songId} failed:`, error.message || error))
        .finally(() => inFlight.delete(songId));

      return { audioUrl, songName: songName || songDetails.name, songDetails };
    }
  );

  // If the source lookup itself fails, forget the job so the next play retries.
  job.catch(() => inFlight.delete(songId));

  inFlight.set(songId, job);
  return job;
};

const playSong = async (req, res) => {
  // songUrl from the client is ignored; the Spotify link is built from songId.
  const { songId } = req.body || {};

  if (typeof songId !== "string" || !SONG_ID_PATTERN.test(songId)) {
    return res.status(400).json({ error: "Invalid songId" });
  }

  try {
    const existingSong = await Song.findOne({ songId });
    const storedUrl = getPlaybackUrl(existingSong);
    if (storedUrl) {
      return res.json({
        songId,
        name: existingSong.name,
        url: storedUrl,
        songDetails: existingSong.songDetails,
        // "Permanently cached" (Cloudinary or R2); clients rely on this flag.
        cloudinary: true,
      });
    }

    const { audioUrl, songName, songDetails } = await resolveNewSong(songId);
    return res.json({
      songId,
      name: songName,
      url: audioUrl,
      songDetails,
      cloudinary: false,
    });
  } catch (error) {
    console.log(`Failed to play song ${songId}:`, error.message || error);
    return res.status(502).json({ error: "Couldn't get this song right now. Please try again." });
  }
};



// const playSong = async (req, res) => {
//   try {
//     const { songId, songUrl } = req.body;

//     // Check if song already exists in DB
//     const existingSong = await Song.findOne({ songId });
//     if (existingSong) {
//       console.log("✅ Song already exists in database");
//       return res.json({
//         songId,
//         url: existingSong.cloudinaryUrl,
//         songDetails: existingSong.songDetails,
//         cloudinary: true
//       });
//     }

//     // Fetch song details
//     const songDetails = await fetchSongDetails(songId);
//     if (!songDetails) {
//       console.error("❌ Error: Failed to fetch song details");
//       return res.status(500).json({ error: "Failed to fetch song details" });
//     }

//     // Fetch audio file URL
//     const { audioUrl, songName } = await fetchSong(songUrl);
//     if (!audioUrl) {
//       console.error("❌ Error: Failed to fetch song audio");
//       return res.status(500).json({ error: "Failed to fetch song audio" });
//     }

//     console.log("🎵 Fetching audio file:", audioUrl);

//     // Stream the file from the URL and upload to Cloudinary
//     const uploadResult = await new Promise((resolve, reject) => {
//       axios({
//         method: "get",
//         url: audioUrl,
//         responseType: "stream",
//       })
//         .then((response) => {
//           const uploadStream = cloudinary.uploader.upload_stream(
//             { resource_type: "video", folder: "songs", public_id: songId },
//             (error, result) => {
//               if (error) {
//                 console.error("❌ Error uploading to Cloudinary:", error);
//                 reject(error);
//               } else {
//                 console.log("✅ Upload success:", result.secure_url);
//                 resolve(result);
//               }
//             }
//           );
//           response.data.pipe(uploadStream);
//         })
//         .catch((error) => {
//           console.error("❌ Error fetching the audio file:", error);
//           reject(error);
//         });
//     });

//     if (!uploadResult || !uploadResult.secure_url) {
//       return res.status(500).json({ error: "Failed to upload song to Cloudinary" });
//     }

//     // Save to database
//     const newSong = new Song({
//       songId,
//       name: songName,
//       cloudinaryUrl: uploadResult.secure_url,
//       songDetails: songDetails,
//     });

//     await newSong.save();

//     return res.json({
//       songId,
//       name: songName,
//       url: uploadResult.secure_url,
//       songDetails: songDetails,
//       cloudinary: false,
//     });

//   } catch (error) {
//     console.error("❌ Internal Server Error:", error);
//     return res.status(500).json({ message: "Internal server error", error: error.message });
//   }
// };

module.exports = { playSong };
