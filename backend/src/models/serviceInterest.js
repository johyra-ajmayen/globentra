import mongoose from "mongoose";

// ============================================================================
// Services beyond study abroad (Phase 6): medical treatment abroad, travel, overseas jobs,
// academic careers and relocation. Anyone can ask for free help with one of them on its page
// (/services/:kind): they say what they need and how they want to be contacted, get a
// confirmation email, and the team replies within 2 working days (Admin -> Service requests).
// (The collection began as a waitlist for these services, hence the model's name.)
//
// One entry per email per service: asking again updates the request and marks it "new" again.
// Only what the person typed is stored (no IP address).
// ============================================================================

export const SERVICE_KINDS = ["medical", "travel", "jobs", "academic", "relocation"];
export const INTEREST_STATUSES = ["new", "contacted"]; // shown to admins as "Needs a reply" / "Replied"
export const CONTACT_WAYS = ["email", "phone", "whatsapp"];

const serviceInterestSchema = new mongoose.Schema(
  {
    service: { type: String, enum: SERVICE_KINDS, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true, default: "" },
    contactBy: { type: String, enum: CONTACT_WAYS, default: "email" }, // how they want the reply
    country: { type: String, trim: true, default: "" },   // where they want to go (optional)
    option: { type: String, trim: true, default: "" },    // the option asked about, e.g. "Knee replacement in Chennai"
    message: { type: String, trim: true, default: "" },   // what they need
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
