const mongoose = require("mongoose");
const Playlist = require("../models/Playlist");
const Song = require("../models/Song");
const { fetchSongDetails } = require("../utlis/fetchSongDetails");

const SONG_ID_PATTERN = /^[A-Za-z0-9]{22}$/;
const MAX_PLAYLISTS = 200;
const MAX_SONGS = 1000;

const summary = (p) => ({
  id: String(p._id),
  name: p.name,
  description: p.description,
  songCount: p.songs.length,
  // Cover = the first song's artwork
  image: p.songs.find((s) => s.image)?.image || null,
  updatedAt: p.updatedAt,
});

const full = (p) => ({ ...summary(p), songs: p.songs });

// Load a playlist owned by the logged-in user, or send 404.
const findOwn = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: "Playlist not found" });
    return null;
  }
  const playlist = await Playlist.findOne({ _id: id, owner: req.user.id });
  if (!playlist) res.status(404).json({ message: "Playlist not found" });
  return playlist;
};

const cleanText = (value, max) => String(value ?? "").trim().slice(0, max);

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    console.error("Playlist request failed:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

const listPlaylists = handle(async (req, res) => {
  const playlists = await Playlist.find({ owner: req.user.id }).sort({ updatedAt: -1 });
  res.json(playlists.map(summary));
});

const createPlaylist = handle(async (req, res) => {
  const name = cleanText(req.body?.name, 100);
  if (!name) return res.status(400).json({ message: "Playlist name is required" });
  if ((await Playlist.countDocuments({ owner: req.user.id })) >= MAX_PLAYLISTS) {
    return res.status(400).json({ message: `You can have up to ${MAX_PLAYLISTS} playlists` });
  }
  const playlist = await Playlist.create({
    owner: req.user.id,
    name,
    description: cleanText(req.body?.description, 300),
  });
  res.status(201).json(full(playlist));
});

const getPlaylist = handle(async (req, res) => {
  const playlist = await findOwn(req, res);
  if (playlist) res.json(full(playlist));
});

const updatePlaylist = handle(async (req, res) => {
  const playlist = await findOwn(req, res);
  if (!playlist) return;
  if (req.body?.name !== undefined) {
    const name = cleanText(req.body.name, 100);
    if (!name) return res.status(400).json({ message: "Playlist name is required" });
    playlist.name = name;
  }
  if (req.body?.description !== undefined) playlist.description = cleanText(req.body.description, 300);
  await playlist.save();
  res.json(full(playlist));
});

const deletePlaylist = handle(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Playlist not found" });
  const result = await Playlist.deleteOne({ _id: req.params.id, owner: req.user.id });
  if (!result.deletedCount) return res.status(404).json({ message: "Playlist not found" });
  res.json({ message: "Playlist deleted" });
});

// Song snapshot: prefer what the client sent, then our Song cache, then Spotify.
const songSnapshot = async (songId, details) => {
  let d = details && typeof details === "object" ? details : null;
  if (!d?.name) d = (await Song.findOne({ songId }).lean())?.songDetails || null;
  if (!d?.name) d = await fetchSongDetails(songId).catch(() => null);
  return {
    songId,
    name: cleanText(d?.name || "Unknown song", 200),
    artists: (d?.artists || []).map((a) => cleanText(a?.name ?? a, 100)).filter(Boolean).slice(0, 10),
    album: cleanText(d?.album?.name, 200),
    image: cleanText(d?.album?.images?.[0]?.url, 500),
    durationMs: Number(d?.duration_ms) || 0,
  };
};

const addSong = handle(async (req, res) => {
  const songId = req.body?.songId;
  if (typeof songId !== "string" || !SONG_ID_PATTERN.test(songId)) {
    return res.status(400).json({ message: "Invalid songId" });
  }
  const playlist = await findOwn(req, res);
  if (!playlist) return;
  if (playlist.songs.some((s) => s.songId === songId)) {
    return res.status(409).json({ message: "Song is already in this playlist" });
  }
  if (playlist.songs.length >= MAX_SONGS) {
    return res.status(400).json({ message: `A playlist can have up to ${MAX_SONGS} songs` });
  }
  playlist.songs.push(await songSnapshot(songId, req.body?.songDetails));
  await playlist.save();
  res.status(201).json(full(playlist));
});

const removeSong = handle(async (req, res) => {
  const playlist = await findOwn(req, res);
  if (!playlist) return;
  const before = playlist.songs.length;
  playlist.songs = playlist.songs.filter((s) => s.songId !== req.params.songId);
  if (playlist.songs.length === before) return res.status(404).json({ message: "Song not in playlist" });
  await playlist.save();
  res.json(full(playlist));
});

module.exports = { listPlaylists, createPlaylist, getPlaylist, updatePlaylist, deletePlaylist, addSong, removeSong };
