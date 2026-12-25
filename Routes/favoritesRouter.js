const express = require("express");
const router = express.Router();
const { GetFavorites, AddFavorite, RemoveFavorite } = require("../Controller/favoritesController");
const { user_middleware, checkBlockedUser } = require("../Middleware/authMiddleware");

// Route to retrieve user's favorite pets
router.get("/", user_middleware, checkBlockedUser, GetFavorites);

// Route to add favorite pets
router.post("/:petId", user_middleware, checkBlockedUser, AddFavorite);

// Route to delete favorite pets
router.delete("/:petId", user_middleware, checkBlockedUser, RemoveFavorite);

module.exports = router;
