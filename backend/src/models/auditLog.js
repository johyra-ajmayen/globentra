import mongoose from "mongoose";

// What kind of thing an admin action changed (used for filtering the log).
export const AUDIT_TARGETS = [
  "user", "opportunity", "category", "homepage", "template", "guidance", "document-request", "price", "offer", "order",
  "site", "contact", // Module 31: contact details, Contact page messages
  "country-guide", // Phase 1: country guides
  "community", // Phase 3: community posts and answers
  "consultation", // Phase 5: consultation times and bookings
  "interview-question", // Phase 5: visa interview practice questions
  "ai-settings", // Admin -> AI assistant: which AI answers
  "support", // Phase 5: support tickets
  "service-interest", // Phase 6: requests for help with a service
  "service-option",   // Phase 6: options of a service (Admin -> Service options)
  "service-package",  // service packages at one fixed price (Admin -> Pricing)
];

const ONE_YEAR = 365 * 24 * 60 * 60;

// One admin action, e.g. "Refunded BDT 1,500 for Check: My CV".
// APPEND-ONLY: the app never edits or deletes entries (there are no routes for it); MongoDB removes
// entries older than a year automatically. The admin's name and email are COPIED in, so the entry
// still makes sense if that admin account is deleted later.
// Never store secrets or personal content here: field NAMES, statuses and amounts only.
const auditLogSchema = new mongoose.Schema(
  {
    // The admin who did it; null for GLOBENTRA's own automatic jobs (feature 3: the daily check),
    // whose actorName is "Automatic daily check".
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    actorName: { type: String, trim: true, default: "" },
    actorEmail: { type: String, trim: true, default: "" },
    action: { type: String, required: true, trim: true },   // e.g. "order.refund"
    targetType: { type: String, enum: AUDIT_TARGETS, required: true },
    targetId: { type: String, default: "" },
    summary: { type: String, required: true, trim: true },  // plain English, shown in the admin page
    details: { type: mongoose.Schema.Types.Mixed, default: {} }, // small facts: changed fields, before/after
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ targetType: 1, createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: ONE_YEAR });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);
export default AuditLog;
