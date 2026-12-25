const express = require("express");
const router = express.Router();
const { GetPets, GetPetById, CreatePet, UpdatePet, DeletePet, ClosePetListing, ReportPet } = require("../Controller/petController");
const { CreateApplication, GetSentApplications } = require("../Controller/adoptionController");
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

//Route to submit an adoption application
router.post("/:petId/applications", user_middleware, checkBlockedUser, CreateApplication);

// Route to retrieve submitted applications
router.get("/sent", user_middleware, checkBlockedUser, GetSentApplications);

module.exports = router;