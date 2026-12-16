const limit = require("express-rate-limit");

const rateLimit = limit({
    windowMs: 15 * 1000, // 15 seconds
    limit: 100,
    message: "Too many requests from this IP, please try again after 15 seconds"
});

module.exports = rateLimit;