import mongoose from "mongoose";

// One document = "this user saved this opportunity"
const savedSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    opportunity: { type: mongoose.Schema.Types.ObjectId, ref: "Opportunity", required: true },
  },
  { timestamps: true } // createdAt tells us WHEN it was saved
);

// A user can save the same opportunity only once.
// Even if the button is double-clicked, the database itself refuses a duplicate.
savedSchema.index({ user: 1, opportunity: 1 }, { unique: true });

const SavedOpportunity = mongoose.model("SavedOpportunity", savedSchema);
export default SavedOpportunity;