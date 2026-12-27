import express from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import { downloadReport, getAnswerFeedback, listMyPractices, listQuestions, savePractice } from "../controllers/interviewController.js";

// Visa interview practice (Phase 5), at /api/interview.
const router = express.Router();

// Feedback on answers: counted per signed-in user. A practice is about 8 answers, so this allows
// several practices a day while keeping a live AI's cost in check.
const perUser = (req) => `user-${req.user._id}`;
const feedbackLimiter = rateLimit({
  windowMs: 24 * 60 * 60 * 1000, // 1 day
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: perUser,
  message: { message: "You've reached today's limit for interview feedback. Please come back tomorrow." },
});
const saveLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: perUser,
  message: { message: "Too many practices saved. Please try again later." },
});

router.get("/questions", listQuestions); // public: anyone can read the questions
router.post("/feedback", protect, feedbackLimiter, getAnswerFeedback);
router.get("/practices", protect, listMyPractices);
router.post("/practices", protect, saveLimiter, savePractice);
router.post("/report", protect, saveLimiter, downloadReport); // the finished practice as a Word file

export default router;
