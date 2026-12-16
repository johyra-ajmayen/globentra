import mongoose from "mongoose";

// Document formats supported by the templates library and review workflow.
export const DOCUMENT_TYPES = [
  "cv",
  "sop",
  "lor",
  "motivation-letter",
  "cover-letter",
  "research-proposal",
  "study-plan",
  "personal-statement",
  "teaching-statement", // academic careers
  "summary",            // e.g. a patient's medical summary
  "checklist",          // documents and steps to prepare
  "plan",               // itineraries, budgets, moving timelines
  "letter",             // formal letters (enquiries, employer letters, sponsorship)
  "other",
];

// Target purpose / category-wise grouping (Scholarship, Job, PhD, etc.).
export const DOCUMENT_PURPOSES = [
  "scholarship",
  "phd",
  "job",
  "masters",
  "bachelor",
  "fellowship",
  "medical",    // medical treatment abroad
  "travel",     // travel and tourism
  "academic",   // academic careers (teaching and research posts)
  "relocation", // relocation and family
  "general",
];

// A downloadable document template (for example a CV, SOP, or LOR template).
// Admins upload or seed the file; visitors browse active ones category-wise and download them.
const documentTemplateSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },

    // Short, URL-safe identifier. Kept stable when the title changes, so links keep working.
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },

    description: { type: String, trim: true, default: "" },

    // Display category label (e.g. "CV & Resume", "Statements", "Recommendation Letters").
    category: { type: String, trim: true, default: "General" },

    // Structured classification for filtering by document type and application purpose.
    documentType: { type: String, enum: DOCUMENT_TYPES, default: "other" },
    purpose: { type: String, enum: DOCUMENT_PURPOSES, default: "general" },

    // Optional edition badge, e.g. "2026 Edition", "ATS-Friendly".
    versionLabel: { type: String, trim: true, default: "2026 Edition" },

    // Key sections, formatting tips, and review checkpoints for this template.
    guidelines: [{ type: String, trim: true }],

    // The uploaded file. Local paths only (/uploads/...), like opportunity images.
    fileUrl: { type: String, required: true, trim: true },
    fileName: { type: String, required: true, trim: true }, // original name, for display
    fileSize: { type: Number, default: 0 },                 // bytes
    fileType: { type: String, trim: true, default: "" },    // MIME type, e.g. application/pdf

    order: { type: Number, default: 0 },          // the order templates are shown in
    isActive: { type: Boolean, default: true },   // inactive templates are hidden from the public site
    isFeatured: { type: Boolean, default: false }, // highlighted starter templates

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    id: false,
    // Internal fields we never want in an API response
    toJSON: {
      transform: (doc, ret) => {
        delete ret.createdBy;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (doc, ret) => {
        delete ret.createdBy;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes for the public list and the admin filters
documentTemplateSchema.index({ isActive: 1, order: 1, title: 1 });
documentTemplateSchema.index({ documentType: 1, purpose: 1, isActive: 1 });
documentTemplateSchema.index({ category: 1 });

const DocumentTemplate = mongoose.model("DocumentTemplate", documentTemplateSchema);
export default DocumentTemplate;
