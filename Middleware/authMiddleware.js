const jwt = require("jsonwebtoken");
const userModel = require("../Model/userSchema");
require("dotenv").config();


const user_middleware = (req, res, next) => {
    let auth = req.headers.authorization;
    if (!auth) {
        return res.status(401).send({ "message": "no data on header" });
    }

    else {
        const parts = auth.split(" ");

        if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
            return res.status(401).send({
                message: "Invalid authorization format"
            });
        }

        const token = parts[1];


        jwt.verify(token, process.env.JWT_CODE, (error, success) => {
            if (error) {
                return res.status(401).send({ message: "An error occurred while verifying the JWT token" });
            }
            else {
                req.user = success;
                next();
            }
        })

    }
}

const checkBlockedUser = async (req, res, next) => {
    try {
        const user = await userModel.findById(req.user.id);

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

        next();
    }
    catch (error) {
        console.error("Blocked user check failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

const admin_middleware = (req, res, next) => {
    if (!req.user || req.user.role !== "ADMIN") {
        return res.status(403).send("Only admins are allowed");
    }

    else {
        next();
    }
}

module.exports = { user_middleware, admin_middleware, checkBlockedUser };