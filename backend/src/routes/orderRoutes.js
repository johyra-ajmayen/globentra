import express from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import { getMyOrder, listMyOrders, payMyOrder } from "../controllers/paymentController.js";

const router = express.Router();

// Every order route needs a logged-in user. Users only ever see their own orders.
router.use(protect);

// Limits repeated payment attempts from one account (per user, not per IP).
const payLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "Too many payment attempts. Please try again in a few minutes." },
});

router.get("/", listMyOrders);
router.get("/:id", getMyOrder);
router.post("/:id/pay", payLimiter, payMyOrder); // sandbox checkout

export default router;
