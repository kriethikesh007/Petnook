const express = require("express");
const router = express.Router();
const { GetPets, GetPetById, CreatePet } = require("../Controller/petController");
const { user_middleware } = require("../Middleware/authMiddleware");
const uploads = require("../Middleware/uploadMiddleware");

//Route to Retrieve the pets
router.get("/", GetPets);

//Route to Retrieve an Pet by Id
router.get("/:id", GetPetById);

//Route to Add an Pet
router.post("/", user_middleware, uploads.array("images", 5), CreatePet);

module.exports = router;