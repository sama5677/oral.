import jwt from "jsonwebtoken";
import Message from "../DB/models/message.model.js";
import Conversation from "../DB/models/conversation.model.js";
import User from "../DB/models/users.model.js";

/**
 * Initialize Socket.IO events for chat
 * Should be called after creating io instance in main.js
 */
export const initializeChatSocket = (io) => {
  const connectedUsers = new Map(); // userId -> socket.id mapping

  io.on("connection", async (socket) => {
    console.log(`User connected: ${socket.id}`);

    /**
     * Authenticate user on connection
     */
    socket.on("authenticate", async (token) => {
      try {
        if (!token) {
          socket.emit("authError", { message: "No token provided" });
          socket.disconnect();
          return;
        }

        // Verify token
        const decoded = jwt.verify(token, process.env.JWT_SECRET_LOGIN);
        const user = await User.findById(decoded._id).select("-password -__v");

        if (!user) {
          socket.emit("authError", { message: "User not found" });
          socket.disconnect();
          return;
        }

        // Store user info in socket
        socket.userId = user._id;
        socket.userRole = user.role;
        connectedUsers.set(user._id.toString(), socket.id);

        socket.emit("authenticated", {
          message: "Successfully authenticated",
          userId: user._id,
          username: user.username,
        });

        console.log(`User ${user.username} (${user._id}) authenticated`);
      } catch (error) {
        console.error("Authentication error:", error);
        socket.emit("authError", { message: "Invalid token", error: error.message });
        socket.disconnect();
      }
    });

    /**
     * JOIN CONVERSATION: Join a room for a specific conversation
     * Event: joinConversation
     * Data: { conversationId }
     */
    socket.on("joinConversation", async (data) => {
      try {
        if (!socket.userId) {
          socket.emit("error", { message: "Not authenticated" });
          return;
        }

        const { conversationId } = data;

        if (!conversationId) {
          socket.emit("error", { message: "conversationId is required" });
          return;
        }

        // Verify user is a participant in this conversation
        const conversation = await Conversation.findById(conversationId);

        if (!conversation) {
          socket.emit("error", { message: "Conversation not found" });
          return;
        }

        const isParticipant = conversation.participants.some(
          (p) => p.toString() === socket.userId.toString()
        );

        if (!isParticipant) {
          socket.emit("error", { message: "Access denied: Not a participant" });
          return;
        }

        // Check if conversation is paid
        if (!conversation.isPaid) {
          socket.emit("error", { message: "Payment required: Conversation not paid" });
          return;
        }

        // Join Socket.IO room
        const roomName = `conversation-${conversationId}`;
        socket.join(roomName);

        // Notify others in the room
        io.to(roomName).emit("userJoined", {
          userId: socket.userId,
          message: "A user has joined the conversation",
          timestamp: new Date(),
        });

        socket.emit("joinedConversation", {
          message: "Successfully joined conversation",
          conversationId,
          roomName,
        });

        console.log(`User ${socket.userId} joined room ${roomName}`);
      } catch (error) {
        console.error("Join conversation error:", error);
        socket.emit("error", { message: "Failed to join conversation", error: error.message });
      }
    });

    /**
     * SEND MESSAGE: Send a message to a conversation
     * Event: sendMessage
     * Data: { conversationId, text }
     */
    socket.on("sendMessage", async (data) => {
      try {
        if (!socket.userId) {
          socket.emit("error", { message: "Not authenticated" });
          return;
        }

        const { conversationId, text } = data;

        if (!conversationId || !text || text.trim().length === 0) {
          socket.emit("error", { message: "conversationId and text are required" });
          return;
        }

        // Verify conversation exists and user is participant
        const conversation = await Conversation.findById(conversationId);

        if (!conversation) {
          socket.emit("error", { message: "Conversation not found" });
          return;
        }

        const isParticipant = conversation.participants.some(
          (p) => p.toString() === socket.userId.toString()
        );

        if (!isParticipant) {
          socket.emit("error", { message: "Access denied: Not a participant" });
          return;
        }

        // Create message in database
        const message = new Message({
          conversationId,
          senderId: socket.userId,
          text: text.trim(),
        });

        await message.save();

        // Populate sender info
        await message.populate("senderId", "username fullName email role");

        // Update conversation's last message
        conversation.lastMessage = text.trim();
        conversation.lastMessageAt = new Date();
        await conversation.save();

        // Broadcast message to all participants in the room
        const roomName = `conversation-${conversationId}`;
        io.to(roomName).emit("receiveMessage", {
          messageId: message._id,
          conversationId,
          senderId: message.senderId._id,
          senderName: message.senderId.username,
          senderFullName: message.senderId.fullName,
          text: message.text,
          createdAt: message.createdAt,
          timestamp: new Date(),
        });

        console.log(`Message sent in conversation ${conversationId} by ${socket.userId}`);
      } catch (error) {
        console.error("Send message error:", error);
        socket.emit("error", { message: "Failed to send message", error: error.message });
      }
    });

    /**
     * TYPING INDICATOR: Notify when a user is typing
     * Event: userTyping
     * Data: { conversationId }
     */
    socket.on("userTyping", async (data) => {
      try {
        if (!socket.userId) return;

        const { conversationId } = data;
        if (!conversationId) return;

        const roomName = `conversation-${conversationId}`;
        socket.to(roomName).emit("typingIndicator", {
          userId: socket.userId,
          isTyping: true,
        });
      } catch (error) {
        console.error("Typing indicator error:", error);
      }
    });

    /**
     * STOP TYPING INDICATOR
     * Event: userStoppedTyping
     * Data: { conversationId }
     */
    socket.on("userStoppedTyping", async (data) => {
      try {
        if (!socket.userId) return;

        const { conversationId } = data;
        if (!conversationId) return;

        const roomName = `conversation-${conversationId}`;
        socket.to(roomName).emit("typingIndicator", {
          userId: socket.userId,
          isTyping: false,
        });
      } catch (error) {
        console.error("Stop typing error:", error);
      }
    });

    /**
     * DISCONNECT: Clean up on disconnect
     */
    socket.on("disconnect", () => {
      if (socket.userId) {
        connectedUsers.delete(socket.userId.toString());
        console.log(`User ${socket.userId} disconnected`);

        // Notify all users about disconnection
        io.emit("userDisconnected", {
          userId: socket.userId,
          message: "A user has disconnected",
        });
      } else {
        console.log(`Anonymous user ${socket.id} disconnected`);
      }
    });

    /**
     * ERROR HANDLER
     */
    socket.on("error", (error) => {
      console.error("Socket error:", error);
    });
  });

  return connectedUsers;
};

export default initializeChatSocket;
