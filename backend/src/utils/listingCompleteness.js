// "Listing completeness" (Phase 1): how much of the information students are matched on a
// listing has. Shown to admins as a score (0-100) with what is missing, plus a filter for
// incomplete listings (?complete=no). Never shown to students.
//
// Each check applies only to the listing types where it makes sense (a conference has no tuition).
// A check also passes when the admin wrote the information as text instead of a number, e.g.
// "No minimum CGPA is published" in Academic requirements, so every listing can reach 100%.
//
// The same rules exist twice: as JavaScript (for the score) and as a MongoDB condition (for the
// filter). tests/listingCompleteness.test.js checks that the two always agree.

const STUDY = ["scholarship", "university", "fellowship", "exchange"];
const ALL_BUT_DESTINATION = ["scholarship", "university", "fellowship", "exchange", "course", "event"];
const ALL = [...ALL_BUT_DESTINATION, "destination"];

const blank = (v) => v == null || String(v).trim() === "";
const emptyList = (v) => !Array.isArray(v) || v.length === 0;
// MongoDB versions of "blank" and "empty list" (missing fields count as empty too)
const blankQ = (field) => ({ $or: [{ [field]: { $exists: false } }, { [field]: null }, { [field]: "" }] });
const emptyListQ = (field) => ({ $or: [{ [field]: { $exists: false } }, { [field]: { $size: 0 } }] });
const nullQ = (field) => ({ [field]: null }); // matches null AND missing

export const COMPLETENESS_CHECKS = [
  {
    key: "subjects", label: "Subjects", types: [...STUDY, "course"],
    missing: (o) => emptyList(o.subjects),
    missingQ: emptyListQ("subjects"),
  },
  {
    key: "degreeLevels", label: "Degree levels", types: STUDY,
    missing: (o) => emptyList(o.degreeLevels),
    missingQ: emptyListQ("degreeLevels"),
  },
  {
    key: "english", label: "English test minimum (IELTS, TOEFL or Duolingo)", types: STUDY,
    missing: (o) => o.ieltsMin == null && o.toeflMin == null && o.duolingoMin == null && blank(o.englishRequirements),
    missingQ: { $and: [nullQ("ieltsMin"), nullQ("toeflMin"), nullQ("duolingoMin"), blankQ("englishRequirements")] },
  },
  {
    key: "academic", label: "Minimum CGPA", types: STUDY,
    missing: (o) => o.cgpaMin == null && blank(o.academicRequirements),
    missingQ: { $and: [nullQ("cgpaMin"), blankQ("academicRequirements")] },
  },
  {
    key: "tuition", label: "Tuition", types: ["scholarship", "university", "exchange", "course"],
    missing: (o) => o.tuitionPerYear == null && blank(o.tuitionInfo),
    missingQ: { $and: [nullQ("tuitionPerYear"), blankQ("tuitionInfo")] },
  },
  {
    key: "living", label: "Living cost", types: ["university", "exchange", "destination"],
    missing: (o) => o.livingCostPerYear == null,
    missingQ: nullQ("livingCostPerYear"),
  },
  {
    key: "deadline", label: "Deadline (or 'no fixed deadline')", types: ALL_BUT_DESTINATION,
    missing: (o) => o.deadline == null && !o.rollingDeadline,
    missingQ: { $and: [nullQ("deadline"), { rollingDeadline: { $ne: true } }] },
  },
  {
    key: "bangladesh", label: "Bangladesh eligibility checked", types: ALL,
    missing: (o) => !o.bangladeshEligibility?.status || o.bangladeshEligibility.status === "needs-verification",
    missingQ: { "bangladeshEligibility.status": { $in: [null, "needs-verification"] } },
  },
];

// { score: 0-100, missing: [{ key, label }] } for one listing (a document or a plain object).
export function listingCompleteness(o) {
  const applicable = COMPLETENESS_CHECKS.filter((c) => c.types.includes(o.type));
  const missing = applicable.filter((c) => c.missing(o)).map(({ key, label }) => ({ key, label }));
  const score = applicable.length ? Math.round(((applicable.length - missing.length) / applicable.length) * 100) : 100;
  return { score, missing };
}

// MongoDB condition: listings with at least one missing item (score below 100).
export function incompleteListingsQuery() {
  return { $or: COMPLETENESS_CHECKS.map((c) => ({ $and: [{ type: { $in: c.types } }, c.missingQ] })) };
}
