import React, { useEffect, useMemo, useRef, useState } from "react";
import ReactPlayer from "react-player";
import { useDispatch, useSelector } from "react-redux";
import Slider from "@mui/material/Slider";
import CircularProgress from "@mui/material/CircularProgress";
import {
  ArrowDownToLine,
  ChevronDown,
  Maximize2,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "react-toastify";
import { clearStartAt, nextSong, playPause, prevSong, queueItemId, queueItemPreview, songFailed, toggleMaximize, setCurrentIndex } from "../redux/slices/playSong";
import { registerPlayer, remoteTogglePlay, reportPosition } from "../sync/playbackSync";
import RemotePlayerBar from "./RemotePlayerBar";
import LyricsPanel from "./LyricsPanel";
import AddToPlaylistMenu from "./AddToPlaylistMenu";
import { prefetchLyrics } from "../hooks/useLyrics";
import { attach, canProcess, detach, ensureAudioContext, getGraph, isWired } from "../audio/vocalReducer";
import { useStems } from "../hooks/useStems";
import { playItem } from "../utils/playback";

const FALLBACK_ART =
  "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?q=80&w=600&auto=format&fit=crop";

const formatTime = (seconds) => {
  if (!seconds || !Number.isFinite(seconds)) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
};

const sliderSx = {
  color: "#fff",
  height: 4,
  padding: "10px 0",
  "& .MuiSlider-thumb": {
    width: 12,
    height: 12,
    opacity: 0,
    transition: "opacity 0.15s",
    "&:hover, &.Mui-focusVisible, &.Mui-active": { boxShadow: "0 0 0 6px rgb(255 255 255 / 16%)" },
  },
  "&:hover .MuiSlider-thumb, & .Mui-active": { opacity: 1 },
  "&:hover .MuiSlider-track": { color: "#1ed760" },
  "& .MuiSlider-rail": { opacity: 0.25 },
};

const IconButton = ({ onClick, label, active, disabled, children, className = "" }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    className={`p-2 rounded-full transition-colors disabled:opacity-30 disabled:cursor-not-allowed ${
      active ? "text-green-500" : "text-neutral-400 hover:text-white"
    } ${className}`}
  >
    {children}
  </button>
);

const MusicPlayer = () => {
  const dispatch = useDispatch();
  const playerRef = useRef(null);

  const currentSong = useSelector((s) => s.playSong.currentSong);
  const pendingSong = useSelector((s) => s.playSong.pendingSong);
  const status = useSelector((s) => s.playSong.status);
  const maximize = useSelector((s) => s.playSong.maximize);
  const currentIndex = useSelector((s) => s.playSong.currentIndex);
  const playlistItems = useSelector((s) => s.playSong.playlist);
  const startAt = useSelector((s) => s.playSong.startAt);
  const remote = useSelector((s) => s.playSong.remote); // another device is playing
  const failure = useSelector((s) => s.playSong.failure);

  const [volume, setVolume] = useState(() => Number(localStorage.getItem("volume") ?? 60));
  const [muted, setMuted] = useState(false);
  const [position, setPosition] = useState(0);
  const [seekValue, setSeekValue] = useState(null); // while dragging the progress bar
  const [duration, setDuration] = useState(0);
  const [repeat, setRepeat] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [karaokeOn, setKaraokeOn] = useState(false);
  const [vocalLevel, setVocalLevel] = useState(() => {
    const saved = localStorage.getItem("vocalLevel");
    return saved !== null && Number.isFinite(Number(saved)) ? Number(saved) : 15;
  });
  const [playerKey, setPlayerKey] = useState(0);

  const loading = status === "loading";
  const isPlaying = status === "playing";
  const remoteMode = !!remote && !loading;

  // While a song is loading, show the clicked song's details right away.
  const details = currentSong?.songDetails;
  const shown = loading && pendingSong
    ? pendingSong
    : {
        title: details?.name || currentSong?.name || "",
        artist: (details?.artists || []).map((a) => a.name).filter(Boolean).join(", "),
        image: details?.album?.images?.[0]?.url,
      };
  const image = shown.image || FALLBACK_ART;

  useEffect(() => {
    setPosition(0);
    setSeekValue(null);
  }, [currentSong?.url]);

  // ---- Queue ----
  const hasNext = !!playlistItems?.length && currentIndex < playlistItems.length - 1;
  const hasPrev = !!playlistItems?.length && currentIndex > 0;

  const handleNext = () => {
    if (!hasNext) return;
    const item = playlistItems[currentIndex + 1];
    if (!queueItemId(item)) return;
    dispatch(nextSong());
    playItem(dispatch, item);
  };

  const handlePrev = () => {
    // Like most players: restart the song if we're more than 3 s in.
    if (position > 3 || !hasPrev) {
      playerRef.current?.seekTo(0, "seconds");
      setPosition(0);
      reportPosition();
      return;
    }
    const item = playlistItems[currentIndex - 1];
    if (!queueItemId(item)) return;
    dispatch(prevSong());
    playItem(dispatch, item);
  };

  const handleEnded = () => {
    if (hasNext) handleNext();
    else if (status === "playing") dispatch(playPause());
  };

  // A song that can't be played (the server couldn't get it, or its audio didn't
  // load) is skipped: the next one in the queue starts instead of the player
  // staying stuck. Up to 5 in a row, so a queue of broken songs can't loop forever.
  const failedInARowRef = useRef(0);
  useEffect(() => {
    if (!failure) return;
    const failedIndex = playlistItems?.findIndex((item) => queueItemId(item) === failure.songId) ?? -1;
    const index = failedIndex >= 0 ? failedIndex : currentIndex;
    const next = playlistItems?.[index + 1];
    failedInARowRef.current += 1;
    if (next && queueItemId(next) && failedInARowRef.current <= 5) {
      const failedTitle = queueItemPreview(playlistItems[index]).title;
      toast.info(`Couldn't play ${failedTitle}. Playing the next song.`, { toastId: `skip-${failure.at}` });
      dispatch(setCurrentIndex(index + 1));
      playItem(dispatch, next);
    } else {
      toast.error(failure.message, { toastId: `fail-${failure.at}` });
    }
  }, [failure]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAudioError = () => {
    if (!loading && currentSong?.songId) dispatch(songFailed({ songId: currentSong.songId }));
  };

  // Have the next song's lyrics ready before it starts.
  useEffect(() => {
    const nextId = queueItemId(playlistItems?.[currentIndex + 1]);
    if (nextId) prefetchLyrics(nextId);
  }, [playlistItems, currentIndex]);

  // ---- Seeking / volume ----
  const getTimeSec = () => playerRef.current?.getCurrentTime?.() || 0;
  const seekToSeconds = (sec) => {
    setPosition(sec);
    playerRef.current?.seekTo(sec, "seconds");
    reportPosition(); // the user's other devices follow along
  };
  const commitSeek = (_, value) => {
    seekToSeconds(value);
    setSeekValue(null);
  };
  const changeVolume = (_, value) => {
    setVolume(value);
    setMuted(value === 0);
    localStorage.setItem("volume", String(value));
  };
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

  const handleDownload = () => {
    if (!currentSong?.url) return;
    const link = document.createElement("a");
    link.href = currentSong.url;
    link.setAttribute("download", shown.title || "song.mp3");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleToggleLyrics = () => {
    const next = !showLyrics;
    setShowLyrics(next);
    if (next && !maximize) dispatch(toggleMaximize());
  };

  // Space bar = play/pause (unless typing in a field).
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== "Space" || e.repeat) return;
      const tag = e.target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || e.target?.isContentEditable) return;
      if (remoteMode) {
        e.preventDefault();
        remoteTogglePlay();
        return;
      }
      if (!currentSong) return;
      e.preventDefault();
      dispatch(playPause());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [currentSong, remoteMode, dispatch]);

  // ---- Karaoke ----
  // Best: the AI instrumental (Demucs on the server, see hooks/useStems.js); turning
  // Karaoke on switches playback to it. Until it's ready (or if it failed) the
  // browser vocal reducer (audio/vocalReducer.js) turns the vocals down instead.
  const songUrl = currentSong?.url || "";
  const songId = currentSong?.songId;
  const { stems, requestStems } = useStems(songId, currentSong?.stems);
  const aiReady = stems.status === "ready" && !!stems.instrumentalUrl;
  const useInstrumental = karaokeOn && aiReady;
  const playUrl = useInstrumental ? stems.instrumentalUrl : songUrl;
  const processable = canProcess(playUrl);

  // With Karaoke on, ask the server for the AI instrumental of each song that
  // doesn't have one yet (a failed one is only retried when Karaoke is toggled).
  useEffect(() => {
    if (karaokeOn && songId && stems.status === "none") requestStems();
    // requestStems is a new function each render; adding it would re-send the request
    // on every render (e.g. after a 409 for a song not on Cloudinary yet).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [karaokeOn, songId, stems.status]);

  // Switching between the original and the instrumental keeps the place in the song.
  const positionRef = useRef(0);
  positionRef.current = position;
  const pendingSeekRef = useRef(null);
  const prevPlayRef = useRef({ songId: null, url: "" });
  useEffect(() => {
    const prev = prevPlayRef.current;
    if (prev.songId && prev.songId === songId && prev.url && prev.url !== playUrl) {
      pendingSeekRef.current = positionRef.current;
    }
    prevPlayRef.current = { songId, url: playUrl };
  }, [playUrl, songId]);
  const readyUrlRef = useRef(""); // the URL the audio element has loaded
  const handleReady = () => {
    readyUrlRef.current = playUrl;
    failedInARowRef.current = 0; // this one loaded fine
    if (pendingSeekRef.current === null) return;
    playerRef.current?.seekTo(pendingSeekRef.current, "seconds");
    pendingSeekRef.current = null;
  };

  // Continue part way in (taking over a song from another device).
  useEffect(() => {
    if (startAt === null || loading || !playUrl) return;
    setPosition(startAt);
    if (readyUrlRef.current === playUrl) playerRef.current?.seekTo(startAt, "seconds");
    else pendingSeekRef.current = startAt; // seek once the new audio is ready
    dispatch(clearStartAt());
  }, [startAt, loading, playUrl, dispatch]);

  // Let the playback sync read and move the position (sync/playbackSync.js).
  const durationRef = useRef(0);
  durationRef.current = duration;
  useEffect(
    () =>
      registerPlayer({
        getPosition: () => playerRef.current?.getCurrentTime?.() ?? positionRef.current,
        getDuration: () => durationRef.current,
        seek: (sec) => {
          setPosition(sec);
          playerRef.current?.seekTo(sec, "seconds");
        },
      }),
    []
  );

  const getMediaElement = () => {
    const el = playerRef.current?.getInternalPlayer?.();
    return el instanceof HTMLMediaElement ? el : null;
  };

  // Only CORS-enabled audio (Cloudinary) can be processed; the browser would
  // play anything else silently once it runs through the audio graph.
  const playerConfig = useMemo(
    () => ({ file: { forceAudio: true, attributes: processable ? { crossOrigin: "anonymous" } : {} } }),
    [processable]
  );

  // A song that can't be processed must not reuse an audio element that is
  // already routed through the vocal reducer, so give it a fresh element.
  useEffect(() => {
    const el = getMediaElement();
    if (el && isWired(el) && !processable) {
      detach(el);
      setPlayerKey((k) => k + 1);
    }
  }, [playUrl]);

  // Apply the karaoke switch and vocal level to the current audio element.
  // Playing the AI instrumental needs no extra processing.
  useEffect(() => {
    if (!playUrl) return undefined;
    let timer;
    let tries = 0;
    const apply = () => {
      const el = getMediaElement();
      if (!el) {
        if (tries++ < 25) timer = setTimeout(apply, 200); // player still mounting
        return;
      }
      if (karaokeOn && processable && !useInstrumental) {
        const graph = attach(el);
        graph?.setVocalLevel(vocalLevel / 100);
        graph?.setEnabled(true);
      } else {
        getGraph(el)?.setEnabled(false);
      }
    };
    apply();
    return () => clearTimeout(timer);
  }, [karaokeOn, vocalLevel, playUrl, processable, useInstrumental, playerKey]);

  const handleToggleKaraoke = () => {
    ensureAudioContext(); // must start inside the click (browser autoplay rules)
    const next = !karaokeOn;
    setKaraokeOn(next);
    // Turning it on again retries a failed AI separation (the server limits retries).
    if (next && stems.status === "failed" && stems.retryable) requestStems();
  };
  const handleVocalLevel = (level) => {
    setVocalLevel(level);
    localStorage.setItem("vocalLevel", String(level));
  };

  // Nothing played yet (here or on another device): no player at all.
  if (!currentSong && !pendingSong && !remoteMode) return null;

  const shownPosition = seekValue ?? position;
  const progressPercent = duration ? Math.min(100, (shownPosition / duration) * 100) : 0;

  const playButton = (size) => (
    <button
      onClick={() => dispatch(playPause())}
      disabled={loading || !currentSong}
      aria-label={isPlaying ? "Pause" : "Play"}
      className={`${size} rounded-full bg-white flex items-center justify-center hover:scale-105 active:scale-95 transition-transform disabled:hover:scale-100`}
    >
      {loading ? (
        <CircularProgress size={18} thickness={5} sx={{ color: "black" }} />
      ) : isPlaying ? (
        <Pause className="h-5 w-5 text-black" fill="black" />
      ) : (
        <Play className="h-5 w-5 text-black ml-0.5" fill="black" />
      )}
    </button>
  );

  const progressBar = (
    <div className="w-full flex items-center gap-3">
      <span className="text-[11px] tabular-nums text-neutral-400 w-10 text-right">{formatTime(shownPosition)}</span>
      <Slider
        aria-label="Song position"
        size="small"
        value={shownPosition}
        min={0}
        step={1}
        max={duration || 1}
        disabled={loading || !duration}
        onChange={(_, v) => setSeekValue(v)}
        onChangeCommitted={commitSeek}
        sx={sliderSx}
      />
      <span className="text-[11px] tabular-nums text-neutral-400 w-10">{formatTime(duration)}</span>
    </div>
  );

  const transport = (
    <div className="flex items-center gap-2 md:gap-4">
      <IconButton onClick={handlePrev} label="Previous" disabled={loading}>
        <SkipBack className="h-5 w-5" fill="currentColor" />
      </IconButton>
      {playButton("w-10 h-10")}
      <IconButton onClick={handleNext} label="Next" disabled={!hasNext}>
        <SkipForward className="h-5 w-5" fill="currentColor" />
      </IconButton>
      <IconButton onClick={() => setRepeat((r) => !r)} label={repeat ? "Repeat: on" : "Repeat: off"} active={repeat}>
        {repeat ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
      </IconButton>
    </div>
  );

  const volumeControl = (
    <div className="flex items-center gap-1">
      <IconButton onClick={() => setMuted((m) => !m)} label={muted ? "Unmute" : "Mute"}>
        <VolumeIcon className="h-5 w-5" />
      </IconButton>
      <Slider
        aria-label="Volume"
        size="small"
        value={muted ? 0 : volume}
        onChange={changeVolume}
        sx={{ ...sliderSx, width: 100 }}
      />
    </div>
  );

  const songInfo = (big) => (
    <div className="min-w-0">
      <div className={`truncate font-semibold text-white ${big ? "text-2xl md:text-3xl" : "text-sm"}`}>
        {shown.title || "Loading song…"}
      </div>
      <div className={`truncate text-neutral-400 ${big ? "text-base mt-1" : "text-xs"}`}>
        {loading ? <span className="text-green-500">Loading…</span> : shown.artist}
      </div>
    </div>
  );

  const addButton = !loading && currentSong?.songId && (
    <AddToPlaylistMenu songId={currentSong.songId} songDetails={currentSong.songDetails} />
  );

  return (
    <>
      {/* ---------- Another device is playing ---------- */}
      {remoteMode && <RemotePlayerBar />}

      {/* ---------- Full-screen player ---------- */}
      {!remoteMode && maximize && (
        <div className="fixed inset-0 z-[55] flex flex-col bg-neutral-950 text-white overflow-hidden">
          <img src={image} alt="" aria-hidden className="absolute inset-0 w-full h-full object-cover scale-125 blur-3xl opacity-40" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/60 to-black" />

          <div className="relative flex items-center justify-between p-4">
            <IconButton onClick={() => dispatch(toggleMaximize())} label="Close full screen">
              <ChevronDown className="h-7 w-7" />
            </IconButton>
            <span className="text-xs uppercase tracking-[0.2em] text-neutral-300">Now playing</span>
            <IconButton onClick={handleToggleLyrics} label="Lyrics" active={showLyrics}>
              <Mic2 className="h-5 w-5" />
            </IconButton>
          </div>

          <div className="relative flex-1 min-h-0 flex items-center justify-center px-6">
            {showLyrics ? (
              <div className="w-full max-w-3xl h-full">
                <LyricsPanel
                  songId={currentSong?.songId}
                  getTimeSec={getTimeSec}
                  onSeek={seekToSeconds}
                  vocal={{
                    available: processable || aiReady,
                    aiStatus: stems.status,
                    aiActive: useInstrumental,
                    enabled: karaokeOn,
                    level: vocalLevel,
                    onToggle: handleToggleKaraoke,
                    onLevel: handleVocalLevel,
                  }}
                />
              </div>
            ) : (
              <div className="relative">
                <img
                  src={image}
                  alt={shown.title}
                  className={`w-[min(70vw,55vh)] aspect-square object-cover rounded-xl shadow-2xl transition-opacity ${loading ? "opacity-60" : ""}`}
                />
                {loading && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <CircularProgress sx={{ color: "white" }} />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="relative w-full max-w-3xl mx-auto px-6 pb-8 pt-4 flex flex-col gap-3">
            <div className="flex items-end justify-between gap-4">
              {songInfo(true)}
              {addButton}
            </div>
            {progressBar}
            <div className="flex items-center justify-between">
              <div className="hidden md:block w-40">{volumeControl}</div>
              {transport}
              <div className="hidden md:flex w-40 justify-end">
                <IconButton onClick={handleDownload} label="Download" disabled={!currentSong?.url}>
                  <ArrowDownToLine className="h-5 w-5" />
                </IconButton>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Bottom bar ---------- */}
      {!remoteMode && !maximize && (
        <div className="relative w-full bg-neutral-950 border-t border-neutral-800 text-white animate-[slideUp_0.25s_ease-out]">
          {/* thin progress line on small screens */}
          <div className="md:hidden h-0.5 bg-neutral-800">
            <div className="h-full bg-green-500 transition-[width] duration-200" style={{ width: `${progressPercent}%` }} />
          </div>

          <div className="flex md:grid md:grid-cols-[1fr_minmax(0,2fr)_1fr] items-center gap-3 px-3 md:px-4 py-2 md:py-3">
            {/* Song */}
            <div className="flex items-center gap-3 min-w-0 flex-1 md:flex-none">
              <button
                onClick={() => dispatch(toggleMaximize())}
                className="relative shrink-0"
                aria-label="Open full screen player"
              >
                <img src={image} alt="" className={`w-12 h-12 md:w-14 md:h-14 rounded-md object-cover ${loading ? "opacity-50" : ""}`} />
                {loading && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <CircularProgress size={20} sx={{ color: "white" }} />
                  </span>
                )}
              </button>
              <button className="min-w-0 text-left" onClick={() => dispatch(toggleMaximize())}>
                {songInfo(false)}
              </button>
              <div className="hidden md:block">{addButton}</div>
            </div>

            {/* Controls (desktop) */}
            <div className="hidden md:flex flex-col items-center gap-1 min-w-0">
              {transport}
              {progressBar}
            </div>

            {/* Right side */}
            <div className="hidden md:flex items-center justify-end gap-1">
              <IconButton onClick={handleToggleLyrics} label="Lyrics & karaoke" active={showLyrics}>
                <Mic2 className="h-5 w-5" />
              </IconButton>
              <IconButton onClick={handleDownload} label="Download" disabled={!currentSong?.url}>
                <ArrowDownToLine className="h-5 w-5" />
              </IconButton>
              {volumeControl}
              <IconButton onClick={() => dispatch(toggleMaximize())} label="Full screen">
                <Maximize2 className="h-5 w-5" />
              </IconButton>
            </div>

            {/* Controls (mobile) */}
            <div className="flex md:hidden items-center gap-1">
              <IconButton onClick={handleToggleLyrics} label="Lyrics" active={showLyrics}>
                <Mic2 className="h-5 w-5" />
              </IconButton>
              {playButton("w-10 h-10")}
              <IconButton onClick={handleNext} label="Next" disabled={!hasNext}>
                <SkipForward className="h-5 w-5" fill="currentColor" />
              </IconButton>
            </div>
          </div>
        </div>
      )}

      {/* The audio element stays mounted between songs */}
      <div className="hidden">
        <ReactPlayer
          key={playerKey}
          ref={playerRef}
          config={playerConfig}
          url={playUrl}
          playing={isPlaying}
          loop={repeat}
          width="0"
          height="0"
          volume={volume / 100}
          muted={muted}
          progressInterval={250}
          onProgress={({ playedSeconds }) => seekValue === null && setPosition(playedSeconds)}
          onDuration={setDuration}
          onReady={handleReady}
          onEnded={handleEnded}
          onError={handleAudioError}
        />
      </div>
    </>
  );
};

export default MusicPlayer;
