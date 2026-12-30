const express = require("express");
const router = express.Router();
const {
    StartOrGetConversation,
    GetConversations,
    GetUnreadCount,
    GetMessages,
    SendMessage,
    MarkConversationRead,
    ToggleArchiveConversation,
    ReportConversation
} = require("../Controller/conversationController");
const { user_middleware } = require("../Middleware/authMiddleware");
const { messageLimiter } = require("../Middleware/rateLimit");

// All messaging routes require valid authenticated & non-blocked user
router.use(user_middleware);

router.get("/unread-count", GetUnreadCount);
router.get("/", GetConversations);
router.post("/", messageLimiter, StartOrGetConversation);
router.get("/:conversationId/messages", GetMessages);
router.post("/:conversationId/messages", messageLimiter, SendMessage);
router.patch("/:conversationId/read", MarkConversationRead);
router.patch("/:conversationId/archive", ToggleArchiveConversation);
router.post("/:conversationId/report", messageLimiter, ReportConversation);

module.exports = router;
