const mongoose = require("mongoose");
const { isValidCurrencyCode } = require("../Utils/currency");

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
        minlength: [2, "Minimum 2 characters are required"],
        maxlength: [120, "City name is too long"],
        trim: true,
        required: [true, "city is missing"]
    },
    region: {
        type: String,
        trim: true,
        maxlength: [120, "Region name is too long"]
    },
    regionCode: {
        type: String,
        trim: true,
        maxlength: [32, "Region code is too long"]
    },
    country: {
        type: String,
        trim: true,
        maxlength: [100, "Country name is too long"]
    },
    countryCode: {
        type: String,
        trim: true,
        uppercase: true,
        match: [/^[A-Z]{2}$/, "Country code must be a 2-letter ISO 3166-1 code"]
    },
    locationId: {
        type: String,
        trim: true,
        maxlength: [120, "Location identifier is too long"]
    },
    cityId: {
        type: String,
        trim: true,
        maxlength: [160, "City identifier is too long"]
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
    currency: {
        type: String,
        trim: true,
        uppercase: true,
        validate: {
            validator: function (val) {
                if (!val) return true; // Preserves legacy SALE listings without currency
                return isValidCurrencyCode(val);
            },
            message: "Currency must be a valid ISO 4217 code (e.g. USD, EUR, GBP, INR)"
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
            fileId: {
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
    approvedAt: {
        type: Date,
    },
    rejectedAt: {
        type: Date,
    },
    removedAt: {
        type: Date,
    },
    closedAt: {
        type: Date,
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

petSchema.index({ status: 1, createdAt: -1, _id: -1 });
petSchema.index({ status: 1, listingType: 1, species: 1, createdAt: -1 });
petSchema.index({ countryCode: 1, regionCode: 1, city: 1, status: 1 });
petSchema.index({ countryCode: 1, city: 1, status: 1 });
petSchema.index({ owner: 1, status: 1 });

let petModel = mongoose.model("pets", petSchema);

module.exports = petModel;