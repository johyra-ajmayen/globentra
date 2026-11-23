import express from "express";
import { getStats, getUsers, toggleUserStatus } from "../controllers/adminController.js";
import {
  listAdminOpportunities,
  getAdminOpportunity,
  createOpportunity,
  updateOpportunity,
  deleteOpportunity,
} from "../controllers/opportunityController.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

// Every route in this file needs: logged in (protect) AND admin (adminOnly)
router.use(protect, adminOnly);

router.get("/stats", getStats);
router.get("/users", getUsers);
router.patch("/users/:id/status", toggleUserStatus);

router.get("/opportunities", listAdminOpportunities);
router.get("/opportunities/:id", getAdminOpportunity);
router.post("/opportunities", createOpportunity);
router.put("/opportunities/:id", updateOpportunity);
router.delete("/opportunities/:id", deleteOpportunity);

export default router;