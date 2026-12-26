// Small JSON store: Redis when REDIS_URL is set, otherwise an in-process Map.
// Used for cached playlists, login sessions and each user's playback state.
// Any Redis error falls back to the in-memory store, so a Redis outage never
// breaks the API (sessions created during an outage last until the next restart).
const { createClient } = require("redis");
require("dotenv").config();

const memory = new Map(); // key -> { value, expiresAt }
let client = null;
let connecting = null;

const getClient = async () => {
  if (!process.env.REDIS_URL) return null;
  if (client?.isReady) return client;
  if (!connecting) {
    const c = createClient({
      url: process.env.REDIS_URL,
      socket: { reconnectStrategy: (retries) => Math.min(retries * 500, 5000) },
    });
    c.on("error", (err) => console.error("Redis error:", err.message));
    connecting = c
      .connect()
      .then(() => {
        client = c;
        console.log("Redis connected");
        return c;
      })
      .catch((err) => {
        console.error("Redis connect failed, using in-memory cache:", err.message);
        connecting = null;
        return null;
      });
  }
  return connecting;
};

const get = async (key) => {
  try {
    const redis = await getClient();
    if (redis) {
      const raw = await redis.get(key);
      return raw ? JSON.parse(raw) : null;
    }
  } catch (err) {
    console.error("Redis get failed:", err.message);
  }
  const entry = memory.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memory.delete(key);
    return null;
  }
  return entry.value;
};

const set = async (key, value, ttlSeconds) => {
  try {
    const redis = await getClient();
    if (redis) {
      await redis.set(key, JSON.stringify(value), { EX: ttlSeconds });
      return;
    }
  } catch (err) {
    console.error("Redis set failed:", err.message);
  }
  memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
};

const del = async (key) => {
  memory.delete(key);
  try {
    const redis = await getClient();
    if (redis) await redis.del(key);
  } catch (err) {
    console.error("Redis del failed:", err.message);
  }
};

module.exports = { get, set, del };
