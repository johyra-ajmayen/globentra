import mongoose from "mongoose";
import { MODERATION_STATUSES, helpfulField, reportsField } from "./communityPost.js";

// An answer to a community question, or a comment on a success story (Phase 3, task 15).
// parent: set on a reply to another answer (one level: a reply to a reply joins the same thread).
// Published straight away for members with a confirmed email address, like posts.
// Anyone signed in can answer; alumni (User.alumniOf) get a badge.

const communityAnswerSchema = new mongoose.Schema(
  {
    post: { type: mongoose.Schema.Types.ObjectId, ref: "CommunityPost", required: true },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: "CommunityAnswer", default: null },
    author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    anonymous: { type: Boolean, default: false },
    body: { type: String, required: true, trim: true },

    status: { type: String, enum: MODERATION_STATUSES, default: "pending" },
    helpful: helpfulField,
    reports: reportsField,
    hiddenByReports: { type: Boolean, default: false },
    rejectReason: { type: String, trim: true, default: "" },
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

communityAnswerSchema.index({ post: 1, status: 1, publishedAt: 1 });
communityAnswerSchema.index({ author: 1, createdAt: -1 });
communityAnswerSchema.index({ status: 1, createdAt: 1 });
communityAnswerSchema.index({ parent: 1 });
communityAnswerSchema.index({ "reports.0.at": 1 });

const CommunityAnswer = mongoose.model("CommunityAnswer", communityAnswerSchema);
export default CommunityAnswer;
