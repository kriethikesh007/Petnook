const { Register, Login } = require("../Controller/authController");
const rateLimit = require("../Middleware/rateLimit");
const express = require("express");
const router = express.Router();

router.post("/login", rateLimit, Login);
router.post("/register", rateLimit, Register);

module.exports = router;