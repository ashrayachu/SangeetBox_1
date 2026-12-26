const crypto = require("crypto");
const RefreshToken = require("../models/RefreshToken");

// Before sessions moved to Redis, logins used JWT access tokens plus rotating
// refresh tokens stored in MongoDB. These helpers only turn a still-valid old
// refresh token into a new session once, so nobody is logged out by the switch
// (this includes app builds that are already installed). Safe to delete, along
// with models/RefreshToken.js, once the last refresh tokens have expired (30 days).
const LEGACY_REFRESH_COOKIE = "refreshToken";

const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");

// Returns the user id of a valid old refresh token and revokes it, or null.
const redeemLegacyRefreshToken = async (raw) => {
  if (!raw || typeof raw !== "string" || raw.length > 200) return null;
  const row = await RefreshToken.findOne({ tokenHash: hash(raw) });
  if (!row || row.revokedAt || row.expiresAt < new Date()) return null;
  row.revokedAt = new Date();
  await row.save();
  return row.user;
};

const legacyCookieOptions = () => {
  const production = process.env.NODE_ENV === "production";
  return { httpOnly: true, secure: production, sameSite: production ? "None" : "Lax", path: "/auth" };
};

module.exports = { LEGACY_REFRESH_COOKIE, redeemLegacyRefreshToken, legacyCookieOptions };
