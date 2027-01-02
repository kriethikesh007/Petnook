const petModel = require("../Model/petSchema");
const userModel = require("../Model/userSchema");
const adoptionModel = require("../Model/adoptionSchema");
const escapeRegex = require("../Utils/escapeRegex");
const { isValidCurrencyCode, validateCurrencyPrice } = require("../Utils/currency");
const { normalizeLocationFields, validateLocationHierarchy } = require("../Utils/location");
const imagekit = require("../Config/imagekit");
const { toFile } = require("@imagekit/nodejs");
const crypto = require("crypto");
const path = require("path");
const mongoose = require("mongoose");

const ALLOWED_LISTING_TYPES = new Map([
    ["ADOPTION", "ADOPTION"],
    ["REHOMING", "REHOMING"],
    ["SALE", "SALE"]
]);
const ALLOWED_SPECIES = new Map([
    ["DOG", "DOG"],
    ["CAT", "CAT"],
    ["BIRD", "BIRD"],
    ["OTHER", "OTHER"]
]);

const ALLOWED_PET_SORTS = new Map([
    ["newest", { createdAt: -1, _id: -1 }],
    ["oldest", { createdAt: 1, _id: 1 }],
    ["name", { name: 1, _id: 1 }],
    ["price_asc", { price: 1, _id: 1 }],
    ["price_desc", { price: -1, _id: -1 }]
]);

const ALLOWED_PET_GENDERS = new Map([
    ["MALE", "MALE"],
    ["FEMALE", "FEMALE"]
]);

const ALLOWED_AGE_FILTERS = new Map([
    ["YOUNG", { $lt: 12 }],
    ["ADULT", { $gte: 12, $lt: 60 }],
    ["SENIOR", { $gte: 60 }]
]);

