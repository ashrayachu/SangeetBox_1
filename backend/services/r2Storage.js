const axios = require("axios");
const { HeadObjectCommand } = require("@aws-sdk/client-s3");
const { Upload } = require("@aws-sdk/lib-storage");
const { r2, isR2Configured } = require("../config/r2Config");

const EXT_BY_TYPE = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/webm": "webm",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/flac": "flac",
};

const extFromContentType = (contentType) =>
  EXT_BY_TYPE[String(contentType || "").split(";")[0].trim().toLowerCase()] || "mp3";

const songKey = (songId, ext) => `songs/${songId}.${ext}`;

const publicUrl = (key) => `${process.env.R2_PUBLIC_URL.replace(/\/+$/, "")}/${key}`;

// Stream any readable into R2 (length need not be known) and return its public URL.
const uploadStreamToR2 = async (key, stream, contentType) => {
  if (!isR2Configured()) throw new Error("R2 is not configured");

  const upload = new Upload({
    client: r2,
    params: {
      Bucket: process.env.R2_BUCKET,
      Key: key,
      Body: stream,
      ContentType: contentType || "audio/mpeg",
      CacheControl: "public, max-age=31536000, immutable",
    },
    queueSize: 2,
    partSize: 5 * 1024 * 1024,
  });

  await upload.done();
  return { key, url: publicUrl(key) };
};

// Download a file (e.g. a song already on Cloudinary) and copy it into R2.
const backupUrlToR2 = async (songId, sourceUrl, format) => {
  const response = await axios.get(sourceUrl, {
    responseType: "stream",
    timeout: 120000,
    maxContentLength: Infinity,
    maxBodyLength: Infinity,
  });
  const contentType = response.headers["content-type"];
  const ext = format || extFromContentType(contentType);
  return uploadStreamToR2(songKey(songId, ext), response.data, contentType);
};

const existsInR2 = async (key) => {
  if (!isR2Configured()) return false;
  try {
    await r2.send(new HeadObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key }));
    return true;
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404 || error.name === "NotFound") return false;
    throw error;
  }
};

module.exports = {
  uploadStreamToR2,
  backupUrlToR2,
  existsInR2,
  extFromContentType,
  songKey,
  publicUrl,
};
