const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { getPlayback, takeOver, update, getRecent } = require("../controllers/playbackController");

const router = express.Router();

router.use("/playback", requireAuth);
router.get("/playback", getPlayback);
router.get("/playback/recent", getRecent);
router.put("/playback", takeOver);
router.patch("/playback", update);

module.exports = router;
