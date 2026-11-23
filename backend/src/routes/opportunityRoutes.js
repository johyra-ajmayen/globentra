import express from "express";
import {
  listPublicOpportunities,
  getFilterOptions,
  getPublicOpportunity,
} from "../controllers/opportunityController.js";

const router = express.Router();

// Public routes: no login needed
router.get("/", listPublicOpportunities);
router.get("/filters", getFilterOptions); // must come BEFORE "/:id", or "filters" would be read as an id
router.get("/:id", getPublicOpportunity);

export default router;