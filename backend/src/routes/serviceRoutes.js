import express from "express";
import { rateLimit } from "express-rate-limit";
import { listOptions, requestService } from "../controllers/serviceController.js";

// Public: ask for free help with a service (Phase 6). It stores what was typed, alerts admins and
// sends a confirmation email, so it is limited per address.
const router = express.Router();

const requestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests from this address. Please try again in an hour." },
});

router.post("/interest", requestLimiter, requestService);
// Public: the published options of a service (?service=medical).
router.get("/options", listOptions);

export default router;
