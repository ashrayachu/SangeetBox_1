const { getBearerToken, verifyAccessToken } = require("../utlis/jwt");
const { isAdminEmail } = require("../config/admins");

// Requires a valid access token. Sets req.user = { id, email, name, role }.
const requireAuth = (req, res, next) => {
  const token = getBearerToken(req);
  if (!token) return res.status(401).json({ message: "Login required", code: "NO_TOKEN" });
  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch (error) {
    const expired = error.name === "TokenExpiredError";
    return res
      .status(401)
      .json({ message: expired ? "Session expired" : "Invalid token", code: expired ? "TOKEN_EXPIRED" : "INVALID_TOKEN" });
  }
};

// Must come after requireAuth. Checks the admin list again (not just the token),
// so removing someone from ADMIN_EMAILS takes effect immediately.
const requireAdmin = (req, res, next) => {
  if (!isAdminEmail(req.user?.email)) return res.status(403).json({ message: "Admins only" });
  return next();
};

module.exports = { requireAuth, requireAdmin };
