const favoriteModel = require("../Model/favoritesSchema");
const petModel = require("../Model/petSchema");
const userModel = require("../Model/userSchema");
const mongoose = require("mongoose");

// Endpoint to retrieve favorite pets
const GetFavorites = async (req, res) => {
    try {
        const userId = req.user.id;

        // Step 1: Retrieve the user's favorites
        const data = await favoriteModel
            .find({ user: userId })
            .populate({
                path: "pet",
                match: { status: "APPROVED" },
                select: "name species breed gender images.url city region country countryCode ageMonths listingType price currency status owner",
                populate: {
                    path: "owner",
                    select: "isBlocked"
                }
            })
            .sort({ createdAt: -1 });

        // Step 2: Exclude unavailable pet listings and listings from blocked owners
        const favorites = data
            .filter(
                favorite =>
                    favorite.pet !== null &&
                    favorite.pet.owner &&
                    !favorite.pet.owner.isBlocked
            )
            .map(favorite => {
                const favObj = favorite.toObject();
                if (favObj.pet && favObj.pet.owner && typeof favObj.pet.owner === "object") {
                    favObj.pet.owner = favObj.pet.owner._id;
                }
                return favObj;
            });

        // Step 3: Return favorite pets
        return res.status(200).send({
            message: favorites.length > 0
                ? "Favorite pets fetched successfully"
                : "No favorite pets found",
            totalFavorites: favorites.length,
            favorites: favorites
        });

    }
    catch (error) {
        console.error("Fetching favorites failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

const AddFavorite = async (req, res) => {
    try {
        const userId = req.user.id;
        const petId = req.params.petId;

        // Step 1: Validate pet ID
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

        // Step 3: Check listing status
        if (pet.status !== "APPROVED") {
            return res.status(400).send({
                message: "Only approved pet listings can be added to favorites"
            });
        }

        // Step 3b: Refuse favorites on listings from blocked owners
        const owner = await userModel.findById(pet.owner).select("isBlocked");
        if (!owner || owner.isBlocked) {
            return res.status(403).send({
                message: "This listing is currently unavailable"
            });
        }

        // Step 4: Prepare favorite data
        const favorite_data = {
            user: userId,
            pet: petId
        };

        // Step 5: Save favorite
        const data = await favoriteModel.create(favorite_data);

        return res.status(201).send({
            message: "Pet added to favorites successfully",
            favorite: data
        });
    }
    catch (error) {

        // Handle duplicate favorites
        if (error.code === 11000) {
            return res.status(409).send({
                message: "Pet is already in your favorites"
            });
        }

        console.error("Adding favorite failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

const RemoveFavorite = async (req, res) => {
    try {
        const userId = req.user.id;
        const petId = req.params.petId;

        // Step 1: Validate pet ID
        if (!mongoose.isValidObjectId(petId)) {
            return res.status(400).send({
                message: "Invalid Pet ID"
            });
        }

        // Step 2: Find and remove the favorite
        const data = await favoriteModel.findOneAndDelete({
            user: userId,
            pet: petId
        });

        // Step 3: Check whether favorite exists
        if (!data) {
            return res.status(404).send({
                message: "Pet not found in your favorites"
            });
        }

        // Step 4: Return success response
        return res.status(200).send({
            message: "Pet removed from favorites successfully"
        });

    }
    catch (error) {
        console.error("Removing favorite failed:", error);

        return res.status(500).send({
            message: "Internal server error"
        });
    }
};

module.exports = { GetFavorites, AddFavorite, RemoveFavorite };
