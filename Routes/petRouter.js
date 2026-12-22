const express = require("express");
const router = express.Router();
const { GetPets, GetPetById, CreatePet, UpdatePet } = require("../Controller/petController");
const { user_middleware, checkBlockedUser } = require("../Middleware/authMiddleware");
const validateImageMiddleware = require("../Middleware/validateImageMiddleware");
const uploads = require("../Middleware/uploadMiddleware");

//Route to Retrieve the pets
router.get("/", GetPets);

//Route to Retrieve an Pet by Id
router.get("/:id", GetPetById);

//Route to Add an Pet
router.post("/", user_middleware, checkBlockedUser, uploads.array("images", 5), validateImageMiddleware, CreatePet);

//Route to Update an Pet
router.put("/:id", user_middleware, checkBlockedUser, uploads.array("images", 5), validateImageMiddleware, UpdatePet);

module.exports = router;