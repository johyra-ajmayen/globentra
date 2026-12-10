import mongoose from "mongoose";

export const MAX_COST_PLANS = 10;
// none; partial: a set amount a year off the yearly cost; tuition: pays all tuition;
// full: pays tuition and living costs (one-time costs are still the student's).
export const SCHOLARSHIP_TYPES = ["none", "partial", "tuition", "full"];

// A cost plan a signed-in student saved in the cost planner (Phase 5). Only the student's own
// inputs are stored; totals are worked out on the page with the current exchange rates.
// Amounts are in the plan's currency, except one-time costs, which each carry their own.
const costPlanSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    country: { type: String, trim: true, default: "" },
    // When the plan started from a listing: its id and title at the time (the listing may change).
    opportunity: { type: mongoose.Schema.Types.ObjectId, ref: "Opportunity", default: null },
    opportunityTitle: { type: String, trim: true, default: "" },
    currency: { type: String, trim: true, uppercase: true, required: true },
    tuitionPerYear: { type: Number, min: 0, default: 0 },
    livingPerYear: { type: Number, min: 0, default: 0 },
    years: { type: Number, min: 0.5, max: 8, default: 2 },
    scholarship: {
      type: { type: String, enum: SCHOLARSHIP_TYPES, default: "none" },
      coversPerYear: { type: Number, min: 0, default: 0 }, // "partial": how much a year it pays, in the plan's currency
    },
    oneTimeCosts: {
      type: [{
        label: { type: String, trim: true, required: true },
        amount: { type: Number, min: 0, required: true },
        currency: { type: String, trim: true, uppercase: true, required: true },
        proofOfFunds: { type: Boolean, default: false },
        _id: false,
      }],
      default: [],
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

costPlanSchema.index({ user: 1, updatedAt: -1 });

const CostPlan = mongoose.model("CostPlan", costPlanSchema);
export default CostPlan;
