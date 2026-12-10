import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getPlannerData, listMyPlans, createPlan, updatePlan, deletePlan } from "../controllers/costPlannerController.js";

// Cost planner (Phase 5).
// /api/cost-planner: public figures (published country guides + exchange rates).
export const plannerRouter = express.Router();
plannerRouter.get("/", getPlannerData);

// /api/cost-plans: a signed-in student's saved plans, only ever their own.
export const plansRouter = express.Router();
plansRouter.use(protect);
plansRouter.get("/", listMyPlans);
plansRouter.post("/", createPlan);
plansRouter.put("/:id", updatePlan);
plansRouter.delete("/:id", deletePlan);
