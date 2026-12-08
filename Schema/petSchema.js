const mongoose = require("mongoose");

let petSchema = mongoose.Schema({
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: [true, "Pet owner is missing"]
    },
    name: {
        type: String,
        minlength: [3, "Minimum 3 charcter are required"],
        required: [true, "Pet name is missing"]
    },
    species: {
        type: String,
        minlength: [3, "Minimum 3 charcter are required"],
        required: [true, "species is missing"]
    }
})