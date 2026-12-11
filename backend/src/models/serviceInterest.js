import mongoose from "mongoose";

// ============================================================================
// Services beyond study abroad (Phase 6): medical treatment abroad, travel, overseas jobs,
// academic careers and relocation. They are UPCOMING: GLOBENTRA does not offer them yet, so the
// site only lets people join a waitlist ("tell me when it opens"). Admins see the list in
// Admin -> Service waitlist and can contact people when a service opens.
//
// One entry per email per service: joining again updates the details instead of adding a copy.
// Only what the person typed is stored (no IP address).
// ============================================================================

export const SERVICE_KINDS = ["medical", "travel", "jobs", "academic", "relocation"];
export const INTEREST_STATUSES = ["new", "contacted"];

const serviceInterestSchema = new mongoose.Schema(
  {
    service: { type: String, enum: SERVICE_KINDS, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: "" },
    country: { type: String, trim: true, default: "" },   // where they want to go (optional)
    message: { type: String, trim: true, default: "" },   // what they need (optional)
    language: { type: String, enum: ["en", "bn"], default: "en" },
    status: { type: String, enum: INTEREST_STATUSES, default: "new" },
    contactedAt: { type: Date, default: null },
    contactedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

serviceInterestSchema.index({ service: 1, email: 1 }, { unique: true });
serviceInterestSchema.index({ service: 1, status: 1, createdAt: -1 });

const ServiceInterest = mongoose.model("ServiceInterest", serviceInterestSchema);
export default ServiceInterest;
