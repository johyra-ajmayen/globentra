import { z } from "zod";
import { INTERVIEW_TOPICS } from "../utils/interviewQuestions.js";

// Visa interview practice (Phase 5).

export const MAX_ANSWER_CHARS = 3000;
const country = z.string().trim().max(60, "The country name is too long");

// An admin's version of a question (adding one, or editing a built-in or added one).
export const questionSchema = z.object({
  country: country.optional(),
  topic: z.enum(INTERVIEW_TOPICS, { error: "Choose a topic" }),
  textEn: z.string({ error: "Write the question in English" }).trim().min(5, "Write the question in English").max(300, "The question is too long (300 characters at most)"),
  textBn: z.string().trim().max(300, "The Bangla question is too long (300 characters at most)").optional(),
  points: z.array(z.object({
    en: z.string({ error: "Each point needs English text" }).trim().min(1, "Each point needs English text").max(150, "A point is too long (150 characters at most)"),
    bn: z.string().trim().max(150, "A Bangla point is too long (150 characters at most)").optional(),
    keywords: z.array(z.string().trim().toLowerCase().min(1).max(40, "A keyword is too long")).max(30, "Use 30 keywords at most per point").optional(),
    details: z.boolean().optional(),
  }).strict()).max(6, "Use 6 points at most"),
  hidden: z.boolean().optional(),
}).strict();

export const feedbackSchema = z.object({
  key: z.string({ error: "Choose a question" }).trim().min(1, "Choose a question").max(80),
  country: country.min(1, "Choose a country"),
  answer: z.string({ error: "Write your answer first" }).trim().min(1, "Write your answer first").max(MAX_ANSWER_CHARS, `The answer is too long (${MAX_ANSWER_CHARS} characters at most)`),
  language: z.enum(["en", "bn"]).optional(),
}).strict();

// The finished practice, sent back to be written into a Word report (nothing here is stored).
const reportText = (max) => z.string().trim().max(max);
export const reportSchema = z.object({
  country: country.min(1, "Choose a country"),
  language: z.enum(["en", "bn"]).optional(),
  results: z.array(z.object({
    question: reportText(400).min(1),
    answer: reportText(MAX_ANSWER_CHARS).optional(),
    score: z.number().min(0).max(5).nullable().optional(),
    good: z.array(reportText(400)).max(10).optional(),
    improve: z.array(reportText(400)).max(10).optional(),
    reply: reportText(4000).optional(),
  }).strict()).min(1, "Answer at least one question first").max(20),
}).strict();

export const practiceSchema = z.object({
  country: country.min(1, "Choose a country"),
  questions: z.number().int().min(1).max(20),
  answered: z.number().int().min(0).max(20),
  score: z.number().min(0).max(5),
}).strict();
