const Lyrics = require("../models/Lyrics");
const Song = require("../models/Song");
const { fetchLyrics } = require("../utlis/fetchLyrics");
const { fetchSongDetails } = require("../utlis/fetchSongDetails");
const { romanize, detectScript } = require("../utlis/romanize");

// Spotify track IDs are 22 base-62 characters.
const SONG_ID_PATTERN = /^[A-Za-z0-9]{22}$/;
// A cached "no lyrics" answer is retried after this long.
const MISS_RETRY_MS = 7 * 24 * 60 * 60 * 1000;

// Lookups running right now, keyed by songId, so concurrent requests share one.
const inFlight = new Map();

const lookUp = async (songId) => {
  const song = await Song.findOne({ songId }).lean();
  let details = song?.songDetails;
  if (!details?.name || !details?.duration_ms) {
    details = { ...(details || {}), ...(await fetchSongDetails(songId)) };
  }

  const result = await fetchLyrics({
    name: details.name || song?.name,
    artist: details.artists?.[0]?.name,
    album: details.album?.name,
    durationSec: details.duration_ms ? Math.round(details.duration_ms / 1000) : undefined,
  });

  const doc = result
    ? { songId, ...result, notFound: false, fetchedAt: new Date() }
    : { songId, synced: false, lines: [], plain: "", notFound: true, fetchedAt: new Date() };
  await Lyrics.findOneAndUpdate({ songId }, doc, { upsert: true, setDefaultsOnInsert: true });
  return doc;
};

const getLyrics = async (req, res) => {
  const { songId } = req.params;
  if (!SONG_ID_PATTERN.test(songId || "")) {
    return res.status(400).json({ error: "Invalid songId" });
  }

  try {
    let doc = await Lyrics.findOne({ songId }).lean();
    const stale = doc?.notFound && Date.now() - new Date(doc.fetchedAt).getTime() > MISS_RETRY_MS;

    if (!doc || stale) {
      if (!inFlight.has(songId)) {
        inFlight.set(songId, lookUp(songId).finally(() => inFlight.delete(songId)));
      }
      doc = await inFlight.get(songId);
    }

    if (doc.notFound) return res.status(404).json({ error: "No lyrics found" });

    res.set("Cache-Control", "public, max-age=86400");
    // Lyrics in another script also come in English letters (Manglish, Hinglish, ...),
    // line for line with the same timestamps. Computed per request: it's cheap.
    const script = detectScript(doc.plain || (doc.lines || []).map((l) => l.text).join("\n"));
    return res.json({
      songId,
      synced: doc.synced,
      lines: doc.lines,
      plain: doc.plain,
      script,
      romanized: script ? (doc.lines || []).map((l) => ({ t: l.t, text: romanize(l.text) })) : null,
      romanizedPlain: script ? romanize(doc.plain) : null,
    });
  } catch (error) {
    console.log(`Failed to get lyrics for ${songId}:`, error.message || error);
    return res.status(502).json({ error: "Couldn't load lyrics right now." });
  }
};

module.exports = { getLyrics };
