const express = require("express");
const router = express.Router();
const { GetPets, GetPetById, CreatePet, UpdatePet, DeletePet, ClosePetListing, ReportPet } = require("../Controller/petController");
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

//Route to Update an Pet
router.delete("/:id", user_middleware, checkBlockedUser, DeletePet);

//Route to change listing as Closed
router.patch("/:id/status", user_middleware, checkBlockedUser, ClosePetListing);

//Route to Report an listing
router.post("/:id/report", user_middleware, checkBlockedUser, ReportPet);

module.exports = router;