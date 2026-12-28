import { z } from "zod";
import mongoose from "mongoose";
import { REPORT_REASONS } from "../models/communityPost.js";

// Community (Phase 3, task 15). Students write questions, answers and success stories; admins
// approve or reject them, and mark members as alumni.

const country = z.string().trim().max(60, "Country name is too long");

export const postCreateSchema = z.object({
  kind: z.enum(["question", "story"], { error: "Choose a question or a success story" }),
  title: z.string({ error: "Add a title" }).trim().min(10, "The title needs at least 10 characters").max(150, "The title is too long (150 characters at most)"),
  body: z.string({ error: "Write your post" }).trim().min(30, "Please write at least 30 characters").max(8000, "The post is too long (8,000 characters at most)"),
  country: country.optional(),
  programme: z.string().trim().max(150, "The programme name is too long").optional(),
  anonymous: z.boolean().optional(),
}).strict();

// An answer, a comment on a story, or (with parent) a reply to one of them. Replies may be short.
export const answerCreateSchema = z.object({
  body: z.string({ error: "Write your answer" }).trim().min(2, "Please write a little more").max(4000, "The answer is too long (4,000 characters at most)"),
  anonymous: z.boolean().optional(),
  parent: z.string().refine((v) => mongoose.isValidObjectId(v), "Invalid answer to reply to").optional(),
}).strict().refine((d) => d.parent || d.body.length >= 10, { message: "Please write at least 10 characters", path: ["body"] });

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS, { error: "Choose why you are reporting this" }),
  note: z.string().trim().max(300, "Please keep the note under 300 characters").optional(),
}).strict();

export const moderateSchema = z.object({
  status: z.enum(["published", "rejected"], { error: "Choose publish or reject" }),
  reason: z.string().trim().max(300, "The reason is too long (300 characters at most)").optional(),
}).strict();

export const alumniSchema = z.object({
  alumniOf: country, // "" = not alumni
}).strict();

export const listQuerySchema = z.object({
  kind: z.enum(["question", "story"]).optional(),
  country: country.optional(),
  q: z.string().trim().max(100, "The search is too long").optional(),
  page: z.coerce.number().int().min(1).max(500).optional(),
  // "unanswered" = questions (or stories) that nobody has answered yet.
  show: z.enum(["unanswered"]).optional(),
});
