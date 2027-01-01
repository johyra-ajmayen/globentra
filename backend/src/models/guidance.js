import mongoose from "mongoose";

// "faq" = a question with an answer. "guide" = a short article with a title and body.
export const GUIDANCE_KINDS = ["faq", "guide"];

const guidanceSchema = new mongoose.Schema(
  {
    // For a FAQ this is the question; for a guide it is the title.
    title: { type: String, required: true, trim: true },

    // Plain text. Blank lines separate paragraphs on the public page.
    body: { type: String, required: true, trim: true },

    kind: { type: String, enum: GUIDANCE_KINDS, default: "faq" },
    category: { type: String, trim: true, default: "General" },

    // The Bangla version (optional). An empty field shows the English one on the Bangla site,
    // the same way service packages do it.
    bn: {
      title: { type: String, trim: true, default: "" },
      body: { type: String, trim: true, default: "" },
      category: { type: String, trim: true, default: "" },
    },

    order: { type: Number, default: 0 },        // the order entries are shown in
    isPublished: { type: Boolean, default: true }, // unpublished entries stay in the admin only

    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    id: false,
    // Internal fields we never want in an API response
    toJSON: {
      transform: (doc, ret) => {
        delete ret.updatedBy;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform: (doc, ret) => {
        delete ret.updatedBy;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes for the public list and the admin search
guidanceSchema.index({ isPublished: 1, kind: 1, order: 1 });
guidanceSchema.index({ category: 1 });

const Guidance = mongoose.model("Guidance", guidanceSchema);
export default Guidance;
