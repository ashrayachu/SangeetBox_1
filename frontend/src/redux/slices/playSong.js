import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import { toast } from "react-toastify";
import client from "../../api/client";
import { getPlaylist } from "./getPlaylist";
import { allTracks } from "./allTracks";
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
export const playSong = createAsyncThunk(
  "player/playSong",
  async ({ songId, songUrl }, { rejectWithValue }) => {
    try {
      const response = await client.post("/api/play", { songId, songUrl }, { timeout: 120000 });
      return response.data;
    } catch (error) {
      toast.error(error.response?.data?.error || "Error playing song. Try again later.");
      return rejectWithValue(error.response?.data?.error || "Playback failed");
    }
  }
);

const initialState = {
  currentSong: null,
  pendingSong: null, // { songId, title, artist, image } while a song is loading
  requestId: null, // only the latest click's response is used
  status: "idle", // 'loading' | 'playing' | 'paused' | 'failed' | 'stopped'
  playlist: [],
  error: null,
  currentIndex: 0,
  maximize: false,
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
    // Replace the queue (e.g. with one of the user's playlists).
    setPlaylist: (state, action) => {
      state.playlist = Array.isArray(action.payload) ? action.payload : [];
      state.currentIndex = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(playSong.pending, (state, action) => {
        const { songId, preview } = action.meta.arg || {};
        state.status = "loading";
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
      })
      .addCase(getPlaylist.fulfilled, (state, action) => {
        state.playlist = action.payload?.data?.items || [];
        state.currentIndex = 0;
      })
      .addCase(allTracks.fulfilled, (state, action) => {
        state.playlist = action.payload;
        state.currentIndex = 0;
      })
      // Logging out (or the session ending) stops playback: with no song the
      // player unmounts, which stops the audio. Any song still loading is ignored.
      .addCase(logout.pending, () => initialState)
      .addCase(sessionChanged, (state, action) => (action.payload ? state : initialState));
  },
});

export const { playPause, stopSong, prevSong, nextSong, toggleMaximize, setPlaylist, setCurrentIndex, clearError } =
  playerSlice.actions;
export default playerSlice.reducer;
