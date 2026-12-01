import express from "express";
import { rateLimit } from "express-rate-limit";
import {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
  getEmailStatus,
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

// Account recovery limits (Module 9).
// "Forgot password" sends emails, so it is limited strictly to stop anyone flooding an inbox.
const forgotLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many reset requests. Please try again in an hour." },
});
// Using a token: limited so nobody can try many tokens (they are also far too long to guess).
const tokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again in 15 minutes." },
});
// Re-sending the verification email, per signed-in user.
const resendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "You've asked for several emails already. Please check your inbox (and spam folder) or try again in an hour." },
});

router.post("/register", registerLimiter, registerUser);
router.get("/email-status", getEmailStatus);
router.post("/forgot-password", forgotLimiter, forgotPassword);
router.post("/reset-password", tokenLimiter, resetPassword);
router.post("/verify-email", tokenLimiter, verifyEmail);
router.post("/resend-verification", protect, resendLimiter, resendVerification);
router.post("/login", loginLimiter, loginUser);
router.get("/me", protect, getMe);
router.patch("/profile", protect, updateProfile);
router.patch("/password", protect, changePassword);

export default router;
