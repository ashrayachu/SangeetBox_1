const { getSession, getSessionToken } = require("../services/sessionService");
const { isAdminEmail } = require("../config/admins");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// Requires a logged-in session (cookie on the web, Bearer token in the app).
// Sets req.user = { id, email, name, image, role } and req.sessionToken.
const requireAuth = async (req, res, next) => {
  try {
    const { token, via } = getSessionToken(req);
    if (!token) return res.status(401).json({ message: "Login required", code: "NO_SESSION" });

    // The cookie is sent cross-site (SameSite=None), so a changing request that
    // relies on it must carry the X-Client header. A custom header forces a CORS
    // preflight, which only our own origins pass: that blocks CSRF.
    if (via === "cookie" && !SAFE_METHODS.has(req.method) && !req.get("x-client")) {
      return res.status(403).json({ message: "Missing X-Client header", code: "CSRF" });
    }

    const session = await getSession(token);
    if (!session) return res.status(401).json({ message: "Session expired, please log in again", code: "SESSION_EXPIRED" });

    req.user = session.user;
    req.sessionToken = token;
    return next();
  } catch (error) {
    console.error("Session check failed:", error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

// Must come after requireAuth. Checks the admin list again (not just the session),
// so removing someone from ADMIN_EMAILS takes effect immediately.
const requireAdmin = (req, res, next) => {
  if (!isAdminEmail(req.user?.email)) return res.status(403).json({ message: "Admins only" });
  return next();
};

module.exports = { requireAuth, requireAdmin };
