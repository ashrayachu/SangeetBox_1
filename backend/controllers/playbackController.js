const store = require("../services/cacheService");
const { isValidSongId } = require("../utlis/songId");

// Spotify Connect-style playback sync. Each user has one playback state in Redis:
// the song, whether it's playing, where it is, and which device is playing it.
// - The device that plays a song takes over (PUT). Only one device plays at a time;
//   the others see "Playing on <device>" and pause their own audio.
// - While it plays, that device sends its position every few seconds (PATCH).
// - Another device can pause, resume or seek it remotely (PATCH with remote: true).
// - Clients poll GET /api/playback to follow along.
const TTL_SECONDS = 30 * 24 * 60 * 60;
// No update from the playing device for this long = it's gone (closed tab, app
// killed, offline); the song then shows as paused where it was last seen.
const STALE_MS = 35 * 1000;
const MAX_QUEUE = 300;

const stateKey = (userId) => `playback:${userId}`;
// Recently played: the last songs started on any of the user's devices, newest first.
const recentKey = (userId) => `recent:${userId}`;
const MAX_RECENT = 30;
const queueKey = (userId) => `playback:queue:${userId}`;

const str = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");
const seconds = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n < 24 * 60 * 60 ? n : null;
};
const imageUrl = (value) => {
  const url = str(value, 1000);
  return /^https?:\/\//i.test(url) ? url : null;
};
const deviceIdOf = (body) => {
  const id = str(body?.deviceId, 64);
  return /^[\w-]{8,64}$/.test(id) ? id : null;
};

// Where the song is right now, given the last known position.
const positionNow = (state, now) => {
  if (!state.isPlaying) return state.positionSec;
  const pos = state.positionSec + (now - state.positionAt) / 1000;
  return state.durationSec ? Math.min(pos, state.durationSec) : pos;
};

// What clients get. A playing device that stopped reporting counts as paused.
const view = (state, now = Date.now()) => {
  if (!state) return null;
  const live = now - state.lastSeenAt < STALE_MS;
  const isPlaying = state.isPlaying && live;
  // A device that went quiet while playing stopped somewhere after its last report;
  // its last report is the best guess.
  const position = positionNow(state, isPlaying || !state.isPlaying ? now : state.lastSeenAt);
  return {
    version: state.version,
    songId: state.songId,
    title: state.title,
    artist: state.artist,
    image: state.image,
    durationSec: state.durationSec,
    isPlaying,
    positionSec: position,
    deviceId: state.deviceId,
    deviceName: state.deviceName,
    live,
    updatedBy: state.updatedBy,
    queueVersion: state.queueVersion || 0,
    index: state.index ?? -1,
    serverTime: now,
  };
};

// Queue items are stored in one small shape: { songId, title, artist, image }.
// Returns the clean queue and the current index within it.
const cleanQueue = (queue, index) => {
  const items = [];
  let newIndex = -1;
  queue.slice(0, MAX_QUEUE).forEach((item, i) => {
    const songId = str(item?.songId, 64);
    if (!isValidSongId(songId)) return;
    if (i === index) newIndex = items.length;
    items.push({ songId, title: str(item.title, 200), artist: str(item.artist, 200), image: imageUrl(item.image) });
  });
  return { items, index: newIndex };
};

const getPlayback = async (req, res) => {
  const state = await store.get(stateKey(req.user.id));
  const data = view(state);
  if (data && req.query.queue === "1") data.queue = (await store.get(queueKey(req.user.id))) || [];
  return res.json({ success: true, data });
};

// This device starts playing a song (and becomes the device that plays).
const takeOver = async (req, res) => {
  const body = req.body || {};
  const deviceId = deviceIdOf(body);
  const songId = str(body.songId, 64);
  if (!deviceId) return res.status(400).json({ success: false, message: "Invalid deviceId" });
  if (!isValidSongId(songId)) return res.status(400).json({ success: false, message: "Invalid songId" });

  const now = Date.now();
  const previous = await store.get(stateKey(req.user.id));
  const state = {
    version: (previous?.version || 0) + 1,
    songId,
    title: str(body.title, 200),
    artist: str(body.artist, 200),
    image: imageUrl(body.image),
    durationSec: seconds(body.durationSec),
    isPlaying: body.isPlaying !== false,
    positionSec: seconds(body.positionSec) || 0,
    positionAt: now,
    deviceId,
    deviceName: str(body.deviceName, 60) || "Another device",
    lastSeenAt: now,
    updatedBy: deviceId,
    queueVersion: previous?.queueVersion || 0,
    index: previous?.songId === songId ? previous.index ?? -1 : -1,
  };

  if (Array.isArray(body.queue)) {
    const { items, index } = cleanQueue(body.queue, Number(body.index));
    await store.set(queueKey(req.user.id), items, TTL_SECONDS);
    state.queueVersion += 1;
    state.index = index;
  } else if (Number.isInteger(body.index)) {
    state.index = body.index;
  }

  await store.set(stateKey(req.user.id), state, TTL_SECONDS);
  await rememberRecent(req.user.id, state).catch(() => {}); // a failure here never blocks playback
  return res.json({ success: true, data: view(state, now) });
};

const rememberRecent = async (userId, state) => {
  const list = (await store.get(recentKey(userId))) || [];
  const entry = { songId: state.songId, title: state.title, artist: state.artist, image: state.image, playedAt: state.positionAt };
  const next = [entry, ...list.filter((s) => s?.songId && s.songId !== state.songId)].slice(0, MAX_RECENT);
  await store.set(recentKey(userId), next, TTL_SECONDS);
};

// GET /api/playback/recent
const getRecent = async (req, res) => {
  const list = (await store.get(recentKey(req.user.id))) || [];
  return res.json({ success: true, data: list });
};

// Play/pause/seek/position updates. From the playing device they also prove it's
// still there. With remote: true, another device is controlling it.
const update = async (req, res) => {
  const body = req.body || {};
  const deviceId = deviceIdOf(body);
  if (!deviceId) return res.status(400).json({ success: false, message: "Invalid deviceId" });

  const now = Date.now();
  const state = await store.get(stateKey(req.user.id));
  if (!state) return res.status(404).json({ success: false, message: "Nothing is playing" });

  const remote = body.remote === true;
  if (!remote) {
    if (state.deviceId !== deviceId) {
      return res.status(409).json({ success: false, code: "NOT_ACTIVE", message: "Playing on another device", data: view(state, now) });
    }
    // A remote command this device hasn't seen yet wins over its own report.
    if (state.updatedBy !== deviceId && Number(body.baseVersion) !== state.version) {
      return res.status(409).json({ success: false, code: "STALE", message: "Playback changed", data: view(state, now) });
    }
  } else if (now - state.lastSeenAt >= STALE_MS) {
    return res.status(409).json({ success: false, code: "DEVICE_GONE", message: `${state.deviceName} isn't responding`, data: view(state, now) });
  }

  const position = seconds(body.positionSec);
  state.positionSec = position ?? positionNow(state, now);
  state.positionAt = now;
  if (typeof body.isPlaying === "boolean") state.isPlaying = body.isPlaying;
  const duration = seconds(body.durationSec);
  if (duration) state.durationSec = duration;
  if (!remote) {
    state.lastSeenAt = now;
    if (Number.isInteger(body.index)) state.index = body.index;
  }
  state.updatedBy = deviceId;
  state.version += 1;

  await store.set(stateKey(req.user.id), state, TTL_SECONDS);
  return res.json({ success: true, data: view(state, now) });
};

module.exports = { getPlayback, takeOver, update, getRecent };
