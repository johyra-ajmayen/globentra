import mongoose from "mongoose";
import { DOCUMENT_PURPOSES, DOCUMENT_TYPES } from "./documentTemplate.js";

// Services applicants can request when submitting a document:
// - check: review an uploaded draft and return feedback / checklist evaluation
// - correction: edit/polish an uploaded draft and return a corrected file
// - make: create a tailored draft from the applicant's brief and target purpose
export const SERVICE_TYPES = ["check", "correction", "make"];
export const REQUEST_STATUSES = ["pending", "in-review", "needs-info", "completed"];
export const REQUEST_PRIORITIES = ["normal", "urgent"];

const fileSubSchema = new mongoose.Schema(
  {
    fileUrl: { type: String, trim: true, default: "" },
    fileName: { type: String, trim: true, default: "" },
    fileSize: { type: Number, default: 0 },
    fileType: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const checklistItemSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    passed: { type: Boolean, default: false },
    note: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const hideInternal = (doc, ret) => {
  delete ret.__v;
  return ret;
};

const documentRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    serviceType: { type: String, enum: SERVICE_TYPES, required: true },
    documentType: { type: String, enum: DOCUMENT_TYPES, default: "other" },
    purpose: { type: String, enum: DOCUMENT_PURPOSES, default: "general" },

    title: { type: String, required: true, trim: true },
    targetOpportunity: { type: String, trim: true, default: "" },
    templateId: { type: mongoose.Schema.Types.ObjectId, ref: "DocumentTemplate", default: null },

    // Applicant instructions, background notes, or answers for "make one".
    userNotes: { type: String, trim: true, default: "" },

    // Uploaded draft for "check" or "correction" (optional for "make").
    userFile: { type: fileSubSchema, default: null },

    targetDeadline: { type: Date, default: null },
    priority: { type: String, enum: REQUEST_PRIORITIES, default: "normal" },
    status: { type: String, enum: REQUEST_STATUSES, default: "pending" },

    // Admin review outputs
    score: { type: Number, min: 0, max: 100, default: null },
    checklist: { type: [checklistItemSchema], default: [] },
    adminFeedback: { type: String, trim: true, default: "" },

    // Corrected or newly created file returned by the admin team.
    correctedFile: { type: fileSubSchema, default: null },

    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: hideInternal },
    toObject: { transform: hideInternal },
  }
);

documentRequestSchema.index({ status: 1, createdAt: -1 });
documentRequestSchema.index({ serviceType: 1, documentType: 1, purpose: 1 });
documentRequestSchema.index({ user: 1, createdAt: -1 });

const DocumentRequest = mongoose.model("DocumentRequest", documentRequestSchema);
export default DocumentRequest;
