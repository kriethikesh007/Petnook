const mongoose = require("mongoose");

let userSchema = mongoose.Schema({
    name: {
        type: String,
        required: [true, "Name is missing"],
        minlength: [3, "Minimum length is 3"],
        trim: true
    },
    email: {
        type: String,
        required: [true, "Email is missing"],
        minlength: [6, "Minimum email length is 6"],
        maxlength: [254, "Email address is too long"],
        match: [/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/, "Please enter a valid email address"],
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: [true, "Password is missing"],
        minlength: [8, "Minimum length is 8"]
    },
    phone: {
        type: String,
        required: [true, "Contact phone is missing"],
        trim: true,
        match: [
            /^(\+[1-9]\d{6,14}|[0-9]{10})$/,
            "Enter a valid 10-digit phone number or international E.164 number (e.g. +447911123456)"
        ],
        unique: true
    },
    role: {
        type: String,
        enum: ["USER", "ADMIN"],
        default: "USER"
    },
    city: {
        type: String,
        required: [true, "City is missing"],
        minlength: [2, "Minimum length is 2"],
        maxlength: [120, "City name is too long"],
        trim: true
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
    isBlocked: {
        type: Boolean,
        default: false
    },
    tokenVersion: {
        type: Number,
        default: 0,
        required: true,
        min: [0, "Token version cannot be negative"],
        validate: {
            validator: Number.isInteger,
            message: "Token version must be an integer"
        }
    }
}, { timestamps: true })

let userModel = mongoose.model("users", userSchema);

module.exports = userModel;