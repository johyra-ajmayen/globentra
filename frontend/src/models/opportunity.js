import mongoose from "mongoose";

// Allowed values, written ONCE here. The validator and (later) the frontend forms reuse them.
export const OPPORTUNITY_TYPES = ["scholarship", "university", "destination"];
export const DEGREE_LEVELS = ["bachelor", "master", "phd", "other"];
export const FUNDING_TYPES = ["fully-funded", "partially-funded", "self-funded", "not-applicable"];

const opportunitySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: OPPORTUNITY_TYPES, required: true },

    // Who offers it: the university or the scholarship provider
    organization: { type: String, trim: true, default: "" },
    country: { type: String, required: true, trim: true },

    // An opportunity can cover several levels, e.g. both master and phd
    degreeLevels: [{ type: String, enum: DEGREE_LEVELS }],
    fundingType: { type: String, enum: FUNDING_TYPES, default: "not-applicable" },

    description: { type: String, required: true, trim: true },
    eligibility: { type: String, trim: true, default: "" },

    // Optional: some opportunities have no fixed deadline
    deadline: { type: Date, default: null },

    // The OFFICIAL page. Students must always confirm details there.
    officialLink: { type: String, required: true, trim: true },

    // Drafts are visible to admins only. Published ones appear on the public site.
    status: { type: String, enum: ["draft", "published"], default: "draft" },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// An index makes filtering by these fields fast when there are thousands of records
opportunitySchema.index({ status: 1, type: 1, country: 1 });

const Opportunity = mongoose.model("Opportunity", opportunitySchema);
export default Opportunity;