const express = require("express");
const { requireAuth } = require("../middleware/auth");
const { getStems, createStems } = require("../controllers/stemsController");

const router = express.Router();

router.get("/stems/:songId", requireAuth, getStems);
router.post("/stems/:songId", requireAuth, createStems);

module.exports = router;
