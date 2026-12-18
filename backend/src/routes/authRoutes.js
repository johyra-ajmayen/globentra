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
  requestEmailChange,
  confirmEmailChange,
  cancelEmailChange,
} from "../controllers/authController.js";
import { protect, adminOnly, teamRole } from "../middleware/authMiddleware.js";
import { sendEmailChangeSmsCode, startPhoneVerification, verifyPhone } from "../controllers/phoneController.js";
import { getGoogleConfig, googleSignIn } from "../controllers/googleAuthController.js";
import { disableTwoFactor, enableTwoFactor, renewRecoveryCodes, startSetup, verifySignIn } from "../controllers/twoFactorController.js";

const router = express.Router();

// Asking to change the email sends an email and checks the password: limited per signed-in user.
const emailChangeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "Too many attempts to change the email. Please try again in an hour." },
});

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
// Changing the email: the request sends a link to the new address (limited, it sends emails);
// the link itself is confirmed without signing in, because it may be opened on another device.
router.post("/email-change", protect, emailChangeLimiter, requestEmailChange);
router.delete("/email-change", protect, cancelEmailChange);
router.post("/email-change/confirm", tokenLimiter, confirmEmailChange);

// Sign in with Google: Google checks the person; we check Google's signed token (limited per IP).
const googleLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Please try again in 15 minutes." },
});
router.get("/google/config", getGoogleConfig);
router.post("/google", googleLimiter, googleSignIn);

// Admin phone + SMS codes (phoneController.js). Texts cost money with a real provider, so sending
// is limited per admin; checking codes is limited too (each code also allows only 5 tries).
const smsSendLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "You have asked for several codes already. Please try again in an hour." },
});
const smsCheckLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "Too many attempts. Please try again in 15 minutes." },
});
router.post("/phone", protect, adminOnly, smsSendLimiter, startPhoneVerification);
router.post("/phone/verify", protect, adminOnly, smsCheckLimiter, verifyPhone);
router.post("/email-change/sms-code", protect, adminOnly, smsSendLimiter, sendEmailChangeSmsCode);

// Two-step sign-in (feature 2). The code step is limited like the password step (failed tries
// only), so the 6-digit codes cannot be guessed. Setting it up is for signed-in admins.
const twoFactorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: "Too many wrong codes. Please try again in 15 minutes." },
});
router.post("/2fa/verify", twoFactorLimiter, verifySignIn);
// teamRole = admins and staff: someone without it must be able to set it up.
router.post("/2fa/setup", protect, teamRole, startSetup);
router.post("/2fa/enable", protect, teamRole, twoFactorLimiter, enableTwoFactor);
router.post("/2fa/disable", protect, teamRole, twoFactorLimiter, disableTwoFactor);
router.post("/2fa/recovery-codes", protect, teamRole, twoFactorLimiter, renewRecoveryCodes);

export default router;
