import express from "express";
import { authenticationMiddleware } from "../../Middleware/authentication.middleware.js";
import { paymentCheckMiddleware } from "../../Middleware/payment-check.middleware.js";
import {
  createConversationHandler,
  getConversationsHandler,
  getConversationHandler,
  getMessagesHandler,
  createMessageHandler,
  getUnreadCountHandler,
  closeConversationHandler,
} from "./chat.controller.js";

const router = express.Router();

// Apply authentication middleware to all routes
router.use(authenticationMiddleware());

/**
 * Conversation Routes
 */

// Create a conversation (requires payment verification)
router.post("/conversations", createConversationHandler);

// Get all conversations for authenticated user
router.get("/conversations", getConversationsHandler);

// Get a single conversation details
router.get("/conversations/:conversationId", getConversationHandler);

// Close/deactivate a conversation
router.post("/conversations/:conversationId/close", closeConversationHandler);

/**
 * Message Routes
 */

// Get all messages for a conversation (requires payment check)
router.get(
  "/conversations/:conversationId/messages",
  paymentCheckMiddleware(),
  getMessagesHandler
);

// Create a new message (requires payment check)
router.post(
  "/conversations/:conversationId/messages",
  paymentCheckMiddleware(),
  createMessageHandler
);

// Get unread count for a conversation
router.get("/conversations/:conversationId/unread-count", getUnreadCountHandler);

export default router;
