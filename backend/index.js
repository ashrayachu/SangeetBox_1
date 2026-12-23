const dns = require("dns");
dns.setServers(["1.1.1.1", "8.8.8.8"]);

const express = require("express");
const cors = require("cors");
const session = require('express-session');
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

app.use(session({
    secret: process.env.SESSION_SECRET, // ✅ Strong secret key from env
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production', // ✅ Only secure in production
        sameSite: process.env.NODE_ENV === 'production' ? 'None' : 'Lax',
        maxAge: 24 * 60 * 60 * 1000 // ✅ 1 day
    },
    proxy: process.env.NODE_ENV === 'production', // ✅ Required if using proxies like Netlify/Vercel
}));


app.use(passport.initialize());
app.use(passport.session());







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
app.use("/auth", userAuthRoutes);






const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
