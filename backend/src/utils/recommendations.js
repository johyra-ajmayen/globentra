import Opportunity from "../models/opportunity.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import Application from "../models/application.js";
import { escapeRegex } from "./escapeRegex.js";

// ============================================================================
// "Recommended for you" (feature 1): published, still-open opportunities that fit the student's
// study profile, best first, each with the REASONS it fits (shown to the student).
//
// Left out on purpose: listings for another degree level, listings whose stated English minimum
// is above the student's score, listings marked "not open to Bangladeshi applicants", and those
// the student already saved or tracks (they have them already).
// ============================================================================

export const isProfileSet = (p) => Boolean(p && (p.degree || p.fields?.length || p.countries?.length));

const POINTS = { field: 3, degree: 3, country: 2, funding: 2, ielts: 1, bangladesh: 1 };

export async function recommendFor(user, { limit = 6 } = {}) {
  const p = user?.studyProfile || {};
  if (!isProfileSet(p)) return [];

  const [saved, tracked] = await Promise.all([
    SavedOpportunity.distinct("opportunity", { user: user._id }),
    Application.distinct("opportunity", { user: user._id, opportunity: { $ne: null } }),
  ]);
  const fieldPatterns = (p.fields || []).map((f) => ({ name: f, re: new RegExp(escapeRegex(f), "i") }));

  // Candidates: open, published, not excluded, and matching at least ONE of degree, country or field.
  const anyMatch = [];
  if (p.degree) anyMatch.push({ degreeLevels: p.degree });
  if (p.countries?.length) anyMatch.push({ country: { $in: p.countries } });
  for (const { re } of fieldPatterns) anyMatch.push({ subjects: re }, { title: re });
  const candidates = await Opportunity.find({
    status: "published",
    _id: { $nin: [...saved, ...tracked] },
    "bangladeshEligibility.status": { $ne: "not-eligible" },
    $and: [
      { $or: [{ deadline: null }, { deadline: { $gte: new Date() } }] },
      { $or: anyMatch },
    ],
  })
    .select("title organization country type degreeLevels subjects fundingType deadline ieltsMin image bangladeshEligibility")
    .limit(400)
    .lean();

  const scored = [];
  for (const o of candidates) {
    // A listing for another degree level is not a recommendation (a PhD grant for a bachelor's student).
    if (p.degree && o.degreeLevels?.length && !o.degreeLevels.includes(p.degree)) continue;
    // Stated English minimum above the student's score: they could not apply yet.
    if (p.ieltsScore != null && o.ieltsMin != null && p.ieltsScore < o.ieltsMin) continue;

    const reasons = [];
    const field = fieldPatterns.find(({ re }) => (o.subjects || []).some((s) => re.test(s)) || re.test(o.title));
    if (field) reasons.push({ key: "field", value: field.name });
    if (p.degree && o.degreeLevels?.includes(p.degree)) reasons.push({ key: "degree", value: p.degree });
    if (p.countries?.includes(o.country)) reasons.push({ key: "country", value: o.country });
    if (p.funding && o.fundingType === p.funding) reasons.push({ key: "funding", value: p.funding });
    if (p.ieltsScore != null && o.ieltsMin != null) reasons.push({ key: "ielts", value: String(o.ieltsMin) });
    if (o.bangladeshEligibility?.status === "confirmed") reasons.push({ key: "bangladesh", value: "" });

    // At least a field, degree or country match: funding alone is not a reason to recommend.
    if (!reasons.some((r) => ["field", "degree", "country"].includes(r.key))) continue;
    const score = reasons.reduce((sum, r) => sum + POINTS[r.key], 0);
    scored.push({ o, reasons, score });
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
  return [
    p.degree && `target degree: ${p.degree}`,
    p.fields?.length && `fields: ${p.fields.join(", ")}`,
    p.countries?.length && `preferred countries: ${p.countries.join(", ")}`,
    p.ieltsScore != null && `IELTS (or equivalent): ${p.ieltsScore}`,
    p.funding && `funding wanted: ${p.funding}`,
  ].filter(Boolean).join("; ");
}
