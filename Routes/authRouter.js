const { Register, Login, Getme } = require("../Controller/authController");
const { user_middleware } = require("../Middleware/authMiddleware");
const { loginLimiter, registerLimiter } = require("../Middleware/rateLimit");
const express = require("express");
const router = express.Router();

router.post("/login", loginLimiter, Login);
router.post("/register", registerLimiter, Register);
router.get("/me", user_middleware, Getme);

module.exports = router;
