const userModel = require("../Model/userSchema");
const mongoose = require("mongoose");
const petModel = require("../Model/petSchema");
const adoptionModel = require("../Model/adoptionSchema");
const escapeRegex = require("../Utils/escapeRegex");

// Endpoint to retrieve all registered users
const GetAllUsers = async (req, res) => {
    try {
        const users = await userModel.find()
            .select("name email phone city role isBlocked createdAt updatedAt")
            .sort({ createdAt: -1 });

        return res.status(200).send({
            message: "Users fetched successfully",
            totalUsers: users.length,
            users: users
        });
    }
    catch (error) {
        console.error("Failed to retrieve users:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

// Endpoint to block or unblock a user
const BlockUser = async (req, res) => {
    try {
        const { id } = req.params;
        const { isBlocked } = req.body || {};

        // Validate user ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({
                message: "Invalid user ID"
            });
        }

        // Validate request body
        if (typeof isBlocked !== "boolean") {
            return res.status(400).send({
                message: "isBlocked must be true or false"
            });
        }

        // Prevent admins from blocking themselves
        if (id.toLowerCase() === req.user.id) {
            return res.status(403).send({
                message: "You cannot block or unblock yourself"
            });
        }

        // Retrieve the target user
        const user = await userModel.findById(id)
            .select("name email role isBlocked");

        if (!user) {
            return res.status(404).send({
                message: "User not found"
            });
        }

        // Protect other admin accounts
        if (user.role === "ADMIN") {
            return res.status(403).send({
                message: "Admin accounts cannot be blocked or unblocked"
            });
        }

        // Update account status and invalidate existing tokens
        const updatedUser = await userModel.findOneAndUpdate(
            {
                _id: id,
                role: "USER",
                isBlocked: { $ne: isBlocked }
            },
            {
                $set: { isBlocked: isBlocked },
                $inc: { tokenVersion: 1 }
            },
            {
                new: true,
                runValidators: true
            }
        ).select("name email role isBlocked");

        if (!updatedUser) {
            return res.status(409).send({
                message: "Account already has the requested status or was modified"
            });
        }

        return res.status(200).send({
            message: isBlocked
                ? "User blocked successfully"
                : "User unblocked successfully",
            user: updatedUser
        });
    }
    catch (error) {
        console.error("Failed to update user status:", error.message);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};
// Endpoint to retrieve pet listings for admin review
const GetAdminPets = async (req, res) => {
    try {
        const {
            status = "PENDING",
            page = 1,
            q,
            species,
            listingType,
            city
        } = req.query;

        // Validate listing status
        const allowedStatuses = [
            "ALL",
            "PENDING",
            "APPROVED",
            "REJECTED",
            "CLOSED",
            "REMOVED"
        ];

        if (typeof status !== "string" || !allowedStatuses.includes(status)) {
            return res.status(400).send({
                message: "Invalid listing status"
            });
        }

        // Validate page number
        const pageNumber = Number(page);

        if (
            !Number.isSafeInteger(pageNumber) ||
            pageNumber < 1
        ) {
            return res.status(400).send({
                message: "Page must be a positive integer"
            });
        }

        const limit = 10;
        const skip = (pageNumber - 1) * limit;

        const filters = status === "ALL" ? {} : { status: status };

        if (typeof species === "string" && ["DOG", "CAT", "BIRD", "OTHER"].includes(species)) {
            filters.species = species;
        }
        if (typeof listingType === "string" && ["ADOPTION", "REHOMING", "SALE"].includes(listingType)) {
            filters.listingType = listingType;
        }
        if (typeof city === "string" && city.trim()) {
            filters.city = { $regex: escapeRegex(city.trim()), $options: "i" };
        }
        if (typeof q === "string" && q.trim()) {
            const safeRegex = { $regex: escapeRegex(q.trim()), $options: "i" };
            filters.$or = [
                { name: safeRegex },
                { breed: safeRegex },
                { city: safeRegex }
            ];
        }

        // Retrieve listings and total count
        const [pets, totalPets] = await Promise.all([
            petModel.find(filters)
                .populate("owner", "name email phone city isBlocked")
                .sort({ createdAt: 1, _id: 1 })
                .skip(skip)
                .limit(limit),

            petModel.countDocuments(filters)
        ]);

        return res.status(200).send({
            message: "Pet listings fetched successfully",
            status: status,
            totalPets: totalPets,
            currentPage: pageNumber,
            totalPages: Math.ceil(totalPets / limit),
            pets: pets
        });
    }
    catch (error) {
        console.error(
            "Failed to retrieve admin pet listings:",
            error.message
        );

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};
// Endpoint to approve or reject a pet listing
const ReviewPet = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, rejectionReason } = req.body || {};

        // Validate pet ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({
                message: "Invalid pet ID"
            });
        }

        // Validate review status
        const allowedStatuses = ["APPROVED", "REJECTED"];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).send({
                message: "Status must be APPROVED or REJECTED"
            });
        }

        // Validate rejection reason
        if (
            status === "REJECTED" &&
            (
                typeof rejectionReason !== "string" ||
                rejectionReason.trim().length < 5 ||
                rejectionReason.trim().length > 500
            )
        ) {
            return res.status(400).send({
                message: "Rejection reason must contain 5 to 500 characters"
            });
        }

        // Prepare update data
        const now = new Date();
        const updateData = {
            status: status,
            rejectionReason: status === "REJECTED"
                ? rejectionReason.trim()
                : "",
            ...(status === "APPROVED" ? { approvedAt: now } : { rejectedAt: now })
        };

        // Atomically review only a pending listing
        const updatedPet = await petModel.findOneAndUpdate(
            {
                _id: id,
                status: "PENDING"
            },
            {
                $set: updateData
            },
            {
                new: true,
                runValidators: true
            }
        );

        // Handle missing or already reviewed listings
        if (!updatedPet) {
            const petExists = await petModel.exists({
                _id: id
            });

            if (!petExists) {
                return res.status(404).send({
                    message: "Pet listing not found"
                });
            }

            return res.status(409).send({
                message: "Only pending listings can be reviewed"
            });
        }

        return res.status(200).send({
            message: status === "APPROVED"
                ? "Pet listing approved successfully"
                : "Pet listing rejected successfully",
            pet: updatedPet
        });
    }
    catch (error) {
        console.error(
            "Failed to review pet listing:",
            error.message
        );

        if (error.name === "ValidationError") {
            return res.status(400).send({
                message: error.message
            });
        }

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

// Endpoint to remove a pet listing by admin
const RemovePet = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate pet ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({
                message: "Invalid pet ID"
            });
        }

        // Soft delete the pet listing
        const removedPet = await petModel.findOneAndUpdate(
            {
                _id: id,
                status: { $ne: "REMOVED" }
            },
            {
                $set: {
                    status: "REMOVED",
                    removedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        // Handle missing or already removed listings
        if (!removedPet) {
            const petExists = await petModel.exists({
                _id: id
            });

            if (!petExists) {
                return res.status(404).send({
                    message: "Pet listing not found"
                });
            }

            return res.status(409).send({
                message: "Pet listing has already been removed"
            });
        }

        await adoptionModel.updateMany(
            { pet: id, status: "PENDING" },
            { $set: { status: "REJECTED" } }
        );

        return res.status(200).send({
            message: "Pet listing removed successfully",
            pet: removedPet
        });
    }
    catch (error) {
        console.error(
            "Failed to remove pet listing:",
            error.message
        );

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

// Endpoint to retrieve reported pet listings
const GetReports = async (req, res) => {
    try {
        const { page = 1 } = req.query;

        // Validate page number
        const pageNumber = Number(page);

        if (
            !Number.isSafeInteger(pageNumber) ||
            pageNumber < 1 ||
            pageNumber > Math.floor(Number.MAX_SAFE_INTEGER / 10)
        ) {
            return res.status(400).send({
                message: "Page must be a valid positive integer"
            });
        }

        const limit = 10;
        const skip = (pageNumber - 1) * limit;

        // Retrieve listings having at least one report
        const filters = {
            "reports.0": { $exists: true }
        };

        const [pets, totalReportedPets] = await Promise.all([
            petModel.find(filters)
                .populate("owner", "name email phone city isBlocked")
                .sort({ updatedAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            petModel.countDocuments(filters)
        ]);

        // Include report count for each listing
        const reportedPets = pets.map((pet) => ({
            ...pet,
            reportCount: pet.reports.length
        }));

        return res.status(200).send({
            message: "Reported pet listings fetched successfully",
            totalReportedPets: totalReportedPets,
            currentPage: pageNumber,
            totalPages: Math.ceil(totalReportedPets / limit),
            pets: reportedPets
        });
    }
    catch (error) {
        console.error(
            "Failed to retrieve reported listings:",
            error.message
        );

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};
// Endpoint to dismiss reports against a pet listing
const DismissReports = async (req, res) => {
    try {
        const { id } = req.params;

        // Validate pet ID
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({
                message: "Invalid pet ID"
            });
        }

        // Atomically clear reports
        const updatedPet = await petModel.findOneAndUpdate(
            {
                _id: id,
                "reports.0": { $exists: true }
            },
            {
                $set: {
                    reports: []
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        // Handle missing pet or empty reports
        if (!updatedPet) {
            const petExists = await petModel.exists({
                _id: id
            });

            if (!petExists) {
                return res.status(404).send({
                    message: "Pet listing not found"
                });
            }

            return res.status(409).send({
                message: "No reports available to dismiss"
            });
        }

        return res.status(200).send({
            message: "Pet listing reports dismissed successfully",
            pet: updatedPet
        });
    }
    catch (error) {
        console.error(
            "Failed to dismiss pet listing reports:",
            error.message
        );

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

// Endpoint to retrieve adoption/sale-interest applications for admins
const GetAdminApplications = async (req, res) => {
    try {
        const { status, page = 1 } = req.query;
        const allowedStatuses = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"];

        const filters = {};
        if (status && status !== "ALL") {
            if (!allowedStatuses.includes(status)) {
                return res.status(400).send({ message: "Invalid application status" });
            }
            filters.status = status;
        }

        const pageNumber = Number(page);
        if (!Number.isSafeInteger(pageNumber) || pageNumber < 1) {
            return res.status(400).send({ message: "Page must be a positive integer" });
        }

        const limit = 10;
        const skip = (pageNumber - 1) * limit;

        const [applications, totalApplications] = await Promise.all([
            adoptionModel.find(filters)
                .populate("pet", "name species breed city listingType status images")
                .populate("applicant", "name email city")
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(limit),
            adoptionModel.countDocuments(filters)
        ]);

        return res.status(200).send({
            message: "Applications fetched successfully",
            totalApplications,
            currentPage: pageNumber,
            totalPages: Math.ceil(totalApplications / limit),
            applications
        });
    }
    catch (error) {
        console.error("Failed to retrieve admin applications:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// Endpoint for exact MongoDB aggregation overview counts
const GetAdminAnalyticsOverview = async (req, res) => {
    try {
        const [
            totalUsers,
            totalApplications,
            statusAgg,
            speciesAgg,
            typeAgg,
            totalReportedPets
        ] = await Promise.all([
            userModel.countDocuments(),
            adoptionModel.countDocuments(),
            petModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
            petModel.aggregate([{ $group: { _id: "$species", count: { $sum: 1 } } }]),
            petModel.aggregate([{ $group: { _id: "$listingType", count: { $sum: 1 } } }]),
            petModel.countDocuments({ "reports.0": { $exists: true } })
        ]);

        const byStatus = { PENDING: 0, APPROVED: 0, REJECTED: 0, CLOSED: 0, REMOVED: 0 };
        statusAgg.forEach((row) => {
            if (row._id && row._id in byStatus) byStatus[row._id] = row.count;
        });

        const bySpecies = { DOG: 0, CAT: 0, BIRD: 0, OTHER: 0 };
        speciesAgg.forEach((row) => {
            if (row._id && row._id in bySpecies) bySpecies[row._id] = row.count;
        });

        const byListingType = { ADOPTION: 0, REHOMING: 0, SALE: 0 };
        typeAgg.forEach((row) => {
            if (row._id && row._id in byListingType) byListingType[row._id] = row.count;
        });

        const totalPets = Object.values(byStatus).reduce((sum, n) => sum + n, 0);

        return res.status(200).send({
            message: "Analytics overview fetched successfully",
            totalUsers,
            totalPets,
            totalApplications,
            totalReportedPets,
            byStatus,
            bySpecies,
            byListingType
        });
    }
    catch (error) {
        console.error("Failed to retrieve analytics overview:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// Endpoint for grouped historical activity across users, listings, approvals, and reports
const GetAdminAnalyticsActivity = async (req, res) => {
    try {
        const range = req.query.range || "30d";
        const daysMap = { "7d": 7, "30d": 30, "90d": 90, all: null };
        if (!(range in daysMap)) {
            return res.status(400).send({ message: "Invalid range. Use 7d, 30d, 90d, or all" });
        }

        const dateFilter = {};
        if (daysMap[range]) {
            const since = new Date();
            since.setDate(since.getDate() - (daysMap[range] - 1));
            since.setHours(0, 0, 0, 0);
            dateFilter.$gte = since;
        }

        const matchCreated = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
        const matchApproved = Object.keys(dateFilter).length
            ? { approvedAt: dateFilter }
            : { approvedAt: { $exists: true, $ne: null } };

        const [usersByDay, petsByDay, approvalsByDay] = await Promise.all([
            userModel.aggregate([
                { $match: matchCreated },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            petModel.aggregate([
                { $match: matchCreated },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            petModel.aggregate([
                { $match: matchApproved },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$approvedAt" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ])
        ]);

        return res.status(200).send({
            message: "Analytics activity fetched successfully",
            range,
            users: usersByDay,
            listings: petsByDay,
            approvals: approvalsByDay
        });
    }
    catch (error) {
        console.error("Failed to retrieve analytics activity:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

module.exports = {
    GetAllUsers,
    BlockUser,
    GetAdminPets,
    ReviewPet,
    RemovePet,
    GetReports,
    DismissReports,
    GetAdminApplications,
    GetAdminAnalyticsOverview,
    GetAdminAnalyticsActivity
};