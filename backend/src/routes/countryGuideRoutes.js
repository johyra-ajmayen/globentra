import express from "express";
import { getPublicGuide, listPublicGuides } from "../controllers/countryGuideController.js";

const router = express.Router();

// Public: no login needed, published guides only (Phase 1, task 8)
router.get("/", listPublicGuides);
router.get("/:country", getPublicGuide);

export default router;
