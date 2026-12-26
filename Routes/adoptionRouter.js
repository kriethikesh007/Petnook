const express = require("express");
const router = express.Router();
const { GetSentApplications, GetReceivedApplications, UpdateApplicationStatus, WithdrawApplication } = require("../Controller/adoptionController");
const { user_middleware } = require("../Middleware/authMiddleware");

// Route to retrieve submitted applications
router.get("/sent", user_middleware, GetSentApplications);

// Route to retrieve received applications
router.get("/received", user_middleware, GetReceivedApplications);

// Route to change the application status
router.patch("/:id/status", user_middleware, UpdateApplicationStatus);

// Route to withdraw the application 
router.patch("/:id/withdraw", user_middleware, WithdrawApplication);

module.exports = router;