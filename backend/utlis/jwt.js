const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const RefreshToken = require("../models/RefreshToken");
const { isAdminEmail } = require("../config/admins");

// Short-lived access token (sent as "Authorization: Bearer ...") plus a long-lived
// refresh token (httpOnly cookie on the web, secure storage on mobile) used only
// to get new access tokens.
const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_DAYS = 30;
const REFRESH_COOKIE = "refreshToken";

const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");

const publicUser = (user) => ({
  id: String(user._id),
  name: user.username,
  email: user.email,
  image: user.image || null,
  role: isAdminEmail(user.email) ? "admin" : "user",
});

const signAccessToken = (user) => {
  const u = publicUser(user);
  return jwt.sign({ id: u.id, email: u.email, name: u.name, role: u.role }, process.env.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_TTL,
  });
};

const verifyAccessToken = (token) => jwt.verify(token, process.env.JWT_SECRET);

const createRefreshToken = async (user, { family, userAgent } = {}) => {
  const raw = crypto.randomBytes(48).toString("base64url");
  await RefreshToken.create({
    user: user._id,
    tokenHash: hash(raw),
    family: family || crypto.randomUUID(),
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000),
    userAgent: String(userAgent || "").slice(0, 200),
  });
  return raw;
};

// Exchange a refresh token for a new one. Returns { userId, refreshToken } or null.
const rotateRefreshToken = async (raw, { userAgent } = {}) => {
  if (!raw || typeof raw !== "string") return null;
  const row = await RefreshToken.findOne({ tokenHash: hash(raw) });
  if (!row) return null;

  if (row.revokedAt) {
    // Reuse of an already-rotated token: assume it was stolen, log out that device.
    await RefreshToken.updateMany({ family: row.family, revokedAt: null }, { revokedAt: new Date() });
    return null;
  }
  if (row.expiresAt < new Date()) return null;

  const next = await createRefreshToken({ _id: row.user }, { family: row.family, userAgent });
  row.revokedAt = new Date();
  row.replacedByHash = hash(next);
  await row.save();
  return { userId: row.user, refreshToken: next };
};

const revokeRefreshToken = async (raw) => {
  if (!raw || typeof raw !== "string") return;
  await RefreshToken.updateOne({ tokenHash: hash(raw), revokedAt: null }, { revokedAt: new Date() });
};

const refreshCookieOptions = () => {
  const production = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? "None" : "Lax",
    path: "/auth",
    maxAge: REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000,
  };
};

const getBearerToken = (req) => {
  const header = req.headers?.authorization;
  return typeof header === "string" && header.startsWith("Bearer ") ? header.slice(7).trim() : null;
};

// The mobile app can't use cookies, so it asks for the refresh token in the body.
const isMobileClient = (req) => req.get("x-client") === "mobile";

module.exports = {
  REFRESH_COOKIE,
  publicUser,
  signAccessToken,
  verifyAccessToken,
  createRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  refreshCookieOptions,
  getBearerToken,
  isMobileClient,
};
