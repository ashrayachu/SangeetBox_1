const express = require("express");
const passport = require("passport");
require("../config/passportConfig"); // Ensure Passport is configured
const { register, login, restore, logout, me, googleCallback } = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// Google OAuth. Passport only checks the Google response; the login session is
// our own Redis session, created in googleCallback.
router.get("/login/google", passport.authenticate("google", { scope: ["profile", "email"], session: false }));
router.get(
  "/login/google/callback",
  passport.authenticate("google", { failureRedirect: process.env.VITE_FRONTEND_LOGIN, session: false }),
  googleCallback
);

router.post("/register", register);
router.post("/login", login);
router.post("/session", restore);
router.post("/refresh", restore); // app builds made before sessions
router.post("/logout", logout);
router.get("/logout", logout); // older clients
router.get("/me", requireAuth, me);
router.get("/", requireAuth, me); // older clients

module.exports = router;
