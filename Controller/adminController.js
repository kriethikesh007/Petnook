const userModel = require("../Model/userSchema");
const mongoose = require("mongoose");
const petModel = require("../Model/petSchema");
const adoptionModel = require("../Model/adoptionSchema");
const escapeRegex = require("../Utils/escapeRegex");

const ALLOWED_PET_STATUSES = new Map([
    ["ALL", "ALL"],
    ["PENDING", "PENDING"],
    ["APPROVED", "APPROVED"],
    ["REJECTED", "REJECTED"],
    ["CLOSED", "CLOSED"],
    ["REMOVED", "REMOVED"]
]);

const ALLOWED_PET_SPECIES = new Map([
    ["DOG", "DOG"],
    ["CAT", "CAT"],
    ["BIRD", "BIRD"],
    ["OTHER", "OTHER"]
]);

const ALLOWED_PET_TYPES = new Map([
    ["ADOPTION", "ADOPTION"],
    ["REHOMING", "REHOMING"],
    ["SALE", "SALE"]
]);

const ALLOWED_APP_STATUSES = new Map([
    ["PENDING", "PENDING"],
    ["APPROVED", "APPROVED"],
    ["REJECTED", "REJECTED"],
    ["WITHDRAWN", "WITHDRAWN"]
]);

const ALLOWED_APP_TYPES = new Map([
    ["ADOPTION", "ADOPTION"],
    ["SALE_INTEREST", "SALE_INTEREST"]
]);

const parsePagination = (rawPage, rawLimit, defaultLimit = 10, maxLimit = 50) => {
    if (rawPage !== undefined && typeof rawPage !== "string" && typeof rawPage !== "number") {
        return { error: "Page must be a valid positive integer" };
    }
    const pageNumber = Number(rawPage ?? 1);
    if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > 100000) {
        return { error: "Page must be a valid positive integer" };
    }
    if (rawLimit !== undefined && typeof rawLimit !== "string" && typeof rawLimit !== "number") {
        return { error: "Limit must be a positive integer" };
    }
    const parsedLimit = rawLimit === undefined ? defaultLimit : Number(rawLimit);
    if (!Number.isSafeInteger(parsedLimit) || parsedLimit < 1) {
        return { error: "Limit must be a positive integer" };
    }
    const limit = Math.min(maxLimit, parsedLimit);
    return { pageNumber, limit, skip: (pageNumber - 1) * limit };
};

const maskPhone = (phone) => {
    if (typeof phone !== "string" || phone.length < 4) return "••••";
    return `${"•".repeat(Math.max(2, phone.length - 4))}${phone.slice(-4)}`;
};

const ALLOWED_USER_ROLES = new Map([
    ["USER", "USER"],
    ["ADMIN", "ADMIN"]
]);

