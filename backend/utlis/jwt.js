const jwt = require('jsonwebtoken');

const generateToken = (user) => {
    return jwt.sign(
        { id: user._id, email: user.email, name: user.username },
        process.env.JWT_SECRET,
        { expiresIn: '7d' } // Token expires in 7 days
    );
};

const getTokenFromRequest = (req) => {
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
        return authHeader.slice(7).trim();
    }
    if (req.cookies?.token) return req.cookies.token;
    return null;
};

module.exports = generateToken;
module.exports.getTokenFromRequest = getTokenFromRequest;
