import express from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import {
  attachmentLink, closeMyTicket, createTicket, getMyTicket, linkOptions, listMyTickets, replyToMyTicket,
} from "../controllers/supportController.js";

// Support tickets (Phase 5), at /api/support. Signed-in only; a student only ever sees their own.
const router = express.Router();
router.use(protect);

const perUser = (req) => `user-${req.user._id}`;
const limiter = (windowMs, limit, message) => rateLimit({ windowMs, limit, standardHeaders: "draft-8", legacyHeaders: false, keyGenerator: perUser, message: { message } });
const createLimiter = limiter(60 * 60 * 1000, 5, "You've opened several tickets in a short time. Please try again in an hour.");
const replyLimiter = limiter(60 * 60 * 1000, 40, "You've sent many messages in a short time. Please try again later.");

router.get("/tickets", listMyTickets);
router.get("/link-options", linkOptions);
router.post("/tickets", createLimiter, createTicket);
router.get("/tickets/:id", getMyTicket);
router.post("/tickets/:id/messages", replyLimiter, replyToMyTicket);
router.post("/tickets/:id/close", closeMyTicket);
// The student's own attachments, or any ticket's for an admin
router.get("/tickets/:id/files/:messageId/link", attachmentLink);

export default router;
