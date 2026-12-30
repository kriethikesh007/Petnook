const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
    {
        conversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "conversations",
            required: [true, "Conversation reference is required"],
            index: true
        },
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "users",
            required: [true, "Sender reference is required"]
        },
        content: {
            type: String,
            required: [true, "Message content is required"],
            trim: true,
            minlength: [1, "Message cannot be empty"],
            maxlength: [2000, "Message cannot exceed 2000 characters"]
        },
        messageType: {
            type: String,
            enum: ["TEXT"],
            default: "TEXT"
        },
        readAt: {
            type: Date,
            default: null
        },
        clientMessageId: {
            type: String,
            trim: true,
            maxlength: 80,
            default: undefined
        }
    },
    { timestamps: true }
);

messageSchema.index({ conversation: 1, createdAt: 1 });
messageSchema.index(
    { conversation: 1, clientMessageId: 1 },
    { unique: true, partialFilterExpression: { clientMessageId: { $type: "string" } } }
);

module.exports = mongoose.model("messages", messageSchema);
