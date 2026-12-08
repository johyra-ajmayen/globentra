import express from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import { chatWithAssistant, getAssistantStatus, getDocumentFeedback } from "../controllers/assistantController.js";

const router = express.Router();

// Per-user limits. They matter most once a paid AI provider is connected (every message costs
// money), but they also keep the demo fair. Counted per logged-in user, not per IP.
const perUser = (req) => `user-${req.user._id}`;
const burstLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: perUser,
  message: { message: "You're sending messages quickly. Please wait a few minutes and try again." },
});
const dailyLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 1 day
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: perUser,
  message: { message: "You've reached today's limit for the guide. Please come back tomorrow." },
});

// The free first check of an SOP or CV (Phase 2, task 10): fewer per day, since each one
// sends a whole document to the AI when a live provider is connected.
const feedbackLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 1 day
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: perUser,
  message: { message: "You've reached today's limit of 10 document checks. Please come back tomorrow." },
});

router.get("/status", getAssistantStatus);
router.post("/chat", protect, dailyLimiter, burstLimiter, chatWithAssistant);
router.post("/feedback", protect, feedbackLimiter, getDocumentFeedback);

export default router;
