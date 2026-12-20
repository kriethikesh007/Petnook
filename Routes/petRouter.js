const express = require("express");
const router = express.Router();
const { GetPets, GetPetById } = require("../Controller/petController");

//Route to Retrieve the pets
router.get("/", GetPets);

//Route to Retrieve an Pet by Id
router.get("/:id", GetPetById);

module.exports = router;