const express = require("express");
const router = express.Router();
const { GetSentApplications, GetReceivedApplications, UpdateApplicationStatus, WithdrawApplication } = require("../Controller/adoptionController");
const { user_middleware, checkBlockedUser } = require("../Middleware/authMiddleware");

// Route to retrieve submitted applications
router.get("/sent", user_middleware, checkBlockedUser, GetSentApplications);

// Route to retrieve received applications
router.get("/received", user_middleware, checkBlockedUser, GetReceivedApplications);

// Route to change the application status
router.patch("/:id/status", user_middleware, checkBlockedUser, UpdateApplicationStatus);

// Route to withdraw the application 
router.patch("/:id/withdraw", user_middleware, checkBlockedUser, WithdrawApplication);

module.exports = router;