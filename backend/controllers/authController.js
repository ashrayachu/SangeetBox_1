const bcrypt = require("bcryptjs");
const User = require("../models/User");
const {
  REFRESH_COOKIE,
  publicUser,
  signAccessToken,
  createRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  refreshCookieOptions,
  isMobileClient,
} = require("../utlis/jwt");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Issue an access token + refresh token for a user and send them.
const sendSession = async (req, res, user, status = 200, extra = {}) => {
  const refreshToken = await createRefreshToken(user, { userAgent: req.get("user-agent") });
  const accessToken = signAccessToken(user);
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions());
  res.clearCookie("token", { path: "/" }); // old 7-day cookie from before refresh tokens
  return res.status(status).json({
    ...extra,
    accessToken,
    user: publicUser(user),
    ...(isMobileClient(req) ? { refreshToken } : {}),
  });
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
    return sendSession(req, res, user, 201, { message: "Registration successful" });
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

    return sendSession(req, res, user, 200, { message: "Login successful" });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// New access token from the refresh token (cookie on web, body on mobile).
// The refresh token is rotated every time.
const refresh = async (req, res) => {
  try {
    const raw = req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE];
    const rotated = await rotateRefreshToken(raw, { userAgent: req.get("user-agent") });
    const user = rotated && (await User.findById(rotated.userId));
    if (!user) {
      res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: undefined });
      return res.status(401).json({ message: "Session expired, please log in again", code: "REFRESH_INVALID" });
    }

    res.cookie(REFRESH_COOKIE, rotated.refreshToken, refreshCookieOptions());
    return res.json({
      accessToken: signAccessToken(user),
      user: publicUser(user),
      ...(isMobileClient(req) ? { refreshToken: rotated.refreshToken } : {}),
    });
  } catch (error) {
    console.error("Refresh failed:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const logout = async (req, res) => {
  try {
    await revokeRefreshToken(req.body?.refreshToken || req.cookies?.[REFRESH_COOKIE]);
  } catch (error) {
    console.error("Logout revoke failed:", error.message);
  }
  res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions(), maxAge: undefined });
  res.clearCookie("token", { path: "/" });
  if (req.session) req.session.destroy(() => {});
  res.clearCookie("connect.sid");
  return res.json({ message: "Logged out successfully" });
};

const me = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  return res.json({ user: publicUser(user) });
};

// After Google sign-in: start a session (refresh cookie) and go back to the site,
// which then calls /auth/refresh to get its access token.
const googleCallback = async (req, res) => {
  if (!req.user) return res.redirect(process.env.VITE_FRONTEND_LOGIN || "/");
  const refreshToken = await createRefreshToken(req.user, { userAgent: req.get("user-agent") });
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions());
  return res.redirect(process.env.VITE_FRONTEND || "/");
};

module.exports = { register, login, refresh, logout, me, googleCallback };
