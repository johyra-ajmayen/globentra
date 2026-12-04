import { z } from "zod";
import { aiProvider, generateAssistantReply, isMockAssistant, usesClaude } from "../utils/aiAssistant.js";

// The conversation is sent by the browser each time (newest message last) and is NOT stored on
// the server. Only the latest few messages are accepted, and each one is length-limited.
const chatSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1, "Please type a question").max(2000, "Your message is too long (max 2 000 characters)"),
      })
    )
    .min(1, "Please type a question")
    .max(12, "This conversation is too long. Please start a new one.")
    // (Checks the length first: an empty list is already refused by min(1) above.)
    .refine((list) => list.length > 0 && list[list.length - 1].role === "user", "The last message must be your question"),
});

// GET /api/assistant/status (public): lets the frontend label the guide honestly.
export const getAssistantStatus = (req, res) => {
  res.json({ mode: aiProvider(), demo: isMockAssistant(), available: isMockAssistant() || usesClaude() });
};

// POST /api/assistant/chat (logged-in users)
export const chatWithAssistant = async (req, res) => {
  try {
    const parsed = chatSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const answer = await generateAssistantReply(parsed.data.messages, req.user);
    res.json(answer);
  } catch (error) {
    if (error.status === 501) return res.status(501).json({ message: error.message });
    console.error("Assistant error:", error.message);
    res.status(500).json({ message: "The guide could not answer right now. Please try again." });
  }
};
