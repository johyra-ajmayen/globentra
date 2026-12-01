import express from "express";
import { getPublicPricing } from "../controllers/paymentController.js";

const router = express.Router();

// GET /api/pricing (public): active service prices
router.get("/", getPublicPricing);

export default router;
