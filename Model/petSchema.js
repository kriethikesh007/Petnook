const mongoose = require("mongoose");

let petSchema = mongoose.Schema({
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: [true, "Pet owner is missing"]
    },
    name: {
        type: String,
        minlength: [3, "Minimum 3 character are required"],
        trim: true,
        required: [true, "Pet name is missing"]
    },
    species: {
        type: String,
        enum: ["DOG", "CAT", "BIRD", "OTHER"],
        required: [true, "Species is missing"]
    },
    breed: {
        type: String,
        minlength: [3, "Minimum 3 character are required"],
        trim: true,
        required: [true, "breed is missing"]
    },
    gender: {
        type: String,
        enum: ["MALE", "FEMALE"],
        required: [true, "gender is missing"]
    },
    description: {
        type: String,
        minlength: [5, "Minimum 5 character are required"],
        trim: true,
        required: [true, "description is missing"]
    },
    city: {
        type: String,
        minlength: [3, "Minimum 3 character are required"],
        trim: true,
        required: [true, "city is missing"]
    },
    ageMonths: {
        type: Number,
        min: [0, "Age should be positive"],
        required: [true, "age is missing"]
    },
    listingType: {
        type: String,
        enum: ["ADOPTION", "REHOMING", "SALE"],
        required: [true, "listing type is missing"]
    },
    price: {
        type: Number,
        min: [0, "Price cannot be negative"],
        required: function () {
            return this.listingType === "SALE";
        }
    },
    rehomingReason: {
        type: String,
        trim: true,
        minlength: [5, "Reason must contain at least 5 characters"],
        required: function () {
            return this.listingType === "REHOMING";
        }
    },
    images: {
        type: [{
            url: {
                type: String,
                required: true
            },
            publicId: {
                type: String,
                required: true
            }
        }],
        validate: {
            validator: function (images) {
                return Array.isArray(images) && images.length >= 1 && images.length <= 5;
            },
            message: "A minimum of 1 and maximum of 5 images are required"
        }
    },
    status: {
        type: String,
        enum: ["PENDING", "APPROVED", "REJECTED", "CLOSED", "REMOVED"],
        default: "PENDING"
    },
    rejectionReason: {
        type: String,
        trim: true,
    },
    reports: [{
        reportedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users"
        },
        reason: {
            type: String,
            required: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }]
}, { timestamps: true })


let petModel = mongoose.model("pets", petSchema);

module.exports = petModel;