import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import client from "../api/client";

// songId -> Promise<{ synced, lines, plain } | null>, kept for the session.
const cache = new Map();

export function loadLyrics(songId) {
  if (!songId) return Promise.resolve(null);
  if (!cache.has(songId)) {
    const request = client
      .get(`/api/lyrics/${songId}`)
      .then((res) => res.data)
      .catch((error) => {
        if (error?.response?.status === 404) return null; // no lyrics: remember that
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

// Reads the player clock every animation frame (not the 500 ms status update),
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

// Per-song timing correction, remembered in AsyncStorage.
export function useLyricsOffset(songId) {
  const key = `lyricsOffset:${songId}`;
  const [offsetMs, setOffsetMs] = useState(0);

  useEffect(() => {
    let active = true;
    setOffsetMs(0);
    AsyncStorage.getItem(key)
      .then((v) => active && setOffsetMs(Number(v) || 0))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [key]);

  const changeOffset = (deltaMs) => {
    setOffsetMs((prev) => {
      const next = prev + deltaMs;
      (next ? AsyncStorage.setItem(key, String(next)) : AsyncStorage.removeItem(key)).catch(() => {});
      return next;
    });
  };

  return [offsetMs, changeOffset];
}

// Which version of non-English lyrics to show: "roman" (English letters such as
// Manglish/Hinglish, the default) or "original" (the song's own script).
export function useLyricsScriptPref() {
  const [pref, setPref] = useState("roman");
  useEffect(() => {
    AsyncStorage.getItem("lyricsScript")
      .then((v) => v && setPref(v))
      .catch(() => {});
  }, []);
  const change = (value) => {
    setPref(value);
    AsyncStorage.setItem("lyricsScript", value).catch(() => {});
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
