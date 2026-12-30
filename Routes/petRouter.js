const express = require("express");
const router = express.Router();
const { GetPets, GetPetById, CreatePet, UpdatePet, DeletePet, ClosePetListing, ReportPet } = require("../Controller/petController");
const { CreateApplication, GetSentApplications } = require("../Controller/adoptionController");
const { user_middleware } = require("../Middleware/authMiddleware");
const validateImageMiddleware = require("../Middleware/validateImageMiddleware");
const uploads = require("../Middleware/uploadMiddleware");
const { reportLimiter } = require("../Middleware/rateLimit");

//Route to Retrieve the pets
router.get("/", GetPets);

// Route to retrieve submitted applications (must be before /:id)
router.get("/sent", user_middleware, GetSentApplications);

//Route to Retrieve an Pet by Id
router.get("/:id", GetPetById);

//Route to Add an Pet
router.post("/", user_middleware, uploads.array("images", 5), validateImageMiddleware, CreatePet);

//Route to Update an Pet
router.put("/:id", user_middleware, uploads.array("images", 5), validateImageMiddleware, UpdatePet);

//Route to Update an Pet
router.delete("/:id", user_middleware, DeletePet);

//Route to change listing as Closed
router.patch("/:id/status", user_middleware, ClosePetListing);

//Route to Report an listing
router.post("/:id/report", user_middleware, reportLimiter, ReportPet);

//Route to submit an adoption application
router.post("/:petId/applications", user_middleware, CreateApplication);

module.exports = router;