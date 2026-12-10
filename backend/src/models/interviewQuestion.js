import mongoose from "mongoose";
import { INTERVIEW_TOPICS } from "../utils/interviewQuestions.js";

// Visa interview practice (Phase 5): the admin's changes to the questions.
// The built-in questions live in utils/interviewQuestions.js. A record here either REPLACES a
// built-in question (builtIn: true, same key; deleting the record resets it) or is a question the
// admin added (builtIn: false). Nothing is stored until an admin edits something.
const pointSchema = new mongoose.Schema(
  {
    en: { type: String, trim: true, required: true },
    bn: { type: String, trim: true, default: "" },
    keywords: { type: [String], default: [] }, // the demo check: any of these words found = covered
    details: { type: Boolean, default: false }, // the demo check: the answer has numbers or names
  },
  { _id: false }
);

const interviewQuestionSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    builtIn: { type: Boolean, default: false },
    country: { type: String, trim: true, default: "" }, // "" = asked for every country
    topic: { type: String, enum: INTERVIEW_TOPICS, default: "other" },
    textEn: { type: String, trim: true, required: true },
    textBn: { type: String, trim: true, default: "" },
    points: { type: [pointSchema], default: [] },
    hidden: { type: Boolean, default: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

const InterviewQuestion = mongoose.model("InterviewQuestion", interviewQuestionSchema);
export default InterviewQuestion;
