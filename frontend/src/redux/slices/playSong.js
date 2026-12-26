import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import client from "../../api/client";
import { logout, sessionChanged } from "./userAuth";

// Queue items come in several shapes (Spotify playlist items, Spotify tracks,
// Cloudinary library rows, our own playlist songs). These read any of them.
export const queueItemId = (item) =>
  item?.songDetails?.id || item?.track?.id || item?.songId || item?.id || null;

export const queueItemPreview = (item) => {
  const t = item?.track || item?.songDetails || item || {};
  const artists = t.artists || item?.artists || [];
  return {
    title: t.name || item?.name || "Loading song…",
    artist: artists.map((a) => (typeof a === "string" ? a : a?.name)).filter(Boolean).join(", "),
    image: t.album?.images?.[0]?.url || item?.image || null,
  };
};

// Resolve a song's audio URL. `preview` ({ title, artist, image }) lets the
// player appear right away, with a loading state, before the server answers.
// `startAt` (seconds) starts it part way in, e.g. when taking over from another device.
export const playSong = createAsyncThunk(
  "player/playSong",
  async ({ songId, songUrl }, { rejectWithValue }) => {
    try {
      const response = await client.post("/api/play", { songId, songUrl }, { timeout: 120000 });
      return response.data;
    } catch (error) {
      // The player shows the message and moves on to the next song (MusicPlayer).
      return rejectWithValue(error.response?.data?.error || "Couldn't play this song.");
    }
  }
);

const initialState = {
  currentSong: null,
  pendingSong: null, // { songId, title, artist, image } while a song is loading
  requestId: null, // only the latest click's response is used
  status: "idle", // 'loading' | 'playing' | 'paused' | 'failed' | 'stopped'
  playlist: [],
  // Which list the queue came from (e.g. "playlist:<id>"), so pages of that list
  // loaded later by scrolling are added to the queue too (syncQueue).
  queueSource: null,
  error: null,
  currentIndex: 0,
  maximize: false,
  startAt: null, // seconds to seek to once the next song loads
  // The song another device of this user is playing (see sync/playbackSync.js):
  // { deviceName, songId, title, artist, image, isPlaying, positionSec, durationSec,
  //   live, receivedAt, thisDevice }. Null while this browser is the one playing.
  remote: null,
  // The last song that couldn't be played: { songId, message, at }. The player
  // reacts to each new one by skipping to the next song in the queue.
  failure: null,
};

const playerSlice = createSlice({
  name: "player",
  initialState,

  reducers: {
    playPause: (state) => {
      if (state.status === "playing") state.status = "paused";
      else if (state.currentSong) state.status = "playing";
    },
    toggleMaximize: (state) => {
      state.maximize = !state.maximize;
    },
    stopSong: (state) => {
      state.status = "stopped";
      state.currentSong = null;
      state.pendingSong = null;
    },
    // Index changes only; the caller dispatches playSong for the new item.
    nextSong: (state) => {
      if (state.currentIndex < state.playlist.length - 1) state.currentIndex += 1;
    },
    prevSong: (state) => {
      if (state.currentIndex > 0) state.currentIndex -= 1;
    },
    clearError: (state) => {
      state.error = null;
      state.status = "idle";
    },
    setCurrentIndex: (state, action) => {
      const index = Number(action.payload);
      if (Number.isInteger(index) && index >= 0) state.currentIndex = index;
    },
    // Explicit pause / resume, used when another device takes over or controls this one.
    pauseLocal: (state) => {
      if (state.status === "playing") state.status = "paused";
    },
    resumeLocal: (state) => {
      if (state.currentSong && state.status === "paused") state.status = "playing";
    },
    setRemote: (state, action) => {
      state.remote = action.payload || null;
    },
    // The audio of the current song didn't load (e.g. a broken Cloudinary file).
    songFailed: (state, action) => {
      const { songId, message } = action.payload || {};
      if (!songId || songId !== state.currentSong?.songId) return;
      state.status = "paused";
      state.failure = { songId, message: message || "Couldn't play this song.", at: Date.now() };
    },
    clearStartAt: (state) => {
      state.startAt = null;
    },
    // Replace the queue (e.g. with one of the user's playlists).
    setPlaylist: (state, action) => {
      state.playlist = Array.isArray(action.payload) ? action.payload : [];
      state.currentIndex = 0;
      state.queueSource = null;
    },
    setQueueSource: (state, action) => {
      state.queueSource = action.payload || null;
    },
    // More of the list the queue came from has loaded: { source, items } (the whole list so far).
    syncQueue: (state, action) => {
      const { source, items } = action.payload || {};
      if (!source || source !== state.queueSource || !Array.isArray(items)) return;
      if (items.length > state.playlist.length) state.playlist = items;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(playSong.pending, (state, action) => {
        const { songId, preview, startAt } = action.meta.arg || {};
        state.status = "loading";
        state.startAt = Number.isFinite(startAt) && startAt > 0 ? startAt : null;
        state.remote = null; // playing here now
        state.error = null;
        state.requestId = action.meta.requestId;
        state.pendingSong = { songId, title: "Loading song…", artist: "", image: null, ...(preview || {}) };
      })
      .addCase(playSong.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.requestId) return; // a newer song was picked
        state.status = "playing";
        state.currentSong = action.payload;
        state.pendingSong = null;
      })
      .addCase(playSong.rejected, (state, action) => {
        if (action.meta.requestId !== state.requestId) return;
        state.status = state.currentSong ? "paused" : "failed";
        state.pendingSong = null;
        state.error = action.payload || "Playback failed";
        state.failure = { songId: action.meta.arg?.songId, message: state.error, at: Date.now() };
      })
      // Logging out (or the session ending) stops playback: with no song the
      // player unmounts, which stops the audio. Any song still loading is ignored.
      .addCase(logout.pending, () => initialState)
      .addCase(sessionChanged, (state, action) => (action.payload ? state : initialState));
  },
});

export const {
  playPause,
  stopSong,
  prevSong,
  nextSong,
  toggleMaximize,
  setPlaylist,
  setCurrentIndex,
  clearError,
  pauseLocal,
  resumeLocal,
  setRemote,
  clearStartAt,
  songFailed,
  setQueueSource,
  syncQueue,
} = playerSlice.actions;
export default playerSlice.reducer;
