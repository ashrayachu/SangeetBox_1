const express = require("express");
const { alltracks } = require("../controllers/alltracksController.js");
const { requireAuth, requireAdmin } = require("../middleware/auth");

const router = express.Router();

// Every song stored on Cloudinary: admins only.
router.get("/tracks", requireAuth, requireAdmin, alltracks);
module.exports = router;
