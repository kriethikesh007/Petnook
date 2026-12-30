const mongoose = require("mongoose");

let adoptionSchema = mongoose.Schema({
    pet: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "pets",
        required: [true, "Pet id is missing"]
    },
    applicant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: [true, "Applicant id is missing"]
    },
    applicationType: {
        type: String,
        enum: ["ADOPTION", "SALE_INTEREST"],
        required: [true, "Application type is missing"]
    },
    message: {
        type: String,
        required: [true, "Message is missing"],
        minlength: [3, "Minimum length is 3"],
        trim: true
    },
    housingType: {
        type: String,
        required: [true, "Housing type is missing"],
        minlength: [3, "Minimum length is 3"],
        trim: true
    },
    contactPhone: {
        type: String,
        required: [true, "Contact phone is missing"],
        trim: true,
        match: [
            /^(\+[1-9]\d{6,14}|[0-9]{10})$/,
            "Enter a valid 10-digit phone number or international E.164 number (e.g. +447911123456)"
        ]
    },
    hasOtherPets: {
        type: Boolean,
        required: [true, "Other Pets is missing"]
    },
    status: {
        type: String,
        enum: ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"],
        required: [true, "status is missing"],
        default: "PENDING"
    }
}, { timestamps: true })

adoptionSchema.index(
    { pet: 1, applicant: 1 },
    { unique: true }
);

adoptionSchema.index(
    { pet: 1 },
    { unique: true, partialFilterExpression: { status: "APPROVED" } }
);
adoptionSchema.index({ status: 1, createdAt: -1, _id: -1 });
adoptionSchema.index({ applicationType: 1, status: 1, createdAt: -1 });

let adoptionModel = mongoose.model("adoption", adoptionSchema);

module.exports = adoptionModel;