// Endpoint to retrieve registered users with server-side search, filter, sort, and pagination
const GetAllUsers = async (req, res) => {
    try {
        const { q, role, status, sort = "newest", page = 1, limit } = req.query;
        const filters = {};

        if (typeof role === "string" && ALLOWED_USER_ROLES.has(role)) {
            filters.role = ALLOWED_USER_ROLES.get(role);
        }
        if (typeof status === "string") {
            if (status === "ACTIVE") filters.isBlocked = false;
            else if (status === "BLOCKED") filters.isBlocked = true;
        }
        if (typeof q === "string" && q.trim()) {
            const safePattern = new RegExp(escapeRegex(q.trim().slice(0, 120)), "i");
            filters.$or = [
                { name: safePattern },
                { email: safePattern },
                { city: safePattern },
                { country: safePattern }
            ];
        }

        let sortSpec = { createdAt: -1, _id: -1 };
        if (sort === "oldest") sortSpec = { createdAt: 1, _id: 1 };
        else if (sort === "name") sortSpec = { name: 1, _id: 1 };

        const pagination = parsePagination(page, limit, limit ? 10 : 50, 50);
        if (pagination.error) {
            return res.status(400).send({ message: pagination.error });
        }

        const [users, totalUsers] = await Promise.all([
            userModel.find(filters)
                .select("name email phone city region regionCode country countryCode cityId role isBlocked createdAt updatedAt")
                .sort(sortSpec)
                .skip(pagination.skip)
                .limit(pagination.limit),
            userModel.countDocuments(filters)
        ]);

        return res.status(200).send({
            message: "Users fetched successfully",
            totalUsers,
            currentPage: pagination.pageNumber,
            totalPages: Math.max(1, Math.ceil(totalUsers / pagination.limit)),
            limit: pagination.limit,
            users
        });
    }
    catch (error) {
        console.error("Failed to retrieve users:", error.message);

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
        const targetId = new mongoose.Types.ObjectId(String(id));
        const nextBlocked = isBlocked === true;
        const updatedUser = await userModel.findOneAndUpdate(
            {
                _id: targetId,
                role: "USER",
                isBlocked: { $ne: nextBlocked }
            },
            {
                $set: { isBlocked: nextBlocked },
                $inc: { tokenVersion: 1 }
            },
            {
                returnDocument: "after",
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
            limit = 10,
            q,
            species,
            listingType,
            city,
            region,
            regionCode,
            countryCode,
            sort = "newest"
        } = req.query;

        if (typeof status !== "string" || !ALLOWED_PET_STATUSES.has(status)) {
            return res.status(400).send({
                message: "Invalid listing status"
            });
        }
        const safeStatus = ALLOWED_PET_STATUSES.get(status);

        const pagination = parsePagination(page, limit, 10, 50);
        if (pagination.error) {
            return res.status(400).send({
                message: pagination.error
            });
        }

        const filters = safeStatus === "ALL" ? {} : { status: safeStatus };

        if (typeof species === "string" && ALLOWED_PET_SPECIES.has(species)) {
            filters.species = ALLOWED_PET_SPECIES.get(species);
        }
        if (typeof listingType === "string" && ALLOWED_PET_TYPES.has(listingType)) {
            filters.listingType = ALLOWED_PET_TYPES.get(listingType);
        }
        if (typeof countryCode === "string") {
            const cc = countryCode.trim().toUpperCase();
            if (/^[A-Z]{2}$/.test(cc)) {
                filters.countryCode = cc;
            }
        }
        if (typeof regionCode === "string" && regionCode.trim()) {
            filters.regionCode = new RegExp(`^${escapeRegex(regionCode.trim().slice(0, 32))}$`, "i");
        }
        if (typeof region === "string" && region.trim()) {
            filters.region = new RegExp(escapeRegex(region.trim().slice(0, 120)), "i");
        }
        if (typeof city === "string" && city.trim()) {
            filters.city = new RegExp(escapeRegex(city.trim().slice(0, 120)), "i");
        }
        if (typeof q === "string" && q.trim()) {
            const safePattern = new RegExp(escapeRegex(q.trim().slice(0, 120)), "i");
            const matchingOwners = await userModel.distinct("_id", { name: safePattern });
            const orConditions = [
                { name: safePattern },
                { breed: safePattern },
                { city: safePattern },
                { country: safePattern },
                { region: safePattern }
            ];
            if (matchingOwners.length > 0) {
                orConditions.push({ owner: { $in: matchingOwners } });
            }
            filters.$or = orConditions;
        }

        let sortSpec = { createdAt: -1, _id: -1 };
        if (sort === "oldest") {
            sortSpec = { createdAt: 1, _id: 1 };
        } else if (sort === "name") {
            sortSpec = { name: 1, _id: 1 };
        }

        // Retrieve listings and total count
        const [pets, totalPets] = await Promise.all([
            petModel.find(filters)
                .populate("owner", "name email phone city country countryCode isBlocked")
                .sort(sortSpec)
                .skip(pagination.skip)
                .limit(pagination.limit),

            petModel.countDocuments(filters)
        ]);

        return res.status(200).send({
            message: "Pet listings fetched successfully",
            status: safeStatus,
            totalPets: totalPets,
            currentPage: pagination.pageNumber,
            totalPages: Math.max(1, Math.ceil(totalPets / pagination.limit)),
            limit: pagination.limit,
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
        const { status, applicationType, q, sort = "newest", page = 1, limit = 10 } = req.query;

        const filters = {};
        if (status && status !== "ALL") {
            if (typeof status !== "string" || !ALLOWED_APP_STATUSES.has(status)) {
                return res.status(400).send({ message: "Invalid application status" });
            }
            filters.status = ALLOWED_APP_STATUSES.get(status);
        }

        if (applicationType && applicationType !== "ALL") {
            if (typeof applicationType !== "string" || !ALLOWED_APP_TYPES.has(applicationType)) {
                return res.status(400).send({ message: "Invalid application type" });
            }
            filters.applicationType = ALLOWED_APP_TYPES.get(applicationType);
        }

        if (typeof q === "string" && q.trim()) {
            const safePattern = new RegExp(escapeRegex(q.trim().slice(0, 120)), "i");
            const [matchingUsers, matchingPets] = await Promise.all([
                userModel.distinct("_id", { $or: [{ name: safePattern }, { email: safePattern }] }),
                petModel.distinct("_id", { $or: [{ name: safePattern }, { breed: safePattern }, { city: safePattern }] })
            ]);
            filters.$or = [
                { applicant: { $in: matchingUsers } },
                { pet: { $in: matchingPets } },
                { housingType: safePattern }
            ];
        }

        const pagination = parsePagination(page, limit, 10, 50);
        if (pagination.error) {
            return res.status(400).send({ message: pagination.error });
        }

        const sortSpec = sort === "oldest" ? { createdAt: 1, _id: 1 } : { createdAt: -1, _id: -1 };

        const [rawApps, totalApplications, statusCountsAgg] = await Promise.all([
            adoptionModel.find(filters)
                .populate({
                    path: "pet",
                    select: "name species breed city region country countryCode listingType price currency status images owner",
                    populate: { path: "owner", select: "name city country" }
                })
                .populate("applicant", "name city country")
                .sort(sortSpec)
                .skip(pagination.skip)
                .limit(pagination.limit)
                .lean(),
            adoptionModel.countDocuments(filters),
            adoptionModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
        ]);

        // Mask applicant contact phone in admin overview responses
        const applications = rawApps.map((app) => ({
            ...app,
            contactPhoneMasked: maskPhone(app.contactPhone),
            contactPhone: undefined
        }));

        const byStatus = { PENDING: 0, APPROVED: 0, REJECTED: 0, WITHDRAWN: 0 };
        statusCountsAgg.forEach((row) => {
            if (row._id && row._id in byStatus) byStatus[row._id] = row.count;
        });

        return res.status(200).send({
            message: "Applications fetched successfully",
            totalApplications,
            currentPage: pagination.pageNumber,
            totalPages: Math.max(1, Math.ceil(totalApplications / pagination.limit)),
            limit: pagination.limit,
            byStatus,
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
            appStatusAgg,
            appTypeAgg,
            totalReportedPets
        ] = await Promise.all([
            userModel.countDocuments(),
            adoptionModel.countDocuments(),
            petModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
            petModel.aggregate([{ $group: { _id: "$species", count: { $sum: 1 } } }]),
            petModel.aggregate([{ $group: { _id: "$listingType", count: { $sum: 1 } } }]),
            adoptionModel.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
            adoptionModel.aggregate([{ $group: { _id: "$applicationType", count: { $sum: 1 } } }]),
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

        const applicationsByStatus = { PENDING: 0, APPROVED: 0, REJECTED: 0, WITHDRAWN: 0 };
        appStatusAgg.forEach((row) => {
            if (row._id && row._id in applicationsByStatus) applicationsByStatus[row._id] = row.count;
        });

        const applicationsByType = { ADOPTION: 0, SALE_INTEREST: 0 };
        appTypeAgg.forEach((row) => {
            if (row._id && row._id in applicationsByType) applicationsByType[row._id] = row.count;
        });

        const totalPets = Object.values(byStatus).reduce((sum, n) => sum + n, 0);

        return res.status(200).send({
            message: "Analytics overview fetched successfully",
            timezone: "UTC",
            totalUsers,
            totalPets,
            totalApplications,
            totalReportedPets,
            byStatus,
            bySpecies,
            byListingType,
            applicationsByStatus,
            applicationsByType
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
        if (typeof range !== "string" || !(range in daysMap)) {
            return res.status(400).send({ message: "Invalid range. Use 7d, 30d, 90d, or all" });
        }

        const dateFilter = {};
        if (daysMap[range]) {
            const since = new Date();
            since.setUTCHours(0, 0, 0, 0);
            since.setUTCDate(since.getUTCDate() - (daysMap[range] - 1));
            dateFilter.$gte = since;
        }

        const matchCreated = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
        const matchApproved = Object.keys(dateFilter).length
            ? { approvedAt: dateFilter }
            : { approvedAt: { $exists: true, $ne: null } };
        const matchReportDate = Object.keys(dateFilter).length
            ? { "reports.createdAt": dateFilter }
            : { "reports.createdAt": { $exists: true, $ne: null } };

        const [usersByDay, petsByDay, approvalsByDay, reportsByDay] = await Promise.all([
            userModel.aggregate([
                { $match: matchCreated },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            petModel.aggregate([
                { $match: matchCreated },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            petModel.aggregate([
                { $match: matchApproved },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$approvedAt", timezone: "UTC" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]),
            petModel.aggregate([
                { $match: { "reports.0": { $exists: true } } },
                { $unwind: "$reports" },
                { $match: matchReportDate },
                { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$reports.createdAt", timezone: "UTC" } }, count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ])
        ]);

        return res.status(200).send({
            message: "Analytics activity fetched successfully",
            timezone: "UTC",
            range,
            users: usersByDay,
            listings: petsByDay,
            approvals: approvalsByDay,
            reports: reportsByDay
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