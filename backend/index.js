const dns = require("dns");
dns.setServers(["1.1.1.1", "8.8.8.8"]);

const express = require("express");
const cors = require("cors");
const cookieParser = require('cookie-parser');
const passport = require('passport')
const connectDB = require("./config/db");


const spotifyRoutes = require("./routes/spotifyRoutes");
const songRoutes = require("./routes/songRoutes");
const PlaylistRoutes = require("./routes/PlaylistRoutes");
const alltracksRoutes = require("./routes/alltracksRoutes");
const addPlaylistRoutes = require("./routes/addPlaylistRoutes");
const userAuthRoutes = require("./routes/userAuthRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const lyricsRoutes = require("./routes/lyricsRoutes");
const userPlaylistRoutes = require("./routes/userPlaylistRoutes");
const stemsRoutes = require("./routes/stemsRoutes");
const playbackRoutes = require("./routes/playbackRoutes");



require("dotenv").config();

const app = express();
app.use(express.json());
app.use(cors({
    origin: ["http://localhost:5173", "https://sangeethbox.netlify.app"],
    credentials: true, // ✅ Allows sending cookies
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Client"],
}));

app.use(cookieParser());

// Login sessions live in Redis (services/sessionService.js); Passport is only
// used to check the Google sign-in response.
app.use(passport.initialize());







connectDB();

app.use("/api", spotifyRoutes);
app.use("/api", songRoutes);
app.use("/api", PlaylistRoutes);
app.use("/api", alltracksRoutes);
app.use("/api", addPlaylistRoutes);
app.use("/api", dashboardRoutes);
app.use("/api", lyricsRoutes);
app.use("/api", userPlaylistRoutes);
app.use("/api", stemsRoutes);
app.use("/api", playbackRoutes);
app.use("/auth", userAuthRoutes);






const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
