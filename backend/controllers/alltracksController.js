const Song = require("../models/Song");

// GET /api/tracks (admins): every song in the library, newest first.
// With ?limit= it returns one page: { items, total, offset, limit }.
// Without it, the whole list as an array (what older app builds expect).
const alltracks = async (req, res) => {
  try {
    if (req.query.limit === undefined) {
      const songs = await Song.find({}).sort({ createdAt: -1, _id: -1 }).lean();
      return res.json(songs);
    }
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 30, 1), 100);
    const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);
    const [items, total] = await Promise.all([
      Song.find({}).sort({ createdAt: -1, _id: -1 }).skip(offset).limit(limit).lean(),
      Song.countDocuments({}),
    ]);
    res.json({ items, total, offset, limit });
  } catch (e) {
    console.log(e);
    res.status(500).json("internal server error, couldn't retrieve songs from mongoDB ");
  }
};

module.exports = { alltracks };
