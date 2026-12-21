// Copy every song that is on Cloudinary but not yet on Cloudflare R2.
// Safe to run again at any time: songs that already have an R2 copy are skipped.
//   npm run backup:r2
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mongoose = require("mongoose");
const Song = require("../models/Song");
const { isR2Configured } = require("../config/r2Config");
const { backupUrlToR2, existsInR2, publicUrl, songKey, extFromContentType } = require("../services/r2Storage");

const CONCURRENCY = 3;

// Cloudinary URLs end in /<public_id>.<format>
const formatFromUrl = (url) => {
  const match = /\.([a-z0-9]{2,5})(?:\?|$)/i.exec(url || "");
  return match ? match[1].toLowerCase() : null;
};

const main = async () => {
  if (!isR2Configured()) {
    console.error("R2 is not configured. Fill in the R2_* keys in backend/.env first.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);

  const songs = await Song.find({
    cloudinaryUrl: { $exists: true, $ne: null },
    $or: [{ r2Url: { $exists: false } }, { r2Url: null }, { r2Url: "" }],
  })
    .select("songId cloudinaryUrl")
    .lean();

  console.log(`${songs.length} song(s) to back up to R2`);
  const counts = { copied: 0, skipped: 0, failed: 0 };
  const failed = [];

  const backupOne = async (song) => {
    const format = formatFromUrl(song.cloudinaryUrl) || extFromContentType();
    const key = songKey(song.songId, format);
    try {
      let result;
      if (await existsInR2(key)) {
        result = { key, url: publicUrl(key) };
        counts.skipped++;
      } else {
        result = await backupUrlToR2(song.songId, song.cloudinaryUrl, format);
        counts.copied++;
      }
      await Song.updateOne(
        { _id: song._id },
        { $set: { r2Key: result.key, r2Url: result.url, backedUpAt: new Date() } }
      );
      console.log(`✔ ${song.songId}`);
    } catch (error) {
      counts.failed++;
      failed.push(song.songId);
      console.log(`✘ ${song.songId}: ${error.message || error}`);
    }
  };

  // Simple worker pool.
  let next = 0;
  const worker = async () => {
    while (next < songs.length) await backupOne(songs[next++]);
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, songs.length) }, worker));

  console.log(
    `Done. Copied: ${counts.copied}, already in R2: ${counts.skipped}, failed: ${counts.failed}`
  );
  if (failed.length) console.log(`Failed: ${failed.join(", ")} (run again to retry)`);

  await mongoose.disconnect();
  process.exit(counts.failed ? 1 : 0);
};

main().catch(async (error) => {
  console.error("Backup failed:", error.message || error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
