import mongoose from "mongoose";
import CountryGuide from "../models/countryGuide.js";
import CostPlan, { MAX_COST_PLANS } from "../models/costPlan.js";
import { costPlanSchema } from "../validators/costPlanValidators.js";
import { bdtRates, ratesChecked } from "../utils/currency.js";

// Cost planner (Phase 5): "How much will studying there cost?" Public figures come from the
// published country guides (yearly tuition and living, plus one-time costs) and the approximate
// exchange rates; the page does the sums. Signed-in students can save up to 10 plans.

const firstIssue = (result) => result.error.issues[0].message;

// GET /api/cost-planner  (public)
export const getPlannerData = async (req, res) => {
  try {
    const guides = await CountryGuide.find({
      isPublished: true,
      $or: [
        { tuitionFrom: { $ne: null } }, { tuitionTo: { $ne: null } }, { livingPerYear: { $ne: null } },
        { "oneTimeCosts.0": { $exists: true } },
      ],
    })
      .sort({ country: 1 })
      .select("country costCurrency tuitionFrom tuitionTo livingPerYear oneTimeCosts sources checkedAt -_id")
      .lean();
    res.json({ countries: guides, rates: bdtRates(), ratesChecked: ratesChecked() });
  } catch (error) {
    console.error("Cost planner data error:", error.message);
    res.status(500).json({ message: "Could not load the cost figures" });
  }
};

// ---------- Saved plans (signed in; only ever your own) ----------

// GET /api/cost-plans
export const listMyPlans = async (req, res) => {
  const plans = await CostPlan.find({ user: req.user._id }).sort({ updatedAt: -1 }).lean();
  res.json({ plans, max: MAX_COST_PLANS });
};

// POST /api/cost-plans
export const createPlan = async (req, res) => {
  const result = costPlanSchema.safeParse(req.body ?? {});
  if (!result.success) return res.status(400).json({ message: firstIssue(result) });
  if ((await CostPlan.countDocuments({ user: req.user._id })) >= MAX_COST_PLANS) {
    return res.status(400).json({ message: `You can save up to ${MAX_COST_PLANS} plans. Delete one to save another.` });
  }
  const plan = await CostPlan.create({ ...result.data, user: req.user._id });
  res.status(201).json({ plan });
};

// PUT /api/cost-plans/:id  (replaces the plan's figures)
export const updatePlan = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid plan id" });
  const result = costPlanSchema.safeParse(req.body ?? {});
  if (!result.success) return res.status(400).json({ message: firstIssue(result) });
  const data = { country: "", opportunity: null, opportunityTitle: "", ...result.data };
  const plan = await CostPlan.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: data },
    { returnDocument: "after", runValidators: true }
  );
  if (!plan) return res.status(404).json({ message: "Plan not found" });
  res.json({ plan });
};

// DELETE /api/cost-plans/:id
export const deletePlan = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid plan id" });
  const deleted = await CostPlan.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) return res.status(404).json({ message: "Plan not found" });
  res.json({ message: "Plan deleted" });
};
