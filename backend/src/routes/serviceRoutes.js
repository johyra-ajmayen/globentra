import express from "express";
import { rateLimit } from "express-rate-limit";
import { listOptionPlaces, listOptions, listPackages } from "../controllers/serviceController.js";
import {
  applyForPackage, cancelMyEnquiry, decideMyQuote, updateMyChecklist, getMyEnquiry, listMyEnquiries, myEnquiryFileLink, replyToMyEnquiry,
  requestService, uploadMyDocument,
} from "../controllers/enquiryController.js";
import { optionalUser, protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public: ask for free help with a service. It stores what was typed, alerts admins and sends a
// confirmation email, so it is limited per address. A signed-in person's enquiry goes on their account.
const requestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests from this address. Please try again in an hour." },
});

// The customer's replies and decisions: limited per account (these routes come after sign-in).
const caseLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "You have sent a lot of messages. Please try again in an hour." },
});

router.post("/interest", requestLimiter, optionalUser, requestService);
// Public: the published options of a service (?service=medical).
router.get("/options", listOptions);
router.get("/packages", listPackages);
// Public: countries with options, counted by service (homepage destinations).
router.get("/options/places", listOptionPlaces);

// The signed-in customer's own enquiries ("My enquiries"), by reference ("MED-1001").
// "Apply and pay" (Pricing page): a package with the person's details, then the payment.
router.post("/apply", protect, caseLimiter, applyForPackage);
router.get("/enquiries", protect, listMyEnquiries);
router.get("/enquiries/:reference", protect, getMyEnquiry);
// A reply may carry one private file (a picture or PDF, max 5 MB), sent as a form.
router.post("/enquiries/:reference/messages", protect, caseLimiter, replyToMyEnquiry);
// Documents for a request (one file per call), e.g. right after "Apply and pay".
router.post("/enquiries/:reference/documents", protect, caseLimiter, uploadMyDocument);
router.get("/enquiries/:reference/files/:messageId/link", protect, myEnquiryFileLink);
router.post("/enquiries/:reference/quote", protect, caseLimiter, decideMyQuote);
router.post("/enquiries/:reference/cancel", protect, caseLimiter, cancelMyEnquiry);
router.patch("/enquiries/:reference/checklist", protect, caseLimiter, updateMyChecklist);

export default router;
