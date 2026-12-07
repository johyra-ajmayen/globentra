import { z } from "zod";
import { CURRENT_LEVELS, ENGLISH_TESTS } from "../models/user.js";

// Study profile (feature 1, extended in Phase 1). Every part is optional; lists are cleaned
// (trimmed, no duplicates).
const cleanList = (label) =>
  z.array(z.string().trim().min(2, `Each ${label} needs at least 2 characters`).max(60, `A ${label} is too long`))
    .max(5, `Choose up to 5 ${label}s`)
    .transform((list) => list.filter((v, i) => list.findIndex((w) => w.toLowerCase() === v.toLowerCase()) === i)); // first spelling wins

// The score range of each English test (a test with no score, like an MOI letter, has none).
export const ENGLISH_SCORE_RULES = {
  ielts: { min: 0, max: 9, step: 0.5, message: "An IELTS score is between 0 and 9, in half steps, e.g. 6.5" },
  toefl: { min: 0, max: 120, step: 1, message: "A TOEFL iBT score is a whole number between 0 and 120" },
  duolingo: { min: 10, max: 160, step: 1, message: "A Duolingo score is a whole number between 10 and 160" },
};

export const studyProfileSchema = z.object({
  degree: z.enum(["", "bachelor", "master", "phd", "other"]).default(""),
  fields: cleanList("field").default([]),
  countries: cleanList("country").default([]),
  // Older clients still send this; newer ones send englishTest + englishScore (see below).
  ieltsScore: z.number().min(0, "The score must be between 0 and 9").max(9, "The score must be between 0 and 9")
    .refine((n) => Number.isInteger(n * 2), "Use a whole or half score, e.g. 6.5").nullable().default(null),
  funding: z.enum(["", "fully-funded", "partially-funded"]).default(""),

  currentLevel: z.enum(CURRENT_LEVELS, { error: "Choose your current level from the list" }).default(""),
  backgroundSubject: z.string().trim().max(80, "Your subject is too long").default(""),
  cgpa: z.number({ error: "Your CGPA must be a number" }).min(0, "Your CGPA cannot be negative").max(100, "Your CGPA is too high").nullable().default(null),
  cgpaScale: z.union([z.literal(4), z.literal(5), z.literal(10), z.literal(100)], { error: "The grading scale must be 4, 5, 10 or 100" }).default(4),
  budgetBdt: z.number({ error: "Your budget must be a number" }).min(0, "Your budget cannot be negative").max(1000000000, "Your budget is too high").nullable().default(null),
  englishTest: z.enum(ENGLISH_TESTS, { error: "Choose an English test from the list" }).default(""),
  englishScore: z.number({ error: "Your English score must be a number" }).nullable().default(null),
}).strict().superRefine((p, ctx) => {
  if (p.cgpa != null && p.cgpa > p.cgpaScale) {
    ctx.addIssue({ code: "custom", path: ["cgpa"], message: `Your CGPA cannot be higher than the scale (${p.cgpaScale})` });
  }
  const rule = ENGLISH_SCORE_RULES[p.englishTest];
  if (p.englishScore != null) {
    if (!rule) {
      ctx.addIssue({ code: "custom", path: ["englishScore"], message: "Choose the test this score is from" });
    } else if (p.englishScore < rule.min || p.englishScore > rule.max || !Number.isInteger(p.englishScore / rule.step)) {
      ctx.addIssue({ code: "custom", path: ["englishScore"], message: rule.message });
    }
  }
}).transform((p) => {
  // Older clients: an IELTS score on its own means "IELTS".
  if (!p.englishTest && p.englishScore == null && p.ieltsScore != null) return { ...p, englishTest: "ielts", englishScore: p.ieltsScore };
  // A test without a score (MOI letter, no test yet) keeps no score.
  if (!ENGLISH_SCORE_RULES[p.englishTest]) return { ...p, englishScore: null, ieltsScore: null };
  // ieltsScore stays in step, so older code that reads it keeps working.
  return { ...p, ieltsScore: p.englishTest === "ielts" ? p.englishScore : null };
});
