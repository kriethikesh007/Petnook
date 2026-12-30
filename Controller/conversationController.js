const mongoose = require("mongoose");
const conversationModel = require("../Model/conversationSchema");
const messageModel = require("../Model/messageSchema");
const petModel = require("../Model/petSchema");
const userModel = require("../Model/userSchema");

const LISTING_POPULATE = "name species breed gender ageMonths city region country countryCode listingType price currency status images";
const USER_POPULATE = "name"; // Privacy: never expose email/phone/password in chat

const normalizeId = (val) => {
    if (!val) return "";
    if (typeof val === "object") return String(val._id || val.id || "");
    return String(val);
};

const isSelfConversation = (conv) => {
    const buyerId = normalizeId(conv?.buyer);
    const sellerId = normalizeId(conv?.seller);
    return Boolean(buyerId && sellerId && buyerId === sellerId);
};

const isParticipant = (conv, userId) => {
    const uid = normalizeId(userId);
    if (!uid || isSelfConversation(conv)) return false;
    return normalizeId(conv.buyer) === uid || normalizeId(conv.seller) === uid;
};

const formatConversationForUser = (conv, userId) => {
    const uid = normalizeId(userId);
    const obj = typeof conv.toObject === "function" ? conv.toObject() : conv;
    const isBuyer = normalizeId(obj.buyer) === uid;
    const rawOther = isBuyer ? obj.seller : obj.buyer;
    const otherName =
        rawOther && typeof rawOther === "object" && rawOther.name
            ? rawOther.name
            : isBuyer
              ? "Pet owner"
              : "Interested member";

    return {
        ...obj,
        role: isBuyer ? "BUYER" : "SELLER",
        myRole: isBuyer ? "buyer" : "seller",
        otherParticipantRole: isBuyer ? "seller" : "buyer",
        otherParticipant: {
            _id: normalizeId(rawOther),
            id: normalizeId(rawOther),
            name: otherName,
            avatar: (rawOther && rawOther.avatar) || null
        },
        unreadCount: isBuyer ? obj.buyerUnreadCount : obj.sellerUnreadCount,
        isArchived: Array.isArray(obj.archivedBy)
            ? obj.archivedBy.some((id) => normalizeId(id) === uid)
            : false,
        reports: undefined // Keep internal report history private
    };
};

