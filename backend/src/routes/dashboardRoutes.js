import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getMyDashboard } from "../controllers/dashboardController.js";

const router = express.Router();

// GET /api/dashboard: the logged-in user's own dashboard data (any role)
router.get("/", protect, getMyDashboard);

export default router;
