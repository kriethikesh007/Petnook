const express = require("express");
const router = express.Router();

const { GetProfile, UpdateProfile, UpdatePassword, GetListedPets } = require("../Controller/userController");
const { user_middleware } = require("../Middleware/authMiddleware");

router.get("/me", user_middleware, GetProfile);
router.put("/me", user_middleware, UpdateProfile);
router.put("/me/password", user_middleware, UpdatePassword);
router.get("/me/pets", user_middleware, GetListedPets);


module.exports = router;
