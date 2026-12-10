import express from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import { bookSlot, cancelMine, listMine, listOpenSlots } from "../controllers/consultationController.js";

// Free video consultations (Phase 5): everything here needs an account.
// The admin side is in adminRoutes.js (/api/admin/consultations).
const router = express.Router();

// Booking and cancelling: a few times an hour per student (stops someone flipping slots).
const bookLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "You have booked or cancelled a lot in the last hour. Please try again later." },
});

router.use(protect);
router.get("/slots", listOpenSlots);
router.get("/mine", listMine);
router.post("/:id/book", bookLimiter, bookSlot);
router.post("/:id/cancel", bookLimiter, cancelMine);

export default router;
