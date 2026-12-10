import crypto from "node:crypto";
import InterviewQuestion from "../models/interviewQuestion.js";
import InterviewPractice, { MAX_PRACTICES } from "../models/interviewPractice.js";
import { BUILT_IN_QUESTIONS, INTERVIEW_COUNTRIES, INTERVIEW_TOPICS } from "../utils/interviewQuestions.js";
import { interviewFeedback } from "../utils/interviewFeedback.js";
import { feedbackSchema, practiceSchema, questionSchema } from "../validators/interviewValidators.js";
import { normalizeLanguage } from "../utils/messages.js";
import { audit } from "../utils/audit.js";

// ============================================================================
// Visa interview practice (Phase 5).
// The questions are the built-in ones (utils/interviewQuestions.js) with the admin's changes on
// top: an edited built-in question replaces the original, a hidden one is left out, and questions
// the admin added are included.
// ============================================================================

const firstIssue = (result) => result.error.issues[0].message;
const FIELDS = ["key", "builtIn", "country", "topic", "textEn", "textBn", "points", "hidden"];
const pick = (q) => Object.fromEntries(FIELDS.map((f) => [f, q[f]]));

// Every question, with its state for the admin page: edited (a built-in one the admin changed).
export async function allQuestions() {
  const saved = await InterviewQuestion.find().sort({ createdAt: 1 }).lean();
  const byKey = new Map(saved.map((q) => [q.key, q]));
  const builtIns = BUILT_IN_QUESTIONS.map((q) => {
    const edit = byKey.get(q.key);
    return edit ? { ...pick({ ...edit, builtIn: true }), edited: true } : { ...pick({ ...q, textBn: q.textBn || "", hidden: false }), builtIn: true, edited: false };
  });
  const added = saved.filter((q) => !q.builtIn).map((q) => ({ ...pick(q), builtIn: false, edited: false }));
  return [...builtIns, ...added];
}

const visible = (questions) => questions.filter((q) => !q.hidden);
const forCountry = (questions, country) => questions.filter((q) => !q.country || q.country === country);

// The countries a student can choose: the built-in ones, then any the admin added questions for.
const countriesOf = (questions) => {
  const extra = [...new Set(questions.map((q) => q.country).filter((c) => c && !INTERVIEW_COUNTRIES.includes(c)))].sort();
  return [...INTERVIEW_COUNTRIES, ...extra];
};

// What the student's page needs: no keywords (they are only for the demo check).
const forStudent = (q) => ({
  key: q.key, country: q.country, topic: q.topic, textEn: q.textEn, textBn: q.textBn,
  points: (q.points || []).map((p) => ({ en: p.en, bn: p.bn || "" })),
});

// GET /api/interview/questions?country=Germany  (public)
// Without a country: just the list of countries.
export const listQuestions = async (req, res) => {
  try {
    const questions = visible(await allQuestions());
    const countries = countriesOf(questions);
    const country = typeof req.query.country === "string" ? req.query.country.trim() : "";
    if (!country) return res.json({ countries });
    res.json({ countries, country, questions: forCountry(questions, country).map(forStudent) });
  } catch (error) {
    console.error("Interview questions error:", error.message);
    res.status(500).json({ message: "Could not load the interview questions" });
  }
};

// POST /api/interview/feedback  { key, country, answer, language? }  (signed in)
export const getAnswerFeedback = async (req, res) => {
  const result = feedbackSchema.safeParse(req.body ?? {});
  if (!result.success) return res.status(400).json({ message: firstIssue(result) });
  const { key, country, answer } = result.data;
  try {
    const question = visible(await allQuestions()).find((q) => q.key === key);
    if (!question) return res.status(404).json({ message: "That question is no longer available. Start a new practice." });
    const language = result.data.language || normalizeLanguage(req.user.language);
    res.json(await interviewFeedback(question, answer, country, language));
  } catch (error) {
    console.error("Interview feedback error:", error.message);
    res.status(500).json({ message: "The feedback could not be prepared right now. Please try again." });
  }
};

// ---------- the student's saved scores (only ever their own) ----------

// GET /api/interview/practices
export const listMyPractices = async (req, res) => {
  const practices = await InterviewPractice.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(MAX_PRACTICES).select("-user").lean();
  res.json({ practices });
};

