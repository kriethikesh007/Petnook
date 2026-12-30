const { rateLimit } = require("express-rate-limit");

// Strict limiter for login to protect against credential stuffing / brute force
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many login attempts from this IP. Please try again after 15 minutes."
    }
});

// Strict limiter for registration to reduce spam / automated account creation
const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many registration attempts from this IP. Please try again after 15 minutes."
    }
});

// Rate limiter for messaging endpoints to prevent spam
const messageLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 minute
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "You're sending messages too quickly. Please pause for a moment."
    }
});

// Default export kept backward-compatible
module.exports = loginLimiter;
module.exports.loginLimiter = loginLimiter;
module.exports.registerLimiter = registerLimiter;
module.exports.messageLimiter = messageLimiter;
