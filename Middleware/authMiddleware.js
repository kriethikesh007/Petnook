const jwt = require("jsonwebtoken");
require("dotenv").config()


const user_middleware = (req, res, next) => {
    let auth = req.headers.authorization;
    if (!auth) {
        res.status(401).send({ "message": "no data on header" });
    }

    else {
        let token = auth.split(" ")[1];
        if (!token) {
            res.status(401).send({ "message": "no token found" });
        }

        else {
            jwt.verify(token, process.env.JWT_CODE, (error, success) => {
                if (error) {
                    console.log({ Message: error.message });
                    res.status(401).send({message:"An error occurred while verifying the JWT token"});
                }
                else {
                    req.user = success;
                    console.log(success);
                    next();
                }
            })
        }
    }
}

const admin_middleware = (req, res, next) => {
    if (req.user.role != "ADMIN") {
        res.status(403).send("Only admins are allowed");
    }

    else {
        next();
    }
}

module.exports = { user_middleware, admin_middleware };