// POST /api/interview/practices  { country, questions, answered, score }
export const savePractice = async (req, res) => {
  const result = practiceSchema.safeParse(req.body ?? {});
  if (!result.success) return res.status(400).json({ message: firstIssue(result) });
  if (result.data.answered > result.data.questions) return res.status(400).json({ message: "More answers than questions" });
  const practice = await InterviewPractice.create({ ...result.data, score: Math.round(result.data.score * 10) / 10, user: req.user._id });
  // Keep the latest MAX_PRACTICES
  const old = await InterviewPractice.find({ user: req.user._id }).sort({ createdAt: -1 }).skip(MAX_PRACTICES).select("_id").lean();
  if (old.length) await InterviewPractice.deleteMany({ _id: { $in: old.map((p) => p._id) } });
  const { user, ...saved } = practice.toJSON(); // eslint-disable-line no-unused-vars
  res.status(201).json({ practice: saved });
};

// ---------- admin ----------

// GET /api/admin/interview-questions
export const adminListQuestions = async (req, res) => {
  const questions = await allQuestions();
  res.json({ questions, countries: countriesOf(questions), builtInCountries: INTERVIEW_COUNTRIES, topics: INTERVIEW_TOPICS });
};

const cleanPoints = (points) => points.map((p) => ({ en: p.en, bn: p.bn || "", keywords: [...new Set(p.keywords || [])], details: Boolean(p.details) }));

// POST /api/admin/interview-questions  (add a question)
export const adminAddQuestion = async (req, res) => {
  const result = questionSchema.safeParse(req.body ?? {});
  if (!result.success) return res.status(400).json({ message: firstIssue(result) });
  const d = result.data;
  const question = await InterviewQuestion.create({
    key: `custom-${crypto.randomBytes(6).toString("hex")}`, builtIn: false,
    country: d.country || "", topic: d.topic, textEn: d.textEn, textBn: d.textBn || "",
    points: cleanPoints(d.points), hidden: Boolean(d.hidden), updatedBy: req.user._id,
  });
  await audit(req, { action: "interview.add", targetType: "interview-question", targetId: question.key, summary: `Added an interview question: ${d.textEn}` });
  res.status(201).json({ question: { ...pick(question.toJSON()), edited: false } });
};

// PUT /api/admin/interview-questions/:key  (edit, hide or show a question)
export const adminUpdateQuestion = async (req, res) => {
  const key = String(req.params.key);
  const result = questionSchema.safeParse(req.body ?? {});
  if (!result.success) return res.status(400).json({ message: firstIssue(result) });
  const builtIn = BUILT_IN_QUESTIONS.some((q) => q.key === key);
  if (!builtIn && !(await InterviewQuestion.exists({ key, builtIn: false }))) return res.status(404).json({ message: "Question not found" });
  const d = result.data;
  const set = {
    builtIn, country: d.country || "", topic: d.topic, textEn: d.textEn, textBn: d.textBn || "",
    points: cleanPoints(d.points), hidden: Boolean(d.hidden), updatedBy: req.user._id,
  };
  const question = await InterviewQuestion.findOneAndUpdate({ key }, { $set: set, $setOnInsert: { key } }, { upsert: true, returnDocument: "after", runValidators: true });
  await audit(req, { action: "interview.update", targetType: "interview-question", targetId: key, summary: `${d.hidden ? "Hid" : "Updated"} an interview question: ${d.textEn}` });
  res.json({ question: { ...pick(question.toJSON()), edited: builtIn } });
};

// DELETE /api/admin/interview-questions/:key
// An added question is deleted; a built-in one goes back to its original wording.
export const adminDeleteQuestion = async (req, res) => {
  const key = String(req.params.key);
  const builtIn = BUILT_IN_QUESTIONS.some((q) => q.key === key);
  const deleted = await InterviewQuestion.findOneAndDelete({ key });
  if (!deleted && !builtIn) return res.status(404).json({ message: "Question not found" });
  await audit(req, {
    action: builtIn ? "interview.reset" : "interview.delete", targetType: "interview-question", targetId: key,
    summary: builtIn ? "Reset an interview question to the built-in version" : `Deleted an interview question: ${deleted.textEn}`,
  });
  res.json({ message: builtIn ? "Question reset" : "Question deleted" });
};
