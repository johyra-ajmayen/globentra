import mongoose from "mongoose";

// The steps of an application, in order. "offer", "rejected" and "withdrawn" are final results.
export const APPLICATION_STATUSES = [
  "planning",   // thinking about it, collecting information
  "preparing",  // writing documents, getting references
  "submitted",  // sent to the provider
  "interview",  // invited to an interview / next round
  "offer",      // accepted / scholarship awarded
  "rejected",   // not successful this time
  "withdrawn",  // the student decided not to continue
];
// Statuses that still need work from the student (used by the dashboard).
export const ACTIVE_STATUSES = ["planning", "preparing"];
// Statuses waiting for the provider's answer.
export const WAITING_STATUSES = ["submitted", "interview"];

export const MAX_CHECKLIST_ITEMS = 30;

const checklistItemSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    done: { type: Boolean, default: false },
  },
  { _id: false }
);

// One application a student is tracking. It is PRIVATE to that student.
// It can be linked to an opportunity on GLOBENTRA, or be a custom entry for a programme
// we do not list. Title, deadline and link are copied when it is created, so the tracker keeps
// working even if the opportunity is later edited or removed; the student can change them.
const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    opportunity: { type: mongoose.Schema.Types.ObjectId, ref: "Opportunity", default: null },

    title: { type: String, required: true, trim: true },
    organization: { type: String, trim: true, default: "" },
    country: { type: String, trim: true, default: "" },
    link: { type: String, trim: true, default: "" }, // official page (http/https only)

    status: { type: String, enum: APPLICATION_STATUSES, default: "planning" },
    deadline: { type: Date, default: null }, // the exact closing moment (task 11)
    deadlineTimeZone: { type: String, trim: true, default: "" }, // the zone it was written in, e.g. "Europe/Berlin"
    submittedAt: { type: Date, default: null }, // stamped automatically when marked "submitted"

    notes: { type: String, trim: true, default: "" },
    checklist: { type: [checklistItemSchema], default: [] }, // documents/tasks to prepare
    // After an offer (task 14): the ids of the visa and pre-departure items the student ticked
    // (utils/afterOffer.js makes the ids from each item's English text).
    afterOfferDone: { type: [String], default: [] },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

applicationSchema.index({ user: 1, updatedAt: -1 });
applicationSchema.index({ user: 1, status: 1, deadline: 1 });
// A student tracks each GLOBENTRA opportunity at most once (custom entries are not limited).
applicationSchema.index(
  { user: 1, opportunity: 1 },
  { unique: true, partialFilterExpression: { opportunity: { $type: "objectId" } } }
);

const Application = mongoose.model("Application", applicationSchema);
export default Application;
