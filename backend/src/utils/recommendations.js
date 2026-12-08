import Opportunity from "../models/opportunity.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import Application from "../models/application.js";
import { escapeRegex } from "./escapeRegex.js";
import { toBdt } from "./currency.js";

// ============================================================================
// "Recommended for you" (feature 1, extended in Phase 1): published, still-open opportunities
// that fit the student's study profile, best first, each with the REASONS it fits (shown to
// the student, e.g. "Your CGPA 3.4 meets the 3.0 minimum").
//
// Left out on purpose, because the student clearly cannot meet them (yet):
//  - another degree level;
//  - a stated minimum for the student's English test that is above their score;
//  - a stated minimum CGPA (on the same grading scale) above the student's CGPA;
//  - a yearly cost clearly above the student's budget (more than 1.5x, after a rough conversion
//    to taka; fully funded listings are never left out for cost);
//  - "not open to Bangladeshi applicants";
//  - listings the student already saved or tracks (they have them already).
// Unknown is never a reason to leave something out: a listing with no stated minimum stays in.
// ============================================================================

export const isProfileSet = (p) => Boolean(p && (p.degree || p.fields?.length || p.countries?.length || p.backgroundSubject));

// The parts of the profile the dashboard asks for until they are filled in.
const PROFILE_PARTS = [
  ["currentLevel", (p) => Boolean(p.currentLevel)],
  ["degree", (p) => Boolean(p.degree)],
  ["fields", (p) => p.fields?.length > 0],
  ["backgroundSubject", (p) => Boolean(p.backgroundSubject)],
  ["cgpa", (p) => p.cgpa != null],
  ["english", (p) => Boolean(p.englishTest) && (!["ielts", "toefl", "duolingo"].includes(p.englishTest) || p.englishScore != null)],
  ["budget", (p) => p.budgetBdt != null || p.funding === "fully-funded"],
];
// { done, missing: ["cgpa", ...] }
export function profileStatus(p = {}) {
  const missing = PROFILE_PARTS.filter(([, ok]) => !ok(p)).map(([key]) => key);
  return { done: missing.length === 0, missing };
}

// The profile's English test and score. Older profiles only have an IELTS score.
export function englishOf(p = {}) {
  if (p.englishTest) return { test: p.englishTest, score: p.englishScore ?? null };
  if (p.ieltsScore != null) return { test: "ielts", score: p.ieltsScore };
  return { test: "", score: null };
}
const MIN_FIELD = { ielts: "ieltsMin", toefl: "toeflMin", duolingo: "duolingoMin" };
const TEST_NAMES = { ielts: "IELTS", toefl: "TOEFL iBT", duolingo: "Duolingo", moi: "medium-of-instruction letter", none: "no test yet" };

const POINTS = { field: 3, degree: 3, background: 2, country: 2, funding: 2, cgpa: 1, english: 1, budget: 1, bangladesh: 1 };
const TOO_EXPENSIVE = 1.5; // left out above 1.5x the budget
const fmt = (n) => String(Math.round(n * 100) / 100);

// The yearly cost of a listing in taka (tuition + living, whatever is known), or null.
function yearlyCostBdt(o) {
  if (o.tuitionPerYear == null && o.livingCostPerYear == null) return null;
  const amount = (o.tuitionPerYear || 0) + (o.livingCostPerYear || 0);
  return toBdt(amount, o.costCurrency);
}

