const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  SESSION_COOKIE,
  publicUser,
  createSession,
  getSession,
  destroySession,
  sessionCookieOptions,
  getSessionToken,
  isMobileClient,
} = require("../services/sessionService");
const { LEGACY_REFRESH_COOKIE, redeemLegacyRefreshToken, legacyCookieOptions } = require("../utlis/legacyRefreshToken");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const clearCookies = (res) => {
  res.clearCookie(SESSION_COOKIE, { ...sessionCookieOptions(), maxAge: undefined });
  res.clearCookie(LEGACY_REFRESH_COOKIE, legacyCookieOptions());
  res.clearCookie("token", { path: "/" }); // very old 7-day cookie
  res.clearCookie("connect.sid", { path: "/" }); // old express-session cookie
};

// The web gets the session in an httpOnly cookie; the app gets the token in the body.
// accessToken / refreshToken repeat the token for app builds made before sessions,
// which read those fields; newer builds read `token`.
const sessionBody = (req, token) =>
  isMobileClient(req) ? { token, accessToken: token, refreshToken: token } : {};

const startSession = async (req, res, user, status = 200, extra = {}) => {
  const client = isMobileClient(req) ? "mobile" : "web";
  const token = await createSession(user, { client, userAgent: req.get("user-agent") });
  if (client === "web") {
    res.clearCookie(LEGACY_REFRESH_COOKIE, legacyCookieOptions());
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
  }
  return res.status(status).json({ ...extra, user: publicUser(user), ...sessionBody(req, token) });
};

const register = async (req, res) => {
  try {
    const username = String(req.body?.username || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!username || !email || !password) return res.status(400).json({ message: "All fields are required" });
    if (!EMAIL_PATTERN.test(email)) return res.status(400).json({ message: "Enter a valid email" });
    if (password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters" });

    if (await User.findOne({ email })) return res.status(409).json({ message: "User email already exists" });

    const user = await User.create({ username, email, password: await bcrypt.hash(password, 10), image: null });
    return startSession(req, res, user, 201, { message: "Registration successful" });
  } catch (error) {
    console.error("Register failed:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const login = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

    const user = await User.findOne({ email });
    // Same message for every failure, so the form doesn't reveal which emails exist.
    const invalid = () => res.status(401).json({ message: "Invalid email or password" });
    if (!user) return invalid();
    if (!user.password) return res.status(401).json({ message: "This account uses Google sign-in" });
    if (!(await bcrypt.compare(password, user.password))) return invalid();

    return startSession(req, res, user, 200, { message: "Login successful" });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Restores a session: the current one if it's still valid, otherwise a login from
// before sessions (old refresh token) is turned into a new session.
const restore = async (req, res) => {
  try {
    const bodyToken = typeof req.body?.refreshToken === "string" ? req.body.refreshToken : null;
    const current = getSessionToken(req).token || bodyToken;
    const session = await getSession(current);
    if (session) {
      const user = await User.findById(session.user.id);
      if (user) return res.json({ user: publicUser(user), ...sessionBody(req, current) });
    }

    const legacyUserId = await redeemLegacyRefreshToken(bodyToken || req.cookies?.[LEGACY_REFRESH_COOKIE]);
    const legacyUser = legacyUserId && (await User.findById(legacyUserId));
    if (legacyUser) return startSession(req, res, legacyUser);

    clearCookies(res);
    return res.status(401).json({ message: "Session expired, please log in again", code: "SESSION_EXPIRED" });
  } catch (error) {
    console.error("Session restore failed:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const logout = async (req, res) => {
  try {
    const { token } = getSessionToken(req);
    await destroySession(token || req.body?.refreshToken);
  } catch (error) {
    console.error("Logout failed:", error.message);
  }
  clearCookies(res);
  return res.json({ message: "Logged out successfully" });
};

const me = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.json({
    user: { ...publicUser(user), createdAt: user.createdAt || null, provider: user.googleId ? "google" : "email" },
  });
};

// After Google sign-in: start a session and go back to the site.
const googleCallback = async (req, res) => {
  try {
    if (!req.user) return res.redirect(process.env.VITE_FRONTEND_LOGIN || "/");
    const token = await createSession(req.user, { client: "web", userAgent: req.get("user-agent") });
    res.clearCookie(LEGACY_REFRESH_COOKIE, legacyCookieOptions());
    res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
    return res.redirect(process.env.VITE_FRONTEND || "/");
  } catch (error) {
    console.error("Google sign-in failed:", error.message);
    return res.redirect(process.env.VITE_FRONTEND_LOGIN || "/");
  }
};

module.exports = { register, login, restore, logout, me, googleCallback };
