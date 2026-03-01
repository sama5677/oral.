import Conversation from "../DB/models/conversation.model.js";

/**
 * Middleware to check if a patient has paid for a consultation with a doctor
 * Used before allowing conversation creation or access
 */
export const paymentCheckMiddleware = () => {
  return async (req, res, next) => {
    try {
      const userId = req.authUser?._id;
      // Accept conversationId from body, params, or query to match route usage
      const conversationId = req.body?.conversationId || req.params?.conversationId || req.query?.conversationId;
      const doctorId = req.body?.doctorId;

      if (!userId) {
        return res.status(401).json({ message: "Unauthorized: User not authenticated" });
      }

      let conversation;

      // If conversationId is provided, check if user is a participant
      if (conversationId) {
        conversation = await Conversation.findById(conversationId);
        if (!conversation) {
          return res.status(404).json({ message: "Conversation not found" });
        }

        // Check if user is a participant
        const isParticipant = conversation.participants.some(
          (p) => p.toString() === userId.toString()
        );
        if (!isParticipant) {
          return res
            .status(403)
            .json({ message: "Access denied: Not a participant in this conversation" });
        }

        // Check if conversation is paid
        if (!conversation.isPaid) {
          return res
            .status(402)
            .json({ message: "Payment required: Conversation not paid" });
        }
      }
      // If doctorId is provided, check if patient has paid for a consultation
      else if (doctorId) {
        conversation = await Conversation.findOne({
          participants: { $all: [userId, doctorId] },
          isPaid: true,
        });

        if (!conversation) {
          return res
            .status(402)
            .json({
              message: "Payment required: Complete payment before starting a chat consultation",
            });
        }
      } else {
        return res.status(400).json({
          message: "Bad request: conversationId or doctorId required",
        });
      }

      // Attach conversation to request for use in controller
      req.conversation = conversation;
      next();
    } catch (error) {
      console.error("Payment check middleware error:", error);
      res.status(500).json({ message: "Internal server error", error: error.message });
    }
  };
};

export default paymentCheckMiddleware;
