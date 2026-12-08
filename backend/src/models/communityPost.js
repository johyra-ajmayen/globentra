import mongoose from "mongoose";

// Community (Phase 3, task 15): questions for alumni and success stories from Bangladeshi students.
// Nothing is public until an admin approves it ("published"). Answers are in communityAnswer.js.

export const POST_KINDS = ["question", "story"];
export const MODERATION_STATUSES = ["pending", "published", "rejected"];

const communityPostSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: POST_KINDS, required: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    anonymous: { type: Boolean, default: false }, // the public sees "A GLOBENTRA member"; admins see who
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    country: { type: String, trim: true, default: "" },   // the destination it is about (optional)
    programme: { type: String, trim: true, default: "" }, // stories: the scholarship or programme

    status: { type: String, enum: MODERATION_STATUSES, default: "pending" },
    rejectReason: { type: String, trim: true, default: "" }, // shown to the author
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
    publishedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

communityPostSchema.index({ status: 1, kind: 1, publishedAt: -1 });
communityPostSchema.index({ author: 1, createdAt: -1 });

const CommunityPost = mongoose.model("CommunityPost", communityPostSchema);
export default CommunityPost;
