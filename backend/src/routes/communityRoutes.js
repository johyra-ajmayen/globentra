import express from "express";
import { rateLimit } from "express-rate-limit";
import { optionalUser, protect } from "../middleware/authMiddleware.js";
import {
  createAnswer, createPost, deleteMyAnswer, deleteMyPost, getPost, listMine, listPosts, reportItem, toggleHelpful,
} from "../controllers/communityController.js";

// Community (Phase 3, task 15). Reading published posts is public; writing needs an account.
const router = express.Router();

// Posting: enough for a real conversation (answers and replies), but no floods.
const writeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 30, standardHeaders: "draft-8", legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "You have posted a lot in the last hour. Please try again later." },
});

// Public list; signed in, it also says which posts are yours and which you marked helpful.
router.get("/", optionalUser, listPosts);
router.get("/mine", protect, listMine);
router.delete("/mine/posts/:id", protect, deleteMyPost);
router.delete("/mine/answers/:id", protect, deleteMyAnswer);
// Helpful and Report (type: posts | answers)
const reactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 100, standardHeaders: "draft-8", legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "Please slow down and try again later." },
});
router.post("/:type/:id/helpful", protect, reactLimiter, toggleHelpful);
router.post("/:type/:id/report", protect, reactLimiter, reportItem);
// Reading is public; signed in, it also says what is yours and what you marked helpful.
router.get("/:id", optionalUser, getPost);
router.post("/", protect, writeLimiter, createPost);
router.post("/:id/answers", protect, writeLimiter, createAnswer);

export default router;
