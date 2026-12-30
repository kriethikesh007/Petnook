require("dotenv").config();
const mongoose = require("mongoose");
const favoriteModel = require("../Model/favoritesSchema");

const dedupeFavorites = async () => {
    if (!process.env.MONGO_URL) {
        throw new Error("MONGO_URL is not set in environment");
    }

    await mongoose.connect(process.env.MONGO_URL);
    console.log("Connected to MongoDB");

    try {
        const duplicates = await favoriteModel.aggregate([
            { $sort: { createdAt: 1, _id: 1 } },
            {
                $group: {
                    _id: { user: "$user", pet: "$pet" },
                    ids: { $push: "$_id" },
                    count: { $sum: 1 }
                }
            },
            { $match: { count: { $gt: 1 } } }
        ]);

        let removedCount = 0;

        for (const group of duplicates) {
            // Keep the oldest record (index 0) and remove the rest
            const idsToDelete = group.ids.slice(1);
            const result = await favoriteModel.deleteMany({
                _id: { $in: idsToDelete }
            });
            removedCount += result.deletedCount;
        }

        console.log(
            `Duplicate groups found: ${duplicates.length}. Records removed: ${removedCount}.`
        );
    } finally {
        await mongoose.disconnect();
        console.log("Disconnected from MongoDB");
    }
};

dedupeFavorites().catch((error) => {
    console.error("Failed to deduplicate favorites:", error.message);
    process.exit(1);
});
