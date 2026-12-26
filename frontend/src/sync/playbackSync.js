import client from "../api/client";
import {
  pauseLocal,
  playSong,
  queueItemId,
  queueItemPreview,
  resumeLocal,
  setCurrentIndex,
  setPlaylist,
  setRemote,
} from "../redux/slices/playSong";
import { getDeviceId, getDeviceName } from "./device";

// Spotify Connect-style sync between the user's devices (web tabs and the app),
// through the server's playback state in Redis (backend controllers/playbackController.js).
// - Starting a song here makes this tab the device that plays; the others pause.
// - While another device plays, the player shows "Playing on <device>": play/pause
//   control that device, and "Play here" moves the song (position + queue) to this tab.
// - The device that plays reports its position every few seconds; the others poll,
//   fast only while it matters (each poll is a Redis read on the server).
const POLL_FAST_MS = 3000; // another device is playing: follow its progress closely
const POLL_PLAYING_MS = 5000; // playing here: notice another device taking over
const POLL_IDLE_MS = 15000; // nothing playing anywhere
const HEARTBEAT_MS = 10000;

// MusicPlayer registers how to read and move the audio position.
const NO_PLAYER = { getPosition: () => 0, getDuration: () => 0, seek: () => {} };
let player = NO_PLAYER;
export function registerPlayer(p) {
  player = p;
  return () => {
    if (player === p) player = NO_PLAYER;
  };
}

let store = null;
let deviceId = null;
let active = false; // this tab is the device that plays
let version = 0; // last playback version seen from the server
let appliedVersion = 0; // last remote command applied here
let lastSent = { songId: null, playing: false };
let pendingStartAt = null; // where "Play here" starts the song
// Polls started before this tab took over must not undo the takeover.
let requestSeq = 0;
let takeoverSeq = 0;
let lastHeardAt = 0; // last time the server told us the playback state

const player$ = () => store.getState().playSong;

// Queue items are sent as { songId, title, artist, image } and come back in the
// shape of a Spotify playlist item, which every list and the player can read.
const toServerQueue = (items) =>
  (items || []).map((item) => ({ songId: queueItemId(item), ...queueItemPreview(item) }));
const fromServerQueue = (items) =>
  (items || []).map((q) => ({
    track: {
      id: q.songId,
      name: q.title,
      artists: q.artist ? [{ name: q.artist }] : [],
      album: { images: q.image ? [{ url: q.image }] : [] },
    },
  }));

// Where the other device's song is right now.
export const remotePosition = (remote, now = Date.now()) => {
  if (!remote) return 0;
  const moving = remote.isPlaying && !remote.thisDevice;
  const pos = remote.positionSec + (moving ? (now - remote.receivedAt) / 1000 : 0);
  return remote.durationSec ? Math.min(pos, remote.durationSec) : pos;
};

// Only a server answer carries a view; being offline changes nothing.
const applyErrorView = (error) => {
  const view = error?.response?.data?.data;
  if (view !== undefined) applyView(view);
};

function applyView(view) {
  if (!store) return;
  if (!view) {
    if (player$().remote) store.dispatch(setRemote(null));
    return;
  }
  version = view.version;
  const state = player$();
  const mine = view.deviceId === deviceId;
  const localSongId = state.pendingSong?.songId || state.currentSong?.songId;

  if (mine && active && localSongId === view.songId) {
    if (state.remote) store.dispatch(setRemote(null));
    // Another device paused, resumed or moved this one.
    if (view.updatedBy !== deviceId && view.version > appliedVersion) {
      appliedVersion = view.version;
      if (view.isPlaying && state.status === "paused") store.dispatch(resumeLocal());
      else if (!view.isPlaying && state.status === "playing") store.dispatch(pauseLocal());
      if (Math.abs(view.positionSec - player.getPosition()) > 2) player.seek(view.positionSec);
    }
    return;
  }

  // Another device took over (or this tab played it before a reload).
  if (active) {
    active = false;
    lastSent = { songId: null, playing: false };
    if (state.status === "playing") store.dispatch(pauseLocal());
  }
  if (state.status === "loading") return; // a song is starting here; it takes over once it plays
  store.dispatch(setRemote({ ...view, thisDevice: mine, receivedAt: Date.now() }));
}

const send = (method, body) =>
  client({ method, url: "/api/playback", data: { deviceId, ...body } })
    .then((res) => {
      lastHeardAt = Date.now();
      applyView(res.data?.data);
    })
    .catch(applyErrorView);

function takeOver() {
  const state = player$();
  const song = state.currentSong;
  if (!song?.songId) return;
  const details = song.songDetails || {};
  const positionSec = pendingStartAt ?? player.getPosition();
  pendingStartAt = null;
  active = true;
  takeoverSeq = ++requestSeq;
  lastSent = { songId: song.songId, playing: true };

  const queue = toServerQueue(state.playlist);
  let index = queue[state.currentIndex]?.songId === song.songId ? state.currentIndex : -1;
  if (index < 0) index = queue.findIndex((q) => q.songId === song.songId);

  send("put", {
    deviceName: getDeviceName(),
    songId: song.songId,
    title: details.name || song.name || "",
    artist: (details.artists || []).map((a) => a.name).filter(Boolean).join(", "),
    image: details.album?.images?.[0]?.url || null,
    durationSec: player.getDuration() || (details.duration_ms ? details.duration_ms / 1000 : null),
    isPlaying: true,
    positionSec,
    queue,
    index,
  });
}

