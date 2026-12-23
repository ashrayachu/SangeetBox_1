import React, { useEffect, useRef } from "react";
import Slider from "@mui/material/Slider";
import { useLyrics, useLyricsClock, useLyricsOffset, useLyricsScriptPref, scriptLabels } from "../hooks/useLyrics";

const pill = (active) =>
  `px-3 py-1 rounded-full text-xs font-medium transition-colors ${
    active ? "bg-white text-black" : "bg-neutral-800 text-neutral-300 hover:bg-neutral-700"
  }`;

// Time-synced lyrics for the current song, with karaoke vocal control.
// `getTimeSec` must read the audio element's clock directly; `onSeek(seconds)`
// jumps the player to a line. `vocal` = { available, enabled, level, onToggle, onLevel, aiStatus, aiActive }
// (aiStatus: the AI instrumental's status; aiActive: the instrumental is playing).
function LyricsPanel({ songId, getTimeSec, onSeek, vocal }) {
  const { loading, lyrics, error } = useLyrics(songId);
  const [offsetMs, changeOffset] = useLyricsOffset(songId);
  const [scriptPref, setScriptPref] = useLyricsScriptPref();
  const lines = lyrics?.synced ? lyrics.lines : null;
  const activeIndex = useLyricsClock(lines, getTimeSec, offsetMs);
  const lineRefs = useRef([]);

  const hasRoman = !!lyrics?.script;
  const showRoman = hasRoman && scriptPref === "roman";
  const shownLines = lines && (showRoman && lyrics.romanized ? lyrics.romanized : lines);
  const [romanLabel, originalLabel] = scriptLabels(lyrics?.script);

  useEffect(() => {
    lineRefs.current[Math.max(activeIndex, 0)]?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeIndex]);

  let body;
  if (loading) body = <p className="text-neutral-400 text-center mt-10">Loading lyrics…</p>;
  else if (error) body = <p className="text-neutral-400 text-center mt-10">{error}</p>;
  else if (!lyrics) body = <p className="text-neutral-400 text-center mt-10">No lyrics available for this song</p>;
  else if (!shownLines) {
    body = (
      <div className="flex-1 overflow-y-auto whitespace-pre-line text-center text-lg text-neutral-300 px-4">
        <p className="text-xs text-neutral-500 mb-4">Synced lyrics aren&apos;t available, showing plain lyrics</p>
        {showRoman ? lyrics.romanizedPlain : lyrics.plain}
      </div>
    );
  } else {
    body = (
      <div className="flex-1 overflow-y-auto px-4 py-[25vh] text-center">
        {shownLines.map((line, i) => (
          <p
            key={`${line.t}-${i}`}
            ref={(el) => (lineRefs.current[i] = el)}
            onClick={() => onSeek?.(Math.max(0, (line.t - offsetMs) / 1000))}
            className={`cursor-pointer py-2 transition-all duration-200 ${
              i === activeIndex
                ? "text-white text-2xl md:text-3xl font-bold"
                : i < activeIndex
                ? "text-neutral-500 text-xl md:text-2xl"
                : "text-neutral-400 text-xl md:text-2xl"
            }`}
          >
            {line.text || "♪"}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div className="relative h-full w-full flex flex-col">
      {hasRoman && (
        <div className="flex justify-center gap-2 pb-2">
          <button className={pill(showRoman)} onClick={() => setScriptPref("roman")}>
            {romanLabel}
          </button>
          <button className={pill(!showRoman)} onClick={() => setScriptPref("original")}>
            {originalLabel}
          </button>
        </div>
      )}

      {body}

      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-neutral-400 py-2">
        {vocal && (
          <div className="flex items-center gap-3">
            <button
              className={pill(vocal.enabled && vocal.available)}
              onClick={vocal.onToggle}
              disabled={!vocal.available}
              title={vocal.available ? "Turn the singer's voice down" : undefined}
            >
              Karaoke {vocal.enabled && vocal.available ? "on" : "off"}
            </button>
            {/* AI instrumental playing: the vocals are already removed, no slider needed */}
            {vocal.enabled && vocal.aiActive && <span className="text-green-500">AI vocals removed</span>}
            {vocal.enabled && (vocal.aiStatus === "queued" || vocal.aiStatus === "processing") && (
              <span className="text-green-500 animate-pulse">Preparing AI karaoke…</span>
            )}
            {vocal.available && vocal.enabled && !vocal.aiActive && (
              <>
                <span>Vocals</span>
                <Slider
                  size="small"
                  aria-label="Vocal volume"
                  value={vocal.level}
                  onChange={(_, v) => vocal.onLevel(v)}
                  min={0}
                  max={100}
                  sx={{ color: "white", width: 110 }}
                />
                <span className="w-8">{vocal.level}%</span>
              </>
            )}
            {!vocal.available && <span>Vocal control works after this song&apos;s first play</span>}
          </div>
        )}
        {lines && (
          <div className="flex items-center gap-3">
            <span>Sync</span>
            <button className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700" onClick={() => changeOffset(-250)}>
              −0.25s
            </button>
            <span className="w-12 text-center">{(offsetMs / 1000).toFixed(2)}s</span>
            <button className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700" onClick={() => changeOffset(250)}>
              +0.25s
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default LyricsPanel;
