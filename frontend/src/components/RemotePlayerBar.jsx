import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { MonitorSpeaker, Pause, Play } from "lucide-react";
import { playHere, remotePosition, remoteTogglePlay } from "../sync/playbackSync";

const FALLBACK_ART =
  "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?q=80&w=600&auto=format&fit=crop";

const formatTime = (seconds) => {
  if (!seconds || !Number.isFinite(seconds)) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
};

// Shown instead of the player while another of the user's devices is playing,
// like Spotify's "Listening on ..." bar. Play/pause control that device;
// "Play here" moves the song to this browser.
const RemotePlayerBar = () => {
  const remote = useSelector((s) => s.playSong.remote);
  const playing = !!remote?.isPlaying && !remote?.thisDevice;
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [playing]);

  if (!remote) return null;

  const position = remotePosition(remote, Math.max(now, remote.receivedAt));
  const percent = remote.durationSec ? Math.min(100, (position / remote.durationSec) * 100) : 0;
  const label = remote.thisDevice
    ? "Continue where you left off"
    : remote.live
      ? `${playing ? "Playing" : "Paused"} on ${remote.deviceName}`
      : `Last played on ${remote.deviceName}`;
  const showPlayHere = !remote.thisDevice;

  return (
    <div className="relative w-full bg-neutral-950 border-t border-neutral-800 text-white animate-[slideUp_0.25s_ease-out]">
      <div className="h-0.5 bg-neutral-800">
        <div className="h-full bg-green-500 transition-[width] duration-1000 ease-linear" style={{ width: `${percent}%` }} />
      </div>

      <div className="flex items-center gap-3 px-3 md:px-4 py-2 md:py-3">
        <img
          src={remote.image || FALLBACK_ART}
          alt=""
          className="w-12 h-12 md:w-14 md:h-14 rounded-md object-cover shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold text-sm">{remote.title || "Unknown song"}</div>
          <div className="truncate text-xs text-neutral-400">{remote.artist}</div>
        </div>

        <span className="hidden sm:block text-[11px] tabular-nums text-neutral-400">
          {formatTime(position)} / {formatTime(remote.durationSec)}
        </span>

        <button
          onClick={remoteTogglePlay}
          aria-label={playing ? `Pause on ${remote.deviceName}` : "Play"}
          title={playing ? `Pause on ${remote.deviceName}` : "Play"}
          className="w-10 h-10 shrink-0 rounded-full bg-white flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
        >
          {playing ? (
            <Pause className="h-5 w-5 text-black" fill="black" />
          ) : (
            <Play className="h-5 w-5 text-black ml-0.5" fill="black" />
          )}
        </button>

        {showPlayHere && (
          <button
            onClick={playHere}
            title="Play on this browser"
            aria-label="Play on this browser"
            className="flex items-center gap-2 shrink-0 rounded-full border border-neutral-600 px-3 py-2 text-xs font-semibold text-neutral-200 hover:border-white hover:text-white transition-colors"
          >
            <MonitorSpeaker className="h-4 w-4" />
            <span className="hidden sm:inline">Play here</span>
          </button>
        )}
      </div>

      <div className="flex items-center gap-2 bg-green-500 text-black text-xs font-semibold px-4 py-1">
        <MonitorSpeaker className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
    </div>
  );
};

export default RemotePlayerBar;
