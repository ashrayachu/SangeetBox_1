import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import Constants, { ExecutionEnvironment } from "expo-constants";
import client from "../api/client";
import { useAuth } from "./AuthContext";
import { prefetchLyrics } from "../hooks/useLyrics";

// Expo Go doesn't include the app's background audio service, so lock screen
// controls can't start there. They work in the APK and in development builds.
const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

const PlayerContext = createContext(null);

// AI karaoke status of the current song (see backend services/stemService.js).
const NO_STEMS = { status: "none", instrumentalUrl: null, retryable: true };
const stemsPending = (status) => status === "queued" || status === "processing";

export function PlayerProvider({ children }) {
  const player = useAudioPlayer(null, { updateInterval: 500 });
  const status = useAudioPlayerStatus(player);
  const [currentSong, setCurrentSong] = useState(null); // { url, songDetails, songId, name }
  const [queue, setQueue] = useState([]); // items with { songId, songUrl, title, image, artist, url?, songDetails? }
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isLoading, setIsLoading] = useState(false);
  // The tapped song's title/artwork, shown in the player while its audio loads.
  const [pendingTrack, setPendingTrack] = useState(null);
  const [appError, setError] = useState(null);
  const lockScreenActiveRef = useRef(false);
  const { user } = useAuth();

  // Karaoke: play the AI instrumental (vocals removed on the server) instead of the
  // original. It stays on across songs; each song's instrumental is requested as needed.
  const [karaokeOn, setKaraokeOn] = useState(false);
  const karaokeRef = useRef(false);
  const [stems, setStems] = useState(NO_STEMS);
  const [stemsError, setStemsError] = useState(null);
  const stemsSongRef = useRef(null); // the songId that `stems` belongs to
  const loadedUrlRef = useRef(null); // the URL the player is currently playing

  // Read playback values straight from the player status instead of copying them
  // into extra state in an effect (that doubled every render and could loop).
  const isPlaying = !!status.playing;
  const positionMs = (status.currentTime || 0) * 1000;
  const durationMs = (status.duration || 0) * 1000;
  const error = appError || status.error || null;

  useEffect(() => {
    setAudioModeAsync({
      allowsRecording: false,
      shouldPlayInBackground: true,
      playsInSilentMode: true,
      // Lock screen controls need exclusive audio focus.
      interruptionMode: "doNotMix",
    }).catch(() => {});
  }, []);

  const loadAndPlayUrl = async (url, data) => {
    loadedUrlRef.current = url;
    player.replace({ uri: url });
    player.play();
    // Show the song in the notification / lock screen. On Android this also keeps
    // playback running in the background (otherwise the OS stops it after ~3 minutes).
    if (isExpoGo) return;
    const details = data?.songDetails || {};
    const metadata = {
      title: details.name || data?.name || "Unknown song",
      artist: (details.artists || []).map((a) => a.name).filter(Boolean).join(", "),
      albumTitle: details.album?.name,
      artworkUrl: details.album?.images?.[0]?.url,
    };
    try {
      if (lockScreenActiveRef.current) {
        player.updateLockScreenMetadata(metadata);
      } else {
        player.setActiveForLockScreen(true, metadata);
        lockScreenActiveRef.current = true;
      }
    } catch (e) {}
  };

  // Songs already resolved through /api/play this session (including prefetched ones),
  // keyed by songId, so playing them again needs no network round trip.
  const resolvedRef = useRef(new Map());
  // Increases on every play request, so a slow response for an older tap can't
  // replace a song the user picked after it.
  const playRequestRef = useRef(0);

  const resolveSong = async ({ songId, songUrl }) => {
    const cached = resolvedRef.current.get(songId);
    // Cloudinary URLs are permanent; a song not yet on Cloudinary gets a temporary
    // source URL, so that one is only reused for a while.
    if (cached && (cached.data.cloudinary || Date.now() - cached.at < 20 * 60 * 1000)) {
      return cached.data;
    }
    // First play of a new song can take a while on the server, so allow longer than the default.
    const res = await client.post("/api/play", { songId, songUrl }, { timeout: 120000 });
    const data = res.data;
    if (!data?.url) throw new Error("No audio URL returned");
    resolvedRef.current.set(songId, { data, at: Date.now() });
    return data;
  };

  // `url` / `songDetails` / `title` are optional: when the caller already knows the
  // audio URL (library songs have their Cloudinary URL), the server isn't asked at all.
  const playTrack = async ({ songId, songUrl, url, songDetails, title, preview, queueItems = null, index = -1 }) => {
    const requestId = ++playRequestRef.current;
    setError(null);
    setIsLoading(true);
    const queueItem = Array.isArray(queueItems) && index >= 0 ? queueItems[index] : null;
    setPendingTrack({
      songId,
      title: preview?.title || title || songDetails?.name || queueItem?.title || "Loading song…",
      artist:
        preview?.artist ||
        queueItem?.artist ||
        (songDetails?.artists || []).map((a) => a.name).filter(Boolean).join(", "),
      image: preview?.image || queueItem?.image || songDetails?.album?.images?.[0]?.url || null,
    });
    // Stop the old song right away so the tap feels immediate.
    if (!url && status.playing) player.pause();
    try {
      if (Array.isArray(queueItems)) {
        setQueue(queueItems);
        setCurrentIndex(index);
      }
      const data = url
        ? { songId, url, songDetails: songDetails || {}, name: title || songDetails?.name }
        : await resolveSong({ songId, songUrl });
      if (requestId !== playRequestRef.current) return;
      const songStems = data.stems || NO_STEMS;
      stemsSongRef.current = songId;
      setStems(songStems);
      setStemsError(null);
      const useInstrumental = karaokeRef.current && songStems.status === "ready" && songStems.instrumentalUrl;
      setCurrentSong(data);
      await loadAndPlayUrl(useInstrumental ? songStems.instrumentalUrl : data.url, data);
    } catch (e) {
      if (requestId !== playRequestRef.current) return;
      const msg = e?.response?.data?.error || e?.response?.data?.message || e?.message || "Failed to play song";
      setError(msg);
    } finally {
      if (requestId === playRequestRef.current) {
        setIsLoading(false);
        setPendingTrack(null);
      }
    }
  };

  const playQueueItem = (item) =>
    playTrack({
      songId: item.songId,
      songUrl: item.songUrl,
      url: item.url,
      songDetails: item.songDetails,
      title: item.title,
      preview: { title: item.title, artist: item.artist, image: item.image },
    });

  // Prefetch: while a song plays, resolve the next one in the queue so auto-play
  // (and the Next button) can start it without waiting for the server.
  useEffect(() => {
    const next = queue[currentIndex + 1];
    if (!next || next.url || !next.songId || resolvedRef.current.has(next.songId)) return;
    resolveSong({ songId: next.songId, songUrl: next.songUrl }).catch(() => {});
  }, [queue, currentIndex]);

  // Lyrics are ready before the next song starts.
  useEffect(() => {
    const nextId = queue[currentIndex + 1]?.songId;
    if (nextId) prefetchLyrics(nextId);
  }, [queue, currentIndex]);

  // The status above only updates every 500 ms. Lyrics read the player's clock
  // directly; if that read isn't available, extrapolate from the last status update.
  const statusAnchorRef = useRef({ sec: 0, at: Date.now(), playing: false });
  statusAnchorRef.current = { sec: status.currentTime || 0, at: Date.now(), playing: !!status.playing };
  const getCurrentTimeSec = useCallback(() => {
    try {
      const sec = player.currentTime;
      if (typeof sec === "number" && !Number.isNaN(sec)) return sec;
    } catch (e) {}
    const { sec, at, playing } = statusAnchorRef.current;
    return playing ? sec + (Date.now() - at) / 1000 : sec;
  }, [player]);

  // Stop everything and forget the queue (used on logout).
  const stopAndReset = () => {
    playRequestRef.current++; // ignore any song still loading
    finishHandledRef.current = true; // don't auto-play the next song
    try {
      player.pause();
      player.replace(null);
    } catch (e) {}
    if (lockScreenActiveRef.current) {
      try {
        player.clearLockScreenControls(); // removes the notification / lock screen controls
      } catch (e) {}
      lockScreenActiveRef.current = false;
    }
    setCurrentSong(null);
    setPendingTrack(null);
    stemsSongRef.current = null;
    loadedUrlRef.current = null;
    setStems(NO_STEMS);
    setQueue([]);
    setCurrentIndex(-1);
    setIsLoading(false);
    setError(null);
  };

  // Logging out (or the session expiring) stops playback.
  const wasLoggedInRef = useRef(!!user);
  useEffect(() => {
    if (wasLoggedInRef.current && !user) stopAndReset();
    wasLoggedInRef.current = !!user;
  }, [user]);

  // ---- Karaoke ----
  // start = true asks the server to separate the song (POST), otherwise just reads the status.
  const loadStems = async (songId, start) => {
    try {
      const res = start ? await client.post(`/api/stems/${songId}`) : await client.get(`/api/stems/${songId}`);
      if (stemsSongRef.current === songId) {
        setStems(res.data);
        setStemsError(null);
      }
    } catch (e) {
      if (start && stemsSongRef.current === songId) {
        setStemsError(e?.response?.data?.error || "AI karaoke isn't available right now");
      }
    }
  };

  // With Karaoke on, request the instrumental for a song that has none yet.
  useEffect(() => {
    const songId = currentSong?.songId;
    if (karaokeOn && songId && stemsSongRef.current === songId && stems.status === "none") loadStems(songId, true);
  }, [karaokeOn, currentSong?.songId, stems.status]);

  // While the server is working on it, check every 5 s.
  useEffect(() => {
    const songId = currentSong?.songId;
    if (!songId || !stemsPending(stems.status)) return undefined;
    const timer = setInterval(() => loadStems(songId, false), 5000);
    return () => clearInterval(timer);
  }, [currentSong?.songId, stems.status]);

  // Switch between the original and the instrumental, keeping the place in the song.
  useEffect(() => {
    if (!currentSong?.url || isLoading) return undefined;
    const instrumental = stems.status === "ready" ? stems.instrumentalUrl : null;
    const wanted = karaokeOn && instrumental ? instrumental : currentSong.url;
    if (!loadedUrlRef.current || wanted === loadedUrlRef.current) return undefined;

    let resumeAt = 0;
    let wasPlaying = false;
    try {
      resumeAt = player.currentTime || 0;
      wasPlaying = !!player.playing;
    } catch (e) {}
    loadedUrlRef.current = wanted;
    player.replace({ uri: wanted });
    if (wasPlaying) player.play();

    // Seek once the new source has loaded (checked every 150 ms, up to ~6 s).
    let tries = 0;
    let timer = null;
    const seekWhenLoaded = () => {
      let loaded = false;
      try {
        loaded = player.isLoaded && player.duration > 0;
      } catch (e) {}
      if (loaded) {
        player.seekTo(resumeAt).catch?.(() => {});
      } else if (tries++ < 40) {
        timer = setTimeout(seekWhenLoaded, 150);
      }
    };
    if (resumeAt > 0.5) timer = setTimeout(seekWhenLoaded, 150);
    return () => clearTimeout(timer);
  }, [karaokeOn, stems.status, stems.instrumentalUrl, currentSong?.url, isLoading]);

  const toggleKaraoke = () => {
    const next = !karaokeRef.current;
    karaokeRef.current = next;
    setKaraokeOn(next);
    setStemsError(null);
    const songId = currentSong?.songId;
    // Turning it on again retries a failed separation (the server limits retries).
    if (next && songId && stems.status === "failed" && stems.retryable) loadStems(songId, true);
  };

  const togglePlayPause = async () => {
    if (!status.isLoaded) return;
    if (status.playing) player.pause();
    else player.play();
  };

  const seekTo = async (ms) => {
    if (!status.isLoaded) return;
    try {
      await player.seekTo(ms / 1000);
    } catch (e) {}
  };

  const playNext = async () => {
    if (!queue.length || currentIndex < 0 || currentIndex >= queue.length - 1) return;
    const nextIndex = currentIndex + 1;
    const item = queue[nextIndex];
    setCurrentIndex(nextIndex);
    await playQueueItem(item);
  };

  const playPrev = async () => {
    if (!queue.length || currentIndex <= 0) return;
    const prevIndex = currentIndex - 1;
    const item = queue[prevIndex];
    setCurrentIndex(prevIndex);
    await playQueueItem(item);
  };

  // Auto-play: when a song finishes, start the next one in the queue.
  // The ref makes sure one "finished" event only advances once.
  const finishHandledRef = useRef(false);
  useEffect(() => {
    if (status.playing) {
      finishHandledRef.current = false;
      return;
    }
    const reachedEnd =
      status.isLoaded && status.duration > 0 && status.currentTime >= status.duration - 0.5;
    if ((status.didJustFinish || reachedEnd) && !finishHandledRef.current) {
      finishHandledRef.current = true;
      playNext();
    }
  }, [status.didJustFinish, status.playing, status.isLoaded, status.currentTime, status.duration]);

  const value = useMemo(
    () => ({
      currentSong,
      pendingTrack,
      queue,
      currentIndex,
      isPlaying,
      isLoading,
      positionMs,
      durationMs,
      error,
      playTrack,
      togglePlayPause,
      seekTo,
      getCurrentTimeSec,
      playNext,
      playPrev,
      setError,
      karaokeOn,
      stems,
      stemsError,
      toggleKaraoke,
    }),
    [
      currentSong,
      pendingTrack,
      queue,
      currentIndex,
      isPlaying,
      isLoading,
      positionMs,
      durationMs,
      error,
      getCurrentTimeSec,
      karaokeOn,
      stems,
      stemsError,
    ]
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  return useContext(PlayerContext);
}
