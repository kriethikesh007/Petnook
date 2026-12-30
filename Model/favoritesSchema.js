const mongoose = require("mongoose");

let favoriteSchema = mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: [true, "user's data is missing"]
    },
    pet: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "pets",
        required: [true, "pet's data is missing"]
    }
}, { timestamps: true });

favoriteSchema.index({ user: 1, pet: 1 }, { unique: true });

let favoriteModel = mongoose.model("favorites", favoriteSchema);

module.exports = favoriteModel;