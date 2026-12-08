import express from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import {
  createAnswer, createPost, deleteMyAnswer, deleteMyPost, getPost, listMine, listPosts,
} from "../controllers/communityController.js";

// Community (Phase 3, task 15). Reading published posts is public; writing needs an account.
const router = express.Router();

// Posting: a few per hour per member (everything is checked by an admin, so this stops floods).
const writeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "You have posted a lot in the last hour. Please try again later." },
});

router.get("/", listPosts);
router.get("/mine", protect, listMine);
router.delete("/mine/posts/:id", protect, deleteMyPost);
router.delete("/mine/answers/:id", protect, deleteMyAnswer);
router.get("/:id", getPost);
router.post("/", protect, writeLimiter, createPost);
router.post("/:id/answers", protect, writeLimiter, createAnswer);

export default router;
