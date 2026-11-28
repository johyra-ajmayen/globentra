import express from "express";
import { listPublicGuidance } from "../controllers/guidanceController.js";

const router = express.Router();

// Public: no login needed, published entries only
router.get("/", listPublicGuidance);

export default router;
