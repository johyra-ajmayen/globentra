import mongoose from "mongoose";

// Community (Phase 3, task 15): questions and success stories from Bangladeshi students.
// Members with a confirmed email address are published straight away; other posts wait for an
// admin ("pending"). Anyone can report a post; after REPORTS_TO_HIDE reports it is hidden until an
// admin looks at it. Answers, comments and replies are in communityAnswer.js.

export const POST_KINDS = ["question", "story"];
export const MODERATION_STATUSES = ["pending", "published", "rejected"];
export const REPORT_REASONS = ["spam", "rude", "wrong", "private", "other"];
export const REPORTS_TO_HIDE = 3;

// Shared by posts and answers: who found it helpful, and who reported it (one report per member).
export const helpfulField = { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], default: [] };
export const reportsField = {
  type: [{
    _id: false,
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    note: { type: String, trim: true, maxlength: 300, default: "" },
    at: { type: Date, default: Date.now },
  }],
  default: [],
};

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
    helpful: helpfulField,
    reports: reportsField,
    hiddenByReports: { type: Boolean, default: false }, // hidden automatically, waiting for an admin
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
communityPostSchema.index({ "reports.0.at": 1 });

const CommunityPost = mongoose.model("CommunityPost", communityPostSchema);
export default CommunityPost;
