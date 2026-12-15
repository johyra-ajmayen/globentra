import express from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import { deleteMyAccount, exportMyData, updateServiceInterests } from "../controllers/accountController.js";
import { getMyRecommendations, getStudyProfile, updateStudyProfile, skipProfileStep } from "../controllers/recommendationController.js";

const router = express.Router();

// Signed-in users only; everything here concerns the person's OWN account.
router.use(protect);

// A few attempts per hour: exporting builds a large file, and deleting checks a password.
const perUser = (req) => `user-${req.user._id}`;
const exportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, keyGenerator: perUser,
  message: { message: "You've downloaded your data several times. Please try again in an hour." },
});
const deleteLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-8", legacyHeaders: false, keyGenerator: perUser,
  message: { message: "Too many attempts. Please try again in an hour." },
});

router.get("/export", exportLimiter, exportMyData);
router.delete("/", deleteLimiter, deleteMyAccount);

// Study profile and the recommendations made from it (feature 1)
router.put("/interests", updateServiceInterests); // which of the six services the person needs
router.get("/study-profile", getStudyProfile);
router.put("/study-profile", updateStudyProfile);
router.post("/study-profile/skip", skipProfileStep);
router.get("/recommendations", getMyRecommendations);

export default router;
