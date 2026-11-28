import mongoose from "mongoose";

// A downloadable document template (for example a statement-of-purpose or CV template).
// Admins upload the file; visitors browse the active ones and download them.
const documentTemplateSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },

    // Short, URL-safe identifier. Kept stable when the title changes, so links keep working.
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },

    description: { type: String, trim: true, default: "" },
    category: { type: String, trim: true, default: "General" },

    // The uploaded file. Local paths only (/uploads/...), like opportunity images.
    fileUrl: { type: String, required: true, trim: true },
    fileName: { type: String, required: true, trim: true }, // original name, for display
    fileSize: { type: Number, default: 0 },                 // bytes
    fileType: { type: String, trim: true, default: "" },    // MIME type, e.g. application/pdf

    order: { type: Number, default: 0 },        // the order templates are shown in
    isActive: { type: Boolean, default: true }, // inactive templates are hidden from the public site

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

// Indexes for the public list and the admin search
documentTemplateSchema.index({ isActive: 1, order: 1, title: 1 });
documentTemplateSchema.index({ category: 1 });

const DocumentTemplate = mongoose.model("DocumentTemplate", documentTemplateSchema);
export default DocumentTemplate;
