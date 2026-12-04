import express from "express";
import { rateLimit } from "express-rate-limit";
import { getSiteInfo, sendContactMessage } from "../controllers/siteController.js";

// Public: the business's contact details, and the Contact page form (Module 31).
const router = express.Router();

// The form stores messages and alerts admins, so it is limited per address.
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many messages from this address. Please try again in an hour." },
});

router.get("/site-info", getSiteInfo);
router.post("/contact", contactLimiter, sendContactMessage);

export default router;
