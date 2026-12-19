const User = require("../models/User")
const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;



passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "/auth/login/google/callback",
    scope: ["profile", "email"]
}, async (accessToken, refreshToken, profile, done) => {
    try {
        const email = profile.emails?.[0]?.value?.toLowerCase();
        let user = await User.findOne({ googleId: profile.id });

        // Someone who registered with a password and now uses Google: link the accounts.
        if (!user && email) {
            user = await User.findOne({ email });
            if (user) {
                user.googleId = profile.id;
                if (!user.image) user.image = profile.photos?.[0]?.value;
                await user.save();
            }
        }

        if (!user) {
            if (!email) return done(new Error("Google account has no email"), null);
            user = new User({
                googleId: profile.id,
                username: profile.displayName,
                email,
                image: profile.photos?.[0]?.value
            });
            await user.save();
        }

        return done(null, user);
    } catch (err) {
        return done(err, null);
    }
}));

passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const user = await User.findById(id);
        done(null, user);
    } catch (err) {
        done(err, null);
    }
});