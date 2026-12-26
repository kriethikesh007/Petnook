const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const userModel = require("../Model/userSchema");
require("dotenv").config();

const isValidTokenVersion = (version) =>
    typeof version === "number" && Number.isInteger(version) && version >= 0;

const user_middleware = async (req, res, next) => {
    const auth = req.headers.authorization;
    if (!auth) {
        return res.status(401).send({ "message": "no data on header" });
    }

    const parts = auth.split(" ");

    if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
        return res.status(401).send({
            message: "Invalid authorization format"
        });
    }

    const token = parts[1];
    let decoded;

    try {
        decoded = jwt.verify(token, process.env.JWT_CODE, {
            algorithms: ["HS256"]
        });
    } catch (error) {
        return res.status(401).send({
            message: "An error occurred while verifying the JWT token"
        });
    }

    if (!decoded || !decoded.id || !mongoose.Types.ObjectId.isValid(decoded.id)) {
        return res.status(401).send({
            message: "Invalid token payload"
        });
    }

    if (!isValidTokenVersion(decoded.tokenVersion)) {
        return res.status(401).send({
            message: "Session expired. Please log in again"
        });
    }

    try {
        const user = await userModel
            .findById(decoded.id)
            .select("email role isBlocked tokenVersion");

        if (!user) {
            return res.status(404).send({
                message: "User not found"
            });
        }

        if (user.isBlocked) {
            return res.status(403).send({
                message: "Your account has been blocked"
            });
        }

        if (
            !isValidTokenVersion(user.tokenVersion) ||
            decoded.tokenVersion !== user.tokenVersion
        ) {
            return res.status(401).send({
                message: "Session expired. Please log in again"
            });
        }

        req.user = {
            id: user._id.toString(),
            email: user.email,
            role: user.role
        };

        next();
    } catch (error) {
        console.error("User authentication failed:", error.message);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

const admin_middleware = (req, res, next) => {
    if (!req.user) {
        return res.status(401).send({
            message: "Authentication required"
        });
    }

    if (req.user.role !== "ADMIN") {
        return res.status(403).send({
            message: "Only admins are allowed"
        });
    }

    next();
};

module.exports = { user_middleware, admin_middleware };