// POST /api/conversations — start or retrieve existing conversation for a listing
const StartOrGetConversation = async (req, res) => {
    try {
        const buyerId = normalizeId(req.user.id);
        const { listingId } = req.body || {};

        if (!mongoose.isValidObjectId(listingId)) {
            return res.status(400).send({ success: false, message: "Invalid listing ID" });
        }

        const listing = await petModel.findById(listingId).select("owner status name");
        if (!listing) {
            return res.status(404).send({ success: false, message: "Pet listing not found" });
        }

        const sellerId = normalizeId(listing.owner);
        if (!sellerId) {
            return res.status(400).send({ success: false, message: "Listing owner could not be verified" });
        }

        if (sellerId === buyerId) {
            return res.status(403).send({
                success: false,
                code: "SELF_MESSAGING_NOT_ALLOWED",
                message: "You cannot initiate a conversation about your own listing."
            });
        }

        const listingObjectId = new mongoose.Types.ObjectId(String(listingId));
        const buyerObjectId = new mongoose.Types.ObjectId(String(buyerId));
        const sellerObjectId = new mongoose.Types.ObjectId(String(sellerId));

        // Check for an existing conversation first (accessible even if listing later closed)
        let conversation = await conversationModel
            .findOne({ listing: listingObjectId, buyer: buyerObjectId, seller: sellerObjectId })
            .populate("listing", LISTING_POPULATE)
            .populate("buyer", USER_POPULATE)
            .populate("seller", USER_POPULATE);

        if (conversation) {
            return res.status(200).send({
                message: "Conversation retrieved",
                conversation: formatConversationForUser(conversation, buyerId),
                created: false
            });
        }

        // New enquiries are allowed only on approved listings from active owners
        const seller = await userModel.findById(sellerId).select("isBlocked");
        if (!seller || seller.isBlocked) {
            return res.status(403).send({
                message: "This listing is currently unavailable"
            });
        }

        if (listing.status !== "APPROVED") {
            return res.status(400).send({
                message: "This listing is no longer accepting new enquiries"
            });
        }

        try {
            const created = await conversationModel.create({
                listing: listingId,
                buyer: buyerId,
                seller: sellerId,
                lastMessageAt: new Date(),
                status: "ACTIVE"
            });

            conversation = await conversationModel
                .findById(created._id)
                .populate("listing", LISTING_POPULATE)
                .populate("buyer", USER_POPULATE)
                .populate("seller", USER_POPULATE);

            return res.status(201).send({
                message: "Conversation created",
                conversation: formatConversationForUser(conversation, buyerId),
                created: true
            });
        } catch (err) {
            if (err.code === 11000) {
                conversation = await conversationModel
                    .findOne({ listing: listingId, buyer: buyerId, seller: sellerId })
                    .populate("listing", LISTING_POPULATE)
                    .populate("buyer", USER_POPULATE)
                    .populate("seller", USER_POPULATE);
                return res.status(200).send({
                    message: "Conversation retrieved",
                    conversation: formatConversationForUser(conversation, buyerId),
                    created: false
                });
            }
            throw err;
        }
    } catch (error) {
        console.error("StartOrGetConversation failed:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// GET /api/conversations — list authenticated user's conversations
const GetConversations = async (req, res) => {
    try {
        const userId = req.user.id;
        const { role = "all", filter = "all", q = "" } = req.query;

        const query = {};
        if (role === "buying") {
            query.buyer = userId;
        } else if (role === "selling") {
            query.seller = userId;
        } else {
            query.$or = [{ buyer: userId }, { seller: userId }];
        }

        if (filter === "archived") {
            query.archivedBy = userId;
        } else if (filter === "all" || filter === "unread") {
            query.archivedBy = { $ne: userId };
        }

        const docs = await conversationModel
            .find(query)
            .populate("listing", LISTING_POPULATE)
            .populate("buyer", USER_POPULATE)
            .populate("seller", USER_POPULATE)
            .sort({ lastMessageAt: -1, updatedAt: -1 });

        let items = docs
            .filter((d) => !isSelfConversation(d))
            .map((d) => formatConversationForUser(d, userId));

        if (filter === "unread") {
            items = items.filter((c) => c.unreadCount > 0);
        }

        const search = String(q || "").trim().toLowerCase();
        if (search) {
            items = items.filter((c) => {
                const petName = (c.listing?.name || "").toLowerCase();
                const otherName = (c.otherParticipant?.name || "").toLowerCase();
                const preview = (c.lastMessagePreview || "").toLowerCase();
                return (
                    petName.includes(search) ||
                    otherName.includes(search) ||
                    preview.includes(search)
                );
            });
        }

        return res.status(200).send({
            message: "Conversations fetched successfully",
            conversations: items
        });
    } catch (error) {
        console.error("GetConversations failed:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// GET /api/conversations/unread-count — lightweight badge count endpoint
const GetUnreadCount = async (req, res) => {
    try {
        const userId = req.user.id;
        const docs = await conversationModel
            .find({
                $or: [{ buyer: userId }, { seller: userId }],
                archivedBy: { $ne: userId }
            })
            .select("buyer seller buyerUnreadCount sellerUnreadCount")
            .lean();

        let unreadConversations = 0;
        let totalUnreadMessages = 0;

        docs.forEach((c) => {
            if (isSelfConversation(c)) return;
            const count =
                normalizeId(c.buyer) === normalizeId(userId)
                    ? c.buyerUnreadCount || 0
                    : c.sellerUnreadCount || 0;
            if (count > 0) {
                unreadConversations += 1;
                totalUnreadMessages += count;
            }
        });

        return res.status(200).send({
            unreadConversations,
            totalUnreadMessages
        });
    } catch (error) {
        console.error("GetUnreadCount failed:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// GET /api/conversations/:conversationId/messages
const GetMessages = async (req, res) => {
    try {
        const userId = req.user.id;
        const { conversationId } = req.params;
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).send({ message: "Invalid conversation ID" });
        }

        const conv = await conversationModel
            .findById(conversationId)
            .populate("listing", LISTING_POPULATE)
            .populate("buyer", USER_POPULATE)
            .populate("seller", USER_POPULATE);

        if (!conv) {
            return res.status(404).send({ message: "Conversation not found" });
        }

        if (!isParticipant(conv, userId)) {
            return res.status(403).send({ message: "You do not have access to this conversation" });
        }

        const msgQuery = { conversation: new mongoose.Types.ObjectId(String(conversationId)) };
        if (req.query.after) {
            const afterDate = new Date(String(req.query.after));
            if (!Number.isNaN(afterDate.getTime())) {
                msgQuery.createdAt = { $gt: afterDate };
                const newDocs = await messageModel
                    .find(msgQuery)
                    .sort({ createdAt: 1, _id: 1 })
                    .limit(limit)
                    .lean();
                return res.status(200).send({
                    conversation: formatConversationForUser(conv, userId),
                    messages: newDocs,
                    hasMore: false,
                    incremental: true
                });
            }
        }
        if (req.query.before) {
            const beforeDate = new Date(String(req.query.before));
            if (!Number.isNaN(beforeDate.getTime())) {
                msgQuery.createdAt = { $lt: beforeDate };
            }
        }

        const docs = await messageModel
            .find(msgQuery)
            .sort({ createdAt: -1 })
            .limit(limit + 1)
            .lean();

        const hasMore = docs.length > limit;
        const slice = hasMore ? docs.slice(0, limit) : docs;
        slice.reverse(); // Chronological order for display

        return res.status(200).send({
            conversation: formatConversationForUser(conv, userId),
            messages: slice,
            hasMore
        });
    } catch (error) {
        console.error("GetMessages failed:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// POST /api/conversations/:conversationId/messages
const SendMessage = async (req, res) => {
    try {
        const userId = req.user.id;
        const { conversationId } = req.params;
        const { content, clientMessageId } = req.body || {};

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).send({ message: "Invalid conversation ID" });
        }

        if (typeof content !== "string" || !content.trim()) {
            return res.status(400).send({ message: "Message cannot be empty" });
        }

        const trimmed = content.trim();
        if (trimmed.length > 2000) {
            return res.status(400).send({ message: "Message cannot exceed 2000 characters" });
        }

        const conv = await conversationModel.findById(conversationId);
        if (!conv) {
            return res.status(404).send({ message: "Conversation not found" });
        }

        if (isSelfConversation(conv)) {
            return res.status(403).send({
                success: false,
                code: "SELF_MESSAGING_NOT_ALLOWED",
                message: "You cannot initiate a conversation about your own listing."
            });
        }

        if (!isParticipant(conv, userId)) {
            return res.status(403).send({ message: "You do not have access to this conversation" });
        }

        if (conv.status === "BLOCKED") {
            return res.status(403).send({ message: "Messaging is disabled for this conversation" });
        }

        const isBuyer = String(conv.buyer) === String(userId);
        const recipientId = isBuyer ? conv.seller : conv.buyer;
        const recipient = await userModel.findById(recipientId).select("isBlocked");
        if (!recipient || recipient.isBlocked) {
            return res.status(403).send({ message: "You cannot message this user right now" });
        }

        // Idempotency check if clientMessageId supplied
        const safeClientId =
            typeof clientMessageId === "string" && clientMessageId.trim()
                ? clientMessageId.trim().slice(0, 80)
                : undefined;

        if (safeClientId) {
            const existing = await messageModel.findOne({
                conversation: conversationId,
                clientMessageId: safeClientId
            });
            if (existing) {
                return res.status(200).send({ message: existing, duplicate: true });
            }
        }

        const createdMessage = await messageModel.create({
            conversation: conversationId,
            sender: userId,
            content: trimmed,
            messageType: "TEXT",
            clientMessageId: safeClientId
        });

        const unreadField = isBuyer ? "sellerUnreadCount" : "buyerUnreadCount";

        await conversationModel.findByIdAndUpdate(conversationId, {
            $set: {
                lastMessagePreview: trimmed.slice(0, 240),
                lastMessageSender: userId,
                lastMessageAt: createdMessage.createdAt
            },
            $inc: { [unreadField]: 1 },
            $pull: { archivedBy: recipientId }
        });

        return res.status(201).send({
            message: createdMessage
        });
    } catch (error) {
        if (error.code === 11000) {
            const existing = await messageModel.findOne({
                conversation: req.params.conversationId,
                clientMessageId: req.body?.clientMessageId
            });
            if (existing) {
                return res.status(200).send({ message: existing, duplicate: true });
            }
        }
        console.error("SendMessage failed:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// PATCH /api/conversations/:conversationId/read
const MarkConversationRead = async (req, res) => {
    try {
        const userId = req.user.id;
        const { conversationId } = req.params;

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).send({ message: "Invalid conversation ID" });
        }

        const conv = await conversationModel.findById(conversationId);
        if (!conv) {
            return res.status(404).send({ message: "Conversation not found" });
        }

        if (!isParticipant(conv, userId)) {
            return res.status(403).send({ message: "You do not have access to this conversation" });
        }

        const isBuyer = String(conv.buyer) === String(userId);
        const unreadField = isBuyer ? "buyerUnreadCount" : "sellerUnreadCount";
        const now = new Date();
        const convObjectId = new mongoose.Types.ObjectId(String(conversationId));
        const userObjectId = new mongoose.Types.ObjectId(String(userId));

        await messageModel.updateMany(
            {
                conversation: convObjectId,
                sender: { $ne: userObjectId },
                readAt: null
            },
            { $set: { readAt: now } }
        );

        // Recount remaining unread messages so concurrent sends are never lost
        const remainingUnread = await messageModel.countDocuments({
            conversation: convObjectId,
            sender: { $ne: userObjectId },
            readAt: null
        });

        await conversationModel.findByIdAndUpdate(convObjectId, {
            $set: { [unreadField]: remainingUnread }
        });

        return res.status(200).send({ message: "Marked as read", readAt: now, unreadCount: remainingUnread });
    } catch (error) {
        console.error("MarkConversationRead failed:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// PATCH /api/conversations/:conversationId/archive
const ToggleArchiveConversation = async (req, res) => {
    try {
        const userId = req.user.id;
        const { conversationId } = req.params;
        const { archived } = req.body || {};

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).send({ message: "Invalid conversation ID" });
        }

        const conv = await conversationModel.findById(conversationId);
        if (!conv) {
            return res.status(404).send({ message: "Conversation not found" });
        }

        if (!isParticipant(conv, userId)) {
            return res.status(403).send({ message: "You do not have access to this conversation" });
        }

        const shouldArchive = typeof archived === "boolean"
            ? archived
            : !conv.archivedBy.some((id) => String(id) === String(userId));

        await conversationModel.findByIdAndUpdate(
            conversationId,
            shouldArchive
                ? { $addToSet: { archivedBy: userId } }
                : { $pull: { archivedBy: userId } }
        );

        return res.status(200).send({
            message: shouldArchive ? "Conversation archived" : "Conversation unarchived",
            archived: shouldArchive
        });
    } catch (error) {
        console.error("ToggleArchiveConversation failed:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

// POST /api/conversations/:conversationId/report
const ReportConversation = async (req, res) => {
    try {
        const userId = req.user.id;
        const { conversationId } = req.params;
        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

        if (!mongoose.isValidObjectId(conversationId)) {
            return res.status(400).send({ message: "Invalid conversation ID" });
        }

        if (!reason || reason.length < 3) {
            return res.status(400).send({ message: "Please provide a brief report reason" });
        }

        const conv = await conversationModel.findById(conversationId);
        if (!conv) {
            return res.status(404).send({ message: "Conversation not found" });
        }

        if (!isParticipant(conv, userId)) {
            return res.status(403).send({ message: "You do not have access to this conversation" });
        }

        const already = conv.reports.some((r) => String(r.reportedBy) === String(userId));
        if (already) {
            return res.status(409).send({ message: "You have already reported this conversation" });
        }

        conv.reports.push({ reportedBy: userId, reason: reason.slice(0, 500) });
        await conv.save();

        return res.status(201).send({ message: "Conversation reported for review" });
    } catch (error) {
        console.error("ReportConversation failed:", error.message);
        return res.status(500).send({ message: "Internal server error" });
    }
};

module.exports = {
    StartOrGetConversation,
    GetConversations,
    GetUnreadCount,
    GetMessages,
    SendMessage,
    MarkConversationRead,
    ToggleArchiveConversation,
    ReportConversation
};
