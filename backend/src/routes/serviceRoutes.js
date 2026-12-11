import express from "express";
import { rateLimit } from "express-rate-limit";
import { joinWaitlist } from "../controllers/serviceController.js";

// Public: join the waitlist of an upcoming service (Phase 6). It stores what was typed and alerts
// admins, so it is limited per address.
const router = express.Router();

const waitlistLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-ups from this address. Please try again in an hour." },
});

router.post("/interest", waitlistLimiter, joinWaitlist);

export default router;
