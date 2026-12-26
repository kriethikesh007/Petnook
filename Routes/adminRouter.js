const express = require("express");
const router = express.Router();
const { GetAllUsers, BlockUser, GetAdminPets, ReviewPet, RemovePet, GetReports , DismissReports} = require("../Controller/adminController");
const { user_middleware, admin_middleware } = require("../Middleware/authMiddleware");

// Protect all admin routes
router.use(user_middleware, admin_middleware);

// Route to retrieve all users
router.get("/users", GetAllUsers);

// Route to block or unblock a user
router.patch("/users/:id/block", BlockUser);

// Route to retrieve pet listings for review
router.get("/pets", GetAdminPets);

// Route to approve or reject a listing
router.patch("/pets/:id/review", ReviewPet);

// Route to remove a pet listing
router.delete("/pets/:id", RemovePet);

// Route to retrieve reported listings
router.get("/reports", GetReports);

// Route to dismiss pet listing reports
router.patch("/pets/:id/dismiss-reports", DismissReports);

module.exports = router;