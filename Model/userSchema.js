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
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please enter a valid email address"],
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
        minlength: [10, "Minimum length is 10"],
        maxlength: [10, "Maximum length is 10"],
        match: [/^[0-9]{10}$/, "Enter a valid 10-digit phone number"],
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
        minlength: [3, "Minimum length is 3"],
        trim: true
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