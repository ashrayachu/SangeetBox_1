// Spotify track IDs are 22 base-62 characters. Used to validate every songId
// that comes from a client.
const SONG_ID_PATTERN = /^[A-Za-z0-9]{22}$/;

const isValidSongId = (value) => typeof value === "string" && SONG_ID_PATTERN.test(value);

module.exports = { SONG_ID_PATTERN, isValidSongId };
