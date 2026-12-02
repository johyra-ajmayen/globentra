import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { listMySearches, createSearch, updateSearch, deleteSearch } from "../controllers/savedSearchController.js";

const router = express.Router();

// Signed-in users only. Everyone only ever sees their own saved searches.
router.use(protect);

router.get("/", listMySearches);
router.post("/", createSearch);
router.patch("/:id", updateSearch);
router.delete("/:id", deleteSearch);

export default router;
