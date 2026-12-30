const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
    {
        listing: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "pets",
            required: [true, "Listing reference is required"]
        },
        buyer: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            required: [true, "Buyer reference is required"]
        },
        seller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            required: [true, "Seller reference is required"]
        },
        lastMessagePreview: {
            type: String,
            trim: true,
            maxlength: 240,
            default: ""
        },
        lastMessageSender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            default: null
        },
        lastMessageAt: {
            type: Date,
            default: Date.now
        },
        buyerUnreadCount: {
            type: Number,
            default: 0,
            min: 0
        },
        sellerUnreadCount: {
            type: Number,
            default: 0,
            min: 0
        },
        archivedBy: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "users"
            }
        ],
        status: {
            type: String,
            enum: ["ACTIVE", "BLOCKED"],
            default: "ACTIVE"
        },
        reports: [
            {
                reportedBy: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "users",
                    required: true
                },
                reason: {
                    type: String,
                    required: true,
                    trim: true,
                    maxlength: 500
                },
                createdAt: {
                    type: Date,
                    default: Date.now
                }
            }
        ]
    },
    { timestamps: true }
);

// Prevent duplicate conversation threads for the same listing + buyer + seller
conversationSchema.index({ listing: 1, buyer: 1, seller: 1 }, { unique: true });
conversationSchema.index({ buyer: 1, lastMessageAt: -1 });
conversationSchema.index({ seller: 1, lastMessageAt: -1 });

module.exports = mongoose.model("conversations", conversationSchema);
