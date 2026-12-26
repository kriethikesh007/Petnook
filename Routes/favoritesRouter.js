const express = require("express");
const router = express.Router();
const { GetFavorites, AddFavorite, RemoveFavorite } = require("../Controller/favoritesController");
const { user_middleware } = require("../Middleware/authMiddleware");

// Route to retrieve user's favorite pets
router.get("/", user_middleware, GetFavorites);

// Route to add favorite pets
router.post("/:petId", user_middleware, AddFavorite);

// Route to delete favorite pets
router.delete("/:petId", user_middleware, RemoveFavorite);

module.exports = router;