//Endpoint to Retrieve all the pets
const GetPets = async (req, res) => {
    try {
        const {
            listingType,
            species,
            city,
            region,
            regionCode,
            countryCode,
            q,
            age,
            gender,
            currency,
            minPrice,
            maxPrice,
            sort = "newest",
            page = 1
        } = req.query;
        const blockedOwnerIds = await userModel.distinct("_id", { isBlocked: true });
        const safeBlockedIds = blockedOwnerIds
            .filter((id) => mongoose.isValidObjectId(id))
            .map((id) => new mongoose.Types.ObjectId(String(id)));

        const filters = {
            status: "APPROVED",
            owner: { $nin: safeBlockedIds }
        };

        if (typeof listingType === "string") {
            const normalizedType = listingType.trim().toUpperCase();
            if (ALLOWED_LISTING_TYPES.has(normalizedType)) {
                filters.listingType = ALLOWED_LISTING_TYPES.get(normalizedType);
            }
        }
        if (typeof species === "string") {
            const normalizedSpecies = species.trim().toUpperCase();
            if (ALLOWED_SPECIES.has(normalizedSpecies)) {
                filters.species = ALLOWED_SPECIES.get(normalizedSpecies);
            }
        }
        if (typeof countryCode === "string" && countryCode.trim()) {
            const ccMatch = /^([A-Z]{2})$/.exec(countryCode.trim().toUpperCase());
            if (!ccMatch) {
                return res.status(400).send({
                    message: "Country code must be a valid 2-letter ISO code"
                });
            }
            filters.countryCode = { $eq: String(ccMatch[1]) };
        }
        if (typeof regionCode === "string" && regionCode.trim()) {
            const safeRegionCode = regionCode.trim().slice(0, 32);
            filters.regionCode = new RegExp(`^${escapeRegex(safeRegionCode)}$`, "i");
        }
        if (typeof region === "string" && region.trim()) {
            const safeRegionPattern = new RegExp(`^${escapeRegex(region.trim().slice(0, 120))}$`, "i");
            filters.region = safeRegionPattern;
        }
        if (typeof city === "string" && city.trim()) {
            const safeCityPattern = new RegExp(`^${escapeRegex(city.trim().slice(0, 120))}$`, "i");
            filters.city = safeCityPattern;
        }
        if (typeof q === "string" && q.trim()) {
            const safeQueryPattern = new RegExp(escapeRegex(q.trim().slice(0, 120)), "i");
            filters.name = safeQueryPattern;
        }

        // Server-side age filter (primitive allowlist only)
        if (age !== undefined && age !== "" && age !== "ALL") {
            if (typeof age !== "string") {
                return res.status(400).send({ message: "Invalid age filter" });
            }
            const normalizedAge = age.trim().toUpperCase();
            if (normalizedAge !== "ALL") {
                if (!ALLOWED_AGE_FILTERS.has(normalizedAge)) {
                    return res.status(400).send({ message: "Invalid age filter" });
                }
                filters.ageMonths = ALLOWED_AGE_FILTERS.get(normalizedAge);
            }
        }

        // Server-side gender filter (primitive allowlist only)
        if (gender !== undefined && gender !== "" && gender !== "ALL") {
            if (typeof gender !== "string") {
                return res.status(400).send({ message: "Invalid gender filter" });
            }
            const normalizedGender = gender.trim().toUpperCase();
            if (normalizedGender !== "ALL") {
                if (!ALLOWED_PET_GENDERS.has(normalizedGender)) {
                    return res.status(400).send({ message: "Invalid gender filter" });
                }
                filters.gender = ALLOWED_PET_GENDERS.get(normalizedGender);
            }
        }

        // Validate sort allowlist (primitive only)
        if (typeof sort !== "string" || !ALLOWED_PET_SORTS.has(sort)) {
            return res.status(400).send({
                message: "Invalid sort parameter"
            });
        }
        const isPriceSort = sort === "price_asc" || sort === "price_desc";
        const sortSpec = ALLOWED_PET_SORTS.get(sort);

        // Validate currency (primitive only)
        let safeCurrency = "";
        if (currency !== undefined && currency !== "") {
            if (typeof currency !== "string") {
                return res.status(400).send({
                    message: "Currency must be a valid ISO 4217 code"
                });
            }
            const candidate = currency.trim().toUpperCase();
            if (!isValidCurrencyCode(candidate)) {
                return res.status(400).send({
                    message: `Unsupported ISO 4217 currency code: ${candidate}`
                });
            }
            safeCurrency = candidate;
            filters.currency = { $eq: safeCurrency };
        }

        // Validate price range bounds (require explicit currency to avoid cross-currency comparison)
        const hasMinPrice = minPrice !== undefined && minPrice !== "";
        const hasMaxPrice = maxPrice !== undefined && maxPrice !== "";
        if ((hasMinPrice || hasMaxPrice || isPriceSort) && !safeCurrency) {
            return res.status(400).send({
                message: "Choose a currency to compare prices."
            });
        }

        if (hasMinPrice || hasMaxPrice) {
            const priceFilter = {};
            if (hasMinPrice) {
                if (typeof minPrice !== "string" && typeof minPrice !== "number") {
                    return res.status(400).send({ message: "Minimum price must be a non-negative number" });
                }
                const parsedMin = Number(minPrice);
                if (!Number.isFinite(parsedMin) || parsedMin < 0) {
                    return res.status(400).send({ message: "Minimum price must be a non-negative number" });
                }
                priceFilter.$gte = parsedMin;
            }
            if (hasMaxPrice) {
                if (typeof maxPrice !== "string" && typeof maxPrice !== "number") {
                    return res.status(400).send({ message: "Maximum price must be a non-negative number" });
                }
                const parsedMax = Number(maxPrice);
                if (!Number.isFinite(parsedMax) || parsedMax < 0) {
                    return res.status(400).send({ message: "Maximum price must be a non-negative number" });
                }
                priceFilter.$lte = parsedMax;
            }
            if (
                priceFilter.$gte !== undefined &&
                priceFilter.$lte !== undefined &&
                priceFilter.$gte > priceFilter.$lte
            ) {
                return res.status(400).send({ message: "Minimum price cannot exceed maximum price" });
            }
            filters.price = priceFilter;
        }

        if (typeof page !== "string" && typeof page !== "number") {
            return res.status(400).send({
                message: "Page must be a positive integer"
            });
        }

        const pageNumber = Number(page);

        if (!Number.isSafeInteger(pageNumber) || pageNumber < 1) {
            return res.status(400).send({
                message: "Page must be a positive integer"
            });
        }

        const limit = 10;
        const skip = (pageNumber - 1) * limit;

        const [data, total] = await Promise.all([
            petModel
                .find(filters)
                .select("-reports -rejectionReason")
                .sort(sortSpec)
                .skip(skip)
                .limit(limit),
            petModel.countDocuments(filters)
        ]);

        return res.status(200).send({
            message: "Pets fetched successfully",
            currentPage: pageNumber,
            totalPages: Math.ceil(total / limit),
            totalPets: total,
            pets: data
        });

    }
    catch (error) {
        console.log(error);
        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

//Endpoint to Retrieve a specific pet by id
const GetPetById = async (req, res) => {
    try {
        const petId = req.params.id;

        if (!mongoose.isValidObjectId(petId)) {
            return res.status(400).send({
                message: "Invalid Pet ID"
            });
        }

        const data = await petModel
            .findOne({
                _id: petId,
                status: "APPROVED"
            })
            .select("-reports -rejectionReason")
            .populate("owner", "isBlocked");

        if (!data || !data.owner || data.owner.isBlocked) {
            return res.status(404).send({
                message: "No pet listings found"
            });
        }

        const pet = data.toObject();
        pet.owner = pet.owner._id;

        return res.status(200).send({
            message: "Data of pet has been fetched successfully",
            pet: pet
        });
    }
    catch (error) {
        console.log(error);
        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

// Function to delete uploaded images from ImageKit
const cleanupImageKitFiles = async (images = []) => {
    await Promise.all(
        images.map((image) =>
            imagekit.files.delete(image.fileId)
                .catch((error) => {
                    console.error(
                        `ImageKit cleanup failed for ${image.fileId}:`,
                        error.message
                    );
                })
        )
    );
};

// Function to upload images to ImageKit
const uploadImagesToImageKit = async (files = []) => {

    const uploadResults = await Promise.allSettled(
        files.map(async (file) => {

            const result = await imagekit.files.upload({
                file: await toFile(file.buffer, file.originalname),
                fileName: `petnook-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`,
                folder: "/petnook/pets"
            });

            return {
                url: result.url,
                fileId: result.fileId
            };
        })
    );

    // Collect successfully uploaded images
    const uploadedImages = uploadResults
        .filter((result) => result.status === "fulfilled")
        .map((result) => result.value);

    // Check whether any upload failed
    const failedUpload = uploadResults.find(
        (result) => result.status === "rejected"
    );

    if (failedUpload) {
        // Delete images that uploaded successfully
        await cleanupImageKitFiles(uploadedImages);

        throw failedUpload.reason;
    }

    return uploadedImages;
};



//Endpoint to create an Pet
const CreatePet = async (req, res) => {
    let uploadedImages = [];
    try {
        const owner = req.user.id;

        const files = req.files;
        if (!files || files.length === 0) {
            return res.status(400).send({
                message: "At least one image is required"
            });
        }

        const rawLocation = normalizeLocationFields({
            city: req.body.city,
            region: req.body.region,
            regionCode: req.body.regionCode,
            country: req.body.country,
            countryCode: req.body.countryCode,
            locationId: req.body.locationId,
            cityId: req.body.cityId
        });
        const locCheck = validateLocationHierarchy(rawLocation);
        if (!locCheck.valid) {
            return res.status(400).send({
                message: locCheck.error,
                errors: [{ field: locCheck.field, message: locCheck.error }]
            });
        }
        const location = locCheck.location;

        let salePrice;
        let saleCurrency;
        if (req.body.listingType === "SALE") {
            const currencyCheck = validateCurrencyPrice(req.body.price, req.body.currency);
            if (!currencyCheck.valid) {
                return res.status(400).send({
                    message: currencyCheck.error,
                    errors: [{ field: "currency", message: currencyCheck.error }]
                });
            }
            salePrice = currencyCheck.price;
            saleCurrency = currencyCheck.currency;
        }

        const pet_data = {
            name: req.body.name,
            species: req.body.species,
            breed: req.body.breed,
            gender: req.body.gender,
            description: req.body.description,
            city: location.city,
            region: location.region,
            regionCode: location.regionCode,
            country: location.country,
            countryCode: location.countryCode,
            locationId: location.locationId,
            cityId: location.cityId,
            ageMonths: req.body.ageMonths,
            listingType: req.body.listingType,

            price: salePrice,
            currency: saleCurrency,

            rehomingReason: req.body.listingType === "REHOMING"
                ? req.body.rehomingReason
                : undefined,

            owner: owner,
            status: "PENDING"
        };

        // Step 1: Create a Mongoose document
        const pet = new petModel(pet_data);

        // Step 2: Validate everything except images
        await pet.validate({ pathsToSkip: ["images"] });

        // Step 3: Upload images to ImageKit
        uploadedImages = await uploadImagesToImageKit(files);

        // Step 4: Attach uploaded images
        pet.images = uploadedImages;

        // Step 5: Save to MongoDB
        const data = await pet.save();

        return res.status(201).send({
            message: "Pets data successfully uploaded",
            pet: data
        });

    }
    catch (error) {

        //Calling the clean-up function
        await cleanupImageKitFiles(uploadedImages);

        // Handle Mongoose validation errors
        if (error.name === "ValidationError") {
            const errors = Object.values(error.errors).map((err) => ({
                field: err.path,
                message: err.message
            }));

            return res.status(400).send({
                message: "Pet validation failed",
                errors: errors
            });
        }

        // Handle Mongoose casting errors
        if (error.name === "CastError") {
            return res.status(400).send({
                message: `Invalid value for ${error.path}`
            });
        }


        console.log(error);
        return res.status(500).send({
            message: "Internal server error"
        });
    }
}

//Endpoint to update an Pet
const UpdatePet = async (req, res) => {
    let uploadedImages = [];

    try {
        // Step 1: Validate pet ID
        const petId = req.params.id;

        if (!mongoose.isValidObjectId(petId)) {
            return res.status(400).send({
                message: "Invalid Pet ID"
            });
        }

        // Step 2: Find the existing pet
        const pet = await petModel.findById(petId);

        if (!pet) {
            return res.status(404).send({
                message: "Pet listing not found"
            });
        }

        // Step 3: Verify ownership
        if (pet.owner.toString() !== String(req.user.id)) {
            return res.status(403).send({
                message: "You are not authorized to edit this listing"
            });
        }

        // Step 4: Check whether listing can be edited
        if (pet.status === "CLOSED" || pet.status === "REMOVED") {
            return res.status(403).send({
                message: "Closed or removed listings cannot be edited"
            });
        }

        // Step 5: Store the existing listing type
        const previousListingType = pet.listingType;

        // Step 6: Update only the fields submitted by the user
        const allowedFields = [
            "name",
            "species",
            "breed",
            "gender",
            "description",
            "city",
            "region",
            "regionCode",
            "country",
            "countryCode",
            "locationId",
            "cityId",
            "ageMonths",
            "listingType"
        ];

        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                pet[field] = req.body[field];
            }
        }

        // Validate updated country -> region hierarchy when location fields are touched
        if (
            req.body.countryCode !== undefined ||
            req.body.region !== undefined ||
            req.body.regionCode !== undefined ||
            req.body.country !== undefined
        ) {
            const locCheck = validateLocationHierarchy(
                normalizeLocationFields({
                    city: pet.city,
                    region: pet.region,
                    regionCode: pet.regionCode,
                    country: pet.country,
                    countryCode: pet.countryCode,
                    locationId: pet.locationId,
                    cityId: pet.cityId
                })
            );
            if (!locCheck.valid) {
                return res.status(400).send({
                    message: locCheck.error,
                    errors: [{ field: locCheck.field, message: locCheck.error }]
                });
            }
            pet.region = locCheck.location.region;
            pet.regionCode = locCheck.location.regionCode;
            pet.country = locCheck.location.country;
            pet.countryCode = locCheck.location.countryCode;
        }

        // Step 7: Handle listing-type-specific fields
        if (pet.listingType === "SALE") {
            const nextPrice = req.body.price !== undefined
                ? req.body.price
                : previousListingType === "SALE"
                    ? pet.price
                    : undefined;

            const nextCurrency = req.body.currency !== undefined
                ? (req.body.currency ? String(req.body.currency).trim().toUpperCase() : undefined)
                : previousListingType === "SALE"
                    ? pet.currency
                    : undefined;

            // Enforce valid ISO 4217 currency when transitioning to SALE or when currency is provided
            if (nextCurrency !== undefined || previousListingType !== "SALE") {
                const currencyCheck = validateCurrencyPrice(nextPrice, nextCurrency);
                if (!currencyCheck.valid) {
                    return res.status(400).send({
                        message: currencyCheck.error,
                        errors: [{ field: "currency", message: currencyCheck.error }]
                    });
                }
                pet.price = currencyCheck.price;
                pet.currency = currencyCheck.currency;
            } else {
                pet.price = nextPrice;
            }

            pet.rehomingReason = undefined;
        }
        else if (pet.listingType === "REHOMING") {

            if (req.body.rehomingReason !== undefined) {
                pet.rehomingReason = req.body.rehomingReason;
            }
            else if (previousListingType !== "REHOMING") {
                pet.rehomingReason = undefined;
            }

            pet.price = undefined;
            pet.currency = undefined;
        }
        else {
            pet.price = undefined;
            pet.currency = undefined;
            pet.rehomingReason = undefined;
        }

        // Step 8: Validate updated pet details
        await pet.validate({ pathsToSkip: ["images"] });

        // Step 9: Replace images only if new images are uploaded
        const oldImages = pet.images.map(image => ({
            fileId: image.fileId
        }));

        if (req.files && req.files.length > 0) {
            uploadedImages = await uploadImagesToImageKit(req.files);
            pet.images = uploadedImages;
        }

        // Step 10: Send listing back for admin approval
        pet.status = "PENDING";

        // Step 11: Save updated listing
        const updatedPet = await pet.save();

        // Step 12: Delete old images after successful database update
        if (uploadedImages.length > 0) {
            await cleanupImageKitFiles(oldImages);
        }

        const petResponse = updatedPet.toObject();
        delete petResponse.reports;

        return res.status(200).send({
            message: "Pet listing updated successfully and sent for approval",
            pet: petResponse
        });

    }
    catch (error) {

        // Clean up newly uploaded images if database update fails
        await cleanupImageKitFiles(uploadedImages);

        // Handle Mongoose validation errors
        if (error.name === "ValidationError") {
            const errors = Object.values(error.errors).map(err => ({
                field: err.path,
                message: err.message
            }));

            return res.status(400).send({
                message: "Pet validation failed",
                errors: errors
            });
        }

        // Handle Mongoose casting errors
        if (error.name === "CastError") {
            return res.status(400).send({
                message: `Invalid value for ${error.path}`
            });
        }

        console.error("Pet update failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

//Endpoint to delete an Pet
const DeletePet = async (req, res) => {
    try {
        // Step 1: Validate pet ID
        const petId = req.params.id;

        if (!mongoose.isValidObjectId(petId)) {
            return res.status(400).send({
                message: "Invalid Pet ID"
            });
        }

        // Step 2: Find the pet listing
        const pet = await petModel.findById(petId);

        if (!pet) {
            return res.status(404).send({
                message: "Pet listing not found"
            });
        }

        // Step 3: Verify ownership
        if (pet.owner.toString() !== String(req.user.id)) {
            return res.status(403).send({
                message: "You are not authorized to delete this listing"
            });
        }

        // Step 4: Check whether already removed
        if (pet.status === "REMOVED") {
            return res.status(400).send({
                message: "Pet listing has already been removed"
            });
        }

        // Step 5: Mark listing as removed
        pet.status = "REMOVED";
        pet.removedAt = new Date();

        await pet.save();

        await adoptionModel.updateMany(
            { pet: petId, status: "PENDING" },
            { $set: { status: "REJECTED" } }
        );

        return res.status(200).send({
            message: "Pet listing deleted successfully"
        });

    }
    catch (error) {
        console.error("Pet deletion failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

//Endpoint to set status to closed
const ClosePetListing = async (req, res) => {
    try {
        // Step 1: Validate pet ID
        const petId = req.params.id;

        if (!mongoose.isValidObjectId(petId)) {
            return res.status(400).send({
                message: "Invalid Pet ID"
            });
        }

        // Step 2: Find the pet listing
        const pet = await petModel.findById(petId);

        if (!pet) {
            return res.status(404).send({
                message: "Pet listing not found"
            });
        }

        // Step 3: Verify ownership
        if (pet.owner.toString() !== String(req.user.id)) {
            return res.status(403).send({
                message: "You are not authorized to close this listing"
            });
        }

        // Step 4: Check current status
        if (pet.status === "CLOSED" || pet.status === "REMOVED") {
            return res.status(400).send({
                message: "This listing cannot be closed"
            });
        }

        // Step 5: Close the listing
        pet.status = "CLOSED";
        pet.closedAt = new Date();

        await pet.save();

        await adoptionModel.updateMany(
            { pet: petId, status: "PENDING" },
            { $set: { status: "REJECTED" } }
        );

        const petResponse = pet.toObject();
        delete petResponse.reports;

        return res.status(200).send({
            message: "Pet listing closed successfully",
            pet: petResponse
        });

    }
    catch (error) {
        console.error("Pet listing closure failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

//Endpoint to Report an listing
const ReportPet = async (req, res) => {
    try {

        // Step 1: Validate pet ID
        const petId = req.params.id;

        if (!mongoose.isValidObjectId(petId)) {
            return res.status(400).send({
                message: "Invalid Pet ID"
            });
        }

        // Step 2: Validate report reason
        const reason = req.body?.reason;

        if (typeof reason !== "string" || !reason.trim()) {
            return res.status(400).send({
                message: "A valid report reason is required"
            });
        }

        // Step 3: Find the pet listing
        const pet = await petModel.findById(petId);

        if (!pet) {
            return res.status(404).send({
                message: "Pet listing not found"
            });
        }

        // Step 4: Check listing status
        if (pet.status !== "APPROVED") {
            return res.status(400).send({
                message: "Only approved listings can be reported"
            });
        }

        // Step 5: Prevent owner from reporting own listing
        if (pet.owner.toString() === String(req.user.id)) {
            return res.status(403).send({
                message: "You cannot report your own listing"
            });
        }

        // Step 6: Prevent duplicate reports
        const alreadyReported = pet.reports.some(
            report => report.reportedBy.toString() === String(req.user.id)
        );

        if (alreadyReported) {
            return res.status(409).send({
                message: "You have already reported this listing"
            });
        }

        // Step 7: Add the report
        pet.reports.push({
            reportedBy: req.user.id,
            reason: reason.trim()
        });

        await pet.save();

        return res.status(201).send({
            message: "Pet listing reported successfully"
        });

    }
    catch (error) {
        console.error("Pet report failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};


module.exports = { GetPets, GetPetById, CreatePet, UpdatePet, DeletePet, ClosePetListing, ReportPet };