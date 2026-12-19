const { Register, Login, Getme } = require("../Controller/authController");
const { user_middleware } = require("../Middleware/authMiddleware");
const rateLimit = require("../Middleware/rateLimit");
const express = require("express");
const router = express.Router();

router.post("/login", rateLimit, Login);
router.post("/register", rateLimit, Register);
router.get("/me", user_middleware, Getme);

module.exports = router;