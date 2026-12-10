import mongoose from "mongoose";

export const MAX_PRACTICES = 30; // older ones are removed when a new one is saved

// One finished visa interview practice (Phase 5). Only the score is kept, so a student can see
// their progress; the answers themselves are never stored.
const interviewPracticeSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    country: { type: String, trim: true, required: true },
    questions: { type: Number, min: 1, max: 20, required: true }, // how many were asked
    answered: { type: Number, min: 0, max: 20, required: true }, // how many got an answer
    score: { type: Number, min: 0, max: 5, required: true }, // average of the answers' scores (1-5)
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

interviewPracticeSchema.index({ user: 1, createdAt: -1 });

const InterviewPractice = mongoose.model("InterviewPractice", interviewPracticeSchema);
export default InterviewPractice;
