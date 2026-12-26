const crypto = require("crypto");
const store = require("./cacheService");
const { isAdminEmail } = require("../config/admins");

// Login sessions, stored in Redis. A session is a random token: the web gets it
// in an httpOnly cookie, the mobile app keeps it in secure storage and sends it
// as "Authorization: Bearer <token>". Redis only holds a SHA-256 hash of it.
// Sessions last 30 days from the last time they were used.
const SESSION_DAYS = 30;
const SESSION_TTL = SESSION_DAYS * 24 * 60 * 60;
const TOUCH_AFTER_MS = 24 * 60 * 60 * 1000; // renew the expiry at most once a day
const SESSION_COOKIE = "sid";
// Sessions checked in the last minute are kept in this server's memory, so frequent
// requests (playback polling) don't each read Redis. Logging out removes the session
// from here at once; a session deleted some other way can live on here for up to a minute.
const MEMORY_MS = 60 * 1000;
const MEMORY_MAX = 5000;
const recent = new Map(); // Redis key -> { session, until }

const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");
const keyFor = (token) => `sess:${hash(token)}`;

const publicUser = (user) => ({
  id: String(user._id),
  name: user.username,
  email: user.email,
  image: user.image || null,
  role: isAdminEmail(user.email) ? "admin" : "user",
});

const createSession = async (user, { client = "web", userAgent = "" } = {}) => {
  const token = crypto.randomBytes(32).toString("base64url");
  const now = Date.now();
  await store.set(
    keyFor(token),
    { user: publicUser(user), client, userAgent: String(userAgent).slice(0, 200), createdAt: now, touchedAt: now },
    SESSION_TTL
  );
  return token;
};

// Returns the session ({ user, client, ... }) or null.
const getSession = async (token) => {
  if (!token || typeof token !== "string" || token.length > 200) return null;
  const key = keyFor(token);
  const now = Date.now();
  const kept = recent.get(key);
  if (kept && kept.until > now) return copy(kept.session);

  const session = await store.get(key);
  if (!session?.user?.id) {
    recent.delete(key);
    return null;
  }
  if (now - (session.touchedAt || 0) > TOUCH_AFTER_MS) {
    session.touchedAt = now;
    store.set(key, session, SESSION_TTL).catch(() => {});
  }
  recent.delete(key);
  if (recent.size >= MEMORY_MAX) recent.delete(recent.keys().next().value); // drop the oldest
  recent.set(key, { session, until: now + MEMORY_MS });
  return copy(session);
};

// Callers get their own copy, so changing req.user can't change the kept session.
const copy = (session) => ({ ...session, user: { ...session.user } });

const destroySession = async (token) => {
  if (!token || typeof token !== "string") return;
  const key = keyFor(token);
  recent.delete(key);
  await store.del(key);
};

const sessionCookieOptions = () => {
  const production = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? "None" : "Lax", // the site and the API are on different domains
    path: "/",
    maxAge: SESSION_TTL * 1000,
  };
};

const getBearerToken = (req) => {
  const header = req.headers?.authorization;
  return typeof header === "string" && header.startsWith("Bearer ") ? header.slice(7).trim() : null;
};

// The session token of a request: Bearer header (mobile) or cookie (web).
const getSessionToken = (req) => {
  const bearer = getBearerToken(req);
  if (bearer) return { token: bearer, via: "bearer" };
  const cookie = req.cookies?.[SESSION_COOKIE];
  return cookie ? { token: cookie, via: "cookie" } : { token: null, via: null };
};

const isMobileClient = (req) => req.get("x-client") === "mobile";

module.exports = {
  SESSION_COOKIE,
  publicUser,
  createSession,
  getSession,
  destroySession,
  sessionCookieOptions,
  getSessionToken,
  isMobileClient,
};
