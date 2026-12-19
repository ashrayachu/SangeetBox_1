import { useEffect, useRef, useState } from "react";
import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL;

// songId -> Promise<{ synced, lines, plain } | null>, kept for the session.
const cache = new Map();

export function loadLyrics(songId) {
  if (!songId) return Promise.resolve(null);
  if (!cache.has(songId)) {
    const request = axios
      .get(`${API_URL}/api/lyrics/${songId}`)
      .then((res) => res.data)
      .catch((error) => {
        if (error.response?.status === 404) return null; // no lyrics: remember that
        cache.delete(songId); // network/server error: allow a retry later
        throw error;
      });
    cache.set(songId, request);
  }
  return cache.get(songId);
}

// Call while a song plays so the next one's lyrics are ready when it starts.
export const prefetchLyrics = (songId) => loadLyrics(songId).catch(() => {});

export function useLyrics(songId) {
  const [state, setState] = useState({ loading: !!songId, lyrics: null, error: null });

  useEffect(() => {
    let active = true;
    setState({ loading: !!songId, lyrics: null, error: null });
    loadLyrics(songId)
      .then((lyrics) => active && setState({ loading: false, lyrics, error: null }))
      .catch(() => active && setState({ loading: false, lyrics: null, error: "Couldn't load lyrics" }));
    return () => {
      active = false;
    };
  }, [songId]);

  return state;
}

// Last index whose start time is <= ms, or -1 before the first line.
export function findActiveLine(lines, ms) {
  let lo = 0;
  let hi = lines.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].t <= ms) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

// Reads the audio clock every animation frame (not the 1 s onProgress callback),
// and re-renders only when the active line changes.
export function useLyricsClock(lines, getTimeSec, offsetMs = 0) {
  const [activeIndex, setActiveIndex] = useState(-1);
  const getTimeRef = useRef(getTimeSec);
  getTimeRef.current = getTimeSec;

  useEffect(() => {
    if (!lines?.length) {
      setActiveIndex(-1);
      return undefined;
    }
    let frame;
    let last = -2;
    const tick = () => {
      const sec = getTimeRef.current?.() || 0;
      const index = findActiveLine(lines, sec * 1000 + offsetMs);
      if (index !== last) {
        last = index;
        setActiveIndex(index);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lines, offsetMs]);

  return activeIndex;
}

// Per-song timing correction, remembered in localStorage.
export function useLyricsOffset(songId) {
  const key = `lyricsOffset:${songId}`;
  const [offsetMs, setOffsetMs] = useState(0);

  useEffect(() => {
    setOffsetMs(Number(localStorage.getItem(key)) || 0);
  }, [key]);

  const changeOffset = (deltaMs) => {
    setOffsetMs((prev) => {
      const next = prev + deltaMs;
      if (next) localStorage.setItem(key, String(next));
      else localStorage.removeItem(key);
      return next;
    });
  };

  return [offsetMs, changeOffset];
}

// Which version of non-English lyrics to show: "roman" (English letters such as
// Manglish/Hinglish, the default) or "original" (the song's own script).
export function useLyricsScriptPref() {
  const [pref, setPref] = useState(() => localStorage.getItem("lyricsScript") || "roman");
  const change = (value) => {
    localStorage.setItem("lyricsScript", value);
    setPref(value);
  };
  return [pref, change];
}

// Button labels for the two versions of the lyrics.
const SCRIPT_LABELS = {
  malayalam: ["Manglish", "മലയാളം"],
  devanagari: ["Hinglish", "हिन्दी"],
  tamil: ["Tanglish", "தமிழ்"],
  telugu: ["Tenglish", "తెలుగు"],
  kannada: ["Kanglish", "ಕನ್ನಡ"],
  bengali: ["English letters", "বাংলা"],
  gurmukhi: ["English letters", "ਪੰਜਾਬੀ"],
  gujarati: ["English letters", "ગુજરાતી"],
  oriya: ["English letters", "ଓଡ଼ିଆ"],
  korean: ["Romanized", "한국어"],
};
export const scriptLabels = (script) => SCRIPT_LABELS[script] || ["English letters", "Original"];
