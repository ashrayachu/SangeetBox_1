const axios = require("axios");
const Song = require("../models/Song");
const { getPlaybackUrl } = require("../utlis/songUrl");

const alltracks = async (req, res) => {
  try {
    // Step 1: Retrieve all songIds from the database
    const songs = await Song.find({}).sort({ createdAt: -1 }).lean();
    // `url` is the copy to play (Cloudinary or R2, per AUDIO_SOURCE).
    res.json(songs.map((song) => ({ ...song, url: getPlaybackUrl(song) })))
  }
  catch(e){
    console.log(e)
    res.status(500).json("internal server error, couldn't retrieve songs from mongoDB ")
  }
};

module.exports = { alltracks };
