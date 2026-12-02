import mongoose from "mongoose";

export const MAX_SAVED_SEARCHES = 10;

// A search a student saved on the Opportunity Explorer, e.g. "fully funded master's in Germany".
// When a matching opportunity is PUBLISHED, the student is notified (if alerts are on).
// The filters use the same names as the Explorer's address (?type=&country=&degree=...), so the
// same code (buildFilter) decides what matches, both on the page and for alerts.
const savedSearchSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, trim: true },
    filters: {
      search: { type: String, trim: true },
      type: { type: String, trim: true },
      country: { type: String, trim: true },
      degree: { type: String, trim: true },
      funding: { type: String, trim: true },
      category: { type: String, trim: true },
      subject: { type: String, trim: true },
      ielts: { type: Number },
    },
    alertsEnabled: { type: Boolean, default: true },
    lastMatchedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    id: false,
    minimize: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

savedSearchSchema.index({ user: 1, createdAt: -1 });
savedSearchSchema.index({ alertsEnabled: 1 });

const SavedSearch = mongoose.model("SavedSearch", savedSearchSchema);
export default SavedSearch;
