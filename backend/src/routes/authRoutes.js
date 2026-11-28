import express from "express";
import { rateLimit } from "express-rate-limit";
import {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  changePassword,
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Brute-force protection. Only FAILED logins count, so a normal sign-in is never punished.
// The counters live in memory: with several server instances, use a shared store (e.g. Redis).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,                // 10 failed attempts per IP
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: "Too many login attempts. Please try again in 15 minutes." },
});

// Registration is limited more strictly, because it creates database records.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 10,                // 10 new accounts per IP
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many accounts created from this address. Please try again later." },
});

router.post("/register", registerLimiter, registerUser);
router.post("/login", loginLimiter, loginUser);
router.get("/me", protect, getMe);
router.patch("/profile", protect, updateProfile);
router.patch("/password", protect, changePassword);

export default router;