// Checks one listing against the profile. Returns null (leave it out) or the reasons it fits.
export function matchListing(o, p) {
  const reasons = [];

  // Degree level: a PhD grant is not for a bachelor's student.
  if (p.degree && o.degreeLevels?.length && !o.degreeLevels.includes(p.degree)) return null;

  // English: compare only with the minimum for the SAME test.
  const english = englishOf(p);
  const minField = MIN_FIELD[english.test];
  if (minField && english.score != null && o[minField] != null) {
    if (english.score < o[minField]) return null;
    reasons.push({ key: "english", value: english.test, values: { test: english.test, score: fmt(english.score), min: fmt(o[minField]) } });
  }

  // CGPA: compared only on the same grading scale (converting between scales is not exact).
  if (p.cgpa != null && o.cgpaMin != null && (o.cgpaScale || 4) === (p.cgpaScale || 4)) {
    if (p.cgpa < o.cgpaMin) return null;
    reasons.push({ key: "cgpa", value: fmt(o.cgpaMin), values: { cgpa: fmt(p.cgpa), min: fmt(o.cgpaMin) } });
  }

  // Budget: fully funded listings are fine whatever the budget.
  const cost = o.fundingType === "fully-funded" ? null : yearlyCostBdt(o);
  if (p.budgetBdt != null && cost != null) {
    if (cost > p.budgetBdt * TOO_EXPENSIVE) return null;
    if (cost <= p.budgetBdt) reasons.push({ key: "budget", value: String(cost), values: { cost } });
  }

  const fieldPatterns = (p.fields || []).map((f) => ({ name: f, re: new RegExp(escapeRegex(f), "i") }));
  const inListing = (re) => (o.subjects || []).some((s) => re.test(s)) || re.test(o.title);
  const field = fieldPatterns.find(({ re }) => inListing(re));
  if (field) reasons.unshift({ key: "field", value: field.name });
  if (!field && p.backgroundSubject && inListing(new RegExp(escapeRegex(p.backgroundSubject), "i"))) {
    reasons.unshift({ key: "background", value: p.backgroundSubject });
  }
  if (p.degree && o.degreeLevels?.includes(p.degree)) reasons.push({ key: "degree", value: p.degree });
  if (p.countries?.includes(o.country)) reasons.push({ key: "country", value: o.country });
  if (p.funding && o.fundingType === p.funding) reasons.push({ key: "funding", value: p.funding });
  if (o.bangladeshEligibility?.status === "confirmed") reasons.push({ key: "bangladesh", value: "" });

  // At least a field, background, degree or country match: funding alone is not a reason.
  if (!reasons.some((r) => ["field", "background", "degree", "country"].includes(r.key))) return null;
  return reasons;
}

export async function recommendFor(user, { limit = 6 } = {}) {
  const p = user?.studyProfile || {};
  if (!isProfileSet(p)) return [];

  const [saved, tracked] = await Promise.all([
    SavedOpportunity.distinct("opportunity", { user: user._id }),
    Application.distinct("opportunity", { user: user._id, opportunity: { $ne: null } }),
  ]);

  // Candidates: open, published, not excluded, and matching at least ONE of degree, country or field.
  const anyMatch = [];
  if (p.degree) anyMatch.push({ degreeLevels: p.degree });
  if (p.countries?.length) anyMatch.push({ country: { $in: p.countries } });
  for (const f of [...(p.fields || []), p.backgroundSubject].filter(Boolean)) {
    const re = new RegExp(escapeRegex(f), "i");
    anyMatch.push({ subjects: re }, { title: re });
  }
  const candidates = await Opportunity.find({
    status: "published",
    _id: { $nin: [...saved, ...tracked] },
    "bangladeshEligibility.status": { $ne: "not-eligible" },
    $and: [
      { $or: [{ deadline: null }, { deadline: { $gte: new Date() } }] },
      { $or: anyMatch },
    ],
  })
    .select("title organization country type degreeLevels subjects fundingType deadline deadlineTimeZone ieltsMin toeflMin duolingoMin cgpaMin cgpaScale costCurrency tuitionPerYear livingCostPerYear image bangladeshEligibility")
    .limit(400)
    .lean();

  const scored = [];
  for (const o of candidates) {
    const reasons = matchListing(o, p);
    if (!reasons) continue;
    scored.push({ o, reasons, score: reasons.reduce((sum, r) => sum + POINTS[r.key], 0) });
  }

  const time = (o) => (o.deadline ? new Date(o.deadline).getTime() : Infinity);
  scored.sort((a, b) => b.score - a.score || time(a.o) - time(b.o));
  return scored.slice(0, limit).map(({ o, reasons }) => ({
    _id: o._id, title: o.title, organization: o.organization, country: o.country, type: o.type,
    fundingType: o.fundingType, deadline: o.deadline, image: o.image, reasons,
  }));
}

// A one-line description of the profile, for the AI guide's context (English; the guide answers
// in the student's language anyway).
export function describeProfile(p) {
  if (!isProfileSet(p)) return "";
  const english = englishOf(p);
  return [
    p.currentLevel && `current level: ${p.currentLevel}`,
    p.backgroundSubject && `background subject: ${p.backgroundSubject}`,
    p.degree && `target degree: ${p.degree}`,
    p.fields?.length && `fields: ${p.fields.join(", ")}`,
    p.countries?.length && `preferred countries: ${p.countries.join(", ")}`,
    p.cgpa != null && `CGPA: ${p.cgpa} out of ${p.cgpaScale || 4}`,
    english.test && `English: ${TEST_NAMES[english.test]}${english.score != null ? ` ${english.score}` : ""}`,
    p.budgetBdt != null && `budget: about ${p.budgetBdt} BDT a year`,
    p.funding && `funding wanted: ${p.funding}`,
  ].filter(Boolean).join("; ");
}