// Tell the server where this device is (only while it's the one playing).
export function reportPosition() {
  if (!store || !active) return Promise.resolve();
  return send("patch", {
    isPlaying: player$().status === "playing",
    positionSec: player.getPosition(),
    durationSec: player.getDuration() || undefined,
    baseVersion: version,
  });
}

function onStoreChange() {
  const state = player$();
  if (state.status === "loading") return;
  const playing = state.status === "playing";
  const songId = state.currentSong?.songId;
  if (playing && (!active || songId !== lastSent.songId)) {
    takeOver();
  } else if (active && playing !== lastSent.playing) {
    lastSent.playing = playing;
    reportPosition();
  }
}

// How long to wait between polls right now.
function pollDelay() {
  const state = player$();
  const remote = state.remote;
  if (remote && remote.live && remote.isPlaying && !remote.thisDevice) return POLL_FAST_MS;
  if (active && state.status === "playing") return POLL_PLAYING_MS;
  return POLL_IDLE_MS;
}

function poll() {
  if (!store) return;
  // A hidden tab only keeps checking while it's the one playing (to hear about takeovers).
  if (document.hidden && !(active && player$().status === "playing")) return;
  lastHeardAt = Date.now(); // also spaces out retries while offline
  const seq = ++requestSeq;
  client
    .get("/api/playback")
    .then((res) => seq > takeoverSeq && applyView(res.data?.data))
    .catch(() => {});
}

// Checked every second (no request), so the pace follows what's playing at once.
const pollIfDue = () => store && Date.now() - lastHeardAt >= pollDelay() && poll();

// "Play here": continue the other device's song in this tab, with its queue.
export async function playHere() {
  if (!store) return;
  const remote = player$().remote;
  if (!remote) return;
  const position = remotePosition(remote);
  try {
    const { data } = await client.get("/api/playback", { params: { queue: 1 } });
    const view = data?.data;
    if (view?.songId === remote.songId && view.queue?.[view.index]?.songId === remote.songId) {
      store.dispatch(setPlaylist(fromServerQueue(view.queue)));
      store.dispatch(setCurrentIndex(view.index));
    }
  } catch {
    // play the song without its queue
  }
  pendingStartAt = position;
  store.dispatch(
    playSong({
      songId: remote.songId,
      songUrl: `https://open.spotify.com/track/${remote.songId}`,
      preview: { title: remote.title, artist: remote.artist, image: remote.image },
      startAt: position,
    })
  );
}

// Play/pause while another device plays: controls that device.
export async function remoteTogglePlay() {
  if (!store) return;
  const remote = player$().remote;
  if (!remote) return;
  if (remote.thisDevice || !remote.live) return playHere();
  const isPlaying = !remote.isPlaying;
  const positionSec = remotePosition(remote);
  store.dispatch(setRemote({ ...remote, isPlaying, positionSec, receivedAt: Date.now() })); // feels instant
  try {
    const { data } = await client.patch("/api/playback", { deviceId, remote: true, isPlaying, positionSec });
    applyView(data?.data);
  } catch (error) {
    applyErrorView(error);
    // That device is gone: pressing play continues the song here instead.
    if (error?.response?.data?.code === "DEVICE_GONE" && isPlaying) playHere();
  }
}

// Before logging out: show the song as paused on the other devices.
export async function releasePlayback() {
  if (!store || !active) return;
  active = false;
  await Promise.race([
    client
      .patch("/api/playback", { deviceId, isPlaying: false, positionSec: player.getPosition(), baseVersion: version })
      .catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);
}

// Runs while a user is logged in (see components/PlaybackSync.jsx).
export function startPlaybackSync(reduxStore) {
  store = reduxStore;
  deviceId = getDeviceId();
  active = false;
  version = 0;
  appliedVersion = 0;
  lastSent = { songId: null, playing: false };
  pendingStartAt = null;
  lastHeardAt = 0;

  const unsubscribe = store.subscribe(onStoreChange);
  const pollTimer = setInterval(pollIfDue, 1000);
  const heartbeatTimer = setInterval(() => {
    if (active && player$().status === "playing") reportPosition();
  }, HEARTBEAT_MS);
  const onVisible = () => !document.hidden && poll();
  document.addEventListener("visibilitychange", onVisible);
  onStoreChange(); // a song already playing here takes over
  poll();

  return () => {
    unsubscribe();
    clearInterval(pollTimer);
    clearInterval(heartbeatTimer);
    document.removeEventListener("visibilitychange", onVisible);
    if (store) store.dispatch(setRemote(null));
    store = null;
    active = false;
  };
}
