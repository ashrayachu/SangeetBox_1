const axios = require("axios");

const lrclib = axios.create({
  baseURL: "https://lrclib.net/api",
  timeout: 10000,
  headers: { "User-Agent": "SangeetBox/1.0" },
  validateStatus: (s) => (s >= 200 && s < 300) || s === 404,
});

// "[01:23.45] text" -> [{ t: 83450, text }]. A line can carry several time tags
// ("[00:10.00][01:10.00] chorus"); tags like [ar:...] are skipped.
const TAG = /\[(\d+):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

const parseLrc = (lrc) => {
  const lines = [];
  for (const raw of String(lrc || "").split(/\r?\n/)) {
    const times = [];
    let match;
    let lastIndex = 0;
    TAG.lastIndex = 0;
    while ((match = TAG.exec(raw)) && match.index === lastIndex) {
      const [, mm, ss, frac = "0"] = match;
      const ms = Number(frac.padEnd(3, "0").slice(0, 3));
      times.push(Number(mm) * 60000 + Number(ss) * 1000 + ms);
      lastIndex = TAG.lastIndex;
    }
    if (!times.length) continue;
    const text = raw.slice(lastIndex).trim();
    for (const t of times) lines.push({ t, text });
  }
  return lines.sort((a, b) => a.t - b.t);
};

const toResult = (record) => {
  if (!record) return null;
  const lines = parseLrc(record.syncedLyrics);
  if (lines.length) return { synced: true, lines, plain: record.plainLyrics || "" };
  if (record.plainLyrics) return { synced: false, lines: [], plain: record.plainLyrics };
  return null;
};

// Look up lyrics on LRCLIB using the track's Spotify metadata.
// Returns { synced, lines, plain } or null when nothing usable exists.
const fetchLyrics = async ({ name, artist, album, durationSec }) => {
  if (!name || !artist) return null;

  // 1. Exact match (needs the duration; LRCLIB allows about ±2 s).
  if (durationSec) {
    const { status, data } = await lrclib.get("/get", {
      params: { track_name: name, artist_name: artist, album_name: album || undefined, duration: durationSec },
    });
    const exact = status === 200 ? toResult(data) : null;
    if (exact?.synced) return exact;
  }

  // 2. Search, preferring synced lyrics whose length matches this recording.
  const { status, data } = await lrclib.get("/search", {
    params: { track_name: name, artist_name: artist },
  });
  const results = status === 200 && Array.isArray(data) ? data : [];
  const closeEnough = (r) => !durationSec || Math.abs((r.duration || 0) - durationSec) <= 3;
  const pick =
    results.find((r) => r.syncedLyrics && closeEnough(r)) ||
    (!durationSec && results.find((r) => r.syncedLyrics)) ||
    results.find((r) => r.plainLyrics && closeEnough(r));
  return toResult(pick);
};

module.exports = { fetchLyrics, parseLrc };
