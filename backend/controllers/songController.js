const Song = require("../models/Song");
const cloudinary = require("../config/cloudinaryConfig");
const fetchSong = require("../utlis/fetchSong");
const { fetchSongDetails } = require("../utlis/fetchSongDetails");
const axios = require("axios");
const { isValidSongId } = require("../utlis/songId");
const { stemsView, requestStems } = require("../services/stemService");

// Songs being fetched/uploaded right now, keyed by songId. Concurrent plays of the
// same new song share one job instead of downloading and uploading it twice.
const inFlight = new Map();
// Finding a new song's audio gives up after this long, so the player can move on
// to the next song instead of waiting.
const RESOLVE_TIMEOUT_MS = 60 * 1000;
const withTimeout = (promise, ms, message) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });

// Download the audio from the source URL and stream it into Cloudinary.
// (Cloudinary remote-fetch can time out on some CDN URLs.)
const uploadToCloudinary = async (songId, audioUrl) => {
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

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      { resource_type: "video", folder: "songs", public_id: songId, overwrite: true },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    audioResponse.data.on("error", reject);
    uploadStream.on("error", reject);
    audioResponse.data.pipe(uploadStream);
  });
};

// Resolve a playable source URL for a song that isn't cached yet, then upload it
// to Cloudinary in the background. The returned promise resolves as soon as the
// source URL is known, so the client can start playing without waiting for the upload.
const resolveNewSong = (songId) => {
  if (inFlight.has(songId)) return inFlight.get(songId);

  const songUrl = `https://open.spotify.com/track/${songId}`;

  const job = withTimeout(
    Promise.all([fetchSongDetails(songId), fetchSong(songUrl)]),
    RESOLVE_TIMEOUT_MS,
    "Timed out finding the song's audio"
  ).then(
    ([songDetails, { audioUrl, songName }]) => {
      if (!songDetails) throw new Error("Failed to fetch song details");
      if (!audioUrl) throw new Error("Failed to fetch song audio");

      // Background upload: only a permanent Cloudinary URL is ever saved. If the
      // upload fails nothing is stored, so a later play simply tries again.
      uploadToCloudinary(songId, audioUrl)
        .then((result) =>
          Song.findOneAndUpdate(
            { songId },
            {
              songId,
              name: songName || songDetails.name || "Unknown song",
              cloudinaryUrl: result.secure_url,
              songDetails,
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
          )
        )
        .then(() => {
          console.log(`Cached song ${songId} on Cloudinary`);
          // Optionally prepare the AI karaoke track right away (more load on the separator).
          if (process.env.STEMS_AUTO === "true") {
            requestStems(songId).catch((error) => console.log(`Auto stems failed for ${songId}:`, error.message));
          }
        })
        .catch((error) => console.log(`Cloudinary upload failed for ${songId}:`, error.message || error))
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

  if (!isValidSongId(songId)) {
    return res.status(400).json({ error: "Invalid songId" });
  }

  try {
    const existingSong = await Song.findOne({ songId });
    if (existingSong) {
      return res.json({
        songId,
        name: existingSong.name,
        url: existingSong.cloudinaryUrl,
        songDetails: existingSong.songDetails,
        cloudinary: true,
        stems: stemsView(existingSong),
      });
    }

    const { audioUrl, songName, songDetails } = await resolveNewSong(songId);
    return res.json({
      songId,
      name: songName,
      url: audioUrl,
      songDetails,
      cloudinary: false,
      stems: stemsView(null),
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
