const mongoose = require('mongoose');
require("dotenv").config();

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log("✅ MongoDB Connected");
        // Bring existing indexes in line with the schemas (e.g. the sparse googleId index).
        const User = require("../models/User");
        await User.syncIndexes().catch((e) => console.error("User index sync failed:", e.message));
    } catch (error) {
        console.error("❌ MongoDB Connection Error:", error);
        process.exit(1);
    }
};

module.exports = connectDB;
