import { z } from "zod";
import { GUIDANCE_KINDS } from "../models/guidance.js";

// Every field, written once.
// IMPORTANT: no ".default()" anywhere. The database model supplies defaults when a record
// is CREATED. If defaults lived here, a partial update would overwrite saved data.
const shape = {
  title: z
    .string({ error: "Question or title is required" })
    .trim()
    .min(3, "Question or title must be at least 3 characters")
    .max(200, "Question or title is too long"),
  body: z
    .string({ error: "Answer or content is required" })
    .trim()
    .min(10, "Answer or content must be at least 10 characters")
    .max(10000, "Answer or content is too long"),
  kind: z.enum(GUIDANCE_KINDS, { error: "Choose FAQ or guide" }),
  category: z.string().trim().max(60, "Category is too long"),
  order: z.number().int().min(0, "Order cannot be negative").max(999, "Order is too large"),
  isPublished: z.boolean(),
  // Optional Bangla version: an empty string means "show the English text".
  bn: z.object({
    title: z.string().trim().max(200, "Bangla question or title is too long"),
    body: z.string().trim().max(10000, "Bangla answer or content is too long"),
    category: z.string().trim().max(60, "Bangla category is too long"),
  }).partial(),
};

// CREATE: a title and a body are required; the rest gets model defaults.
export const guidanceCreateSchema = z.object(shape).partial().extend({
  title: shape.title,
  body: shape.body,
});

// UPDATE: send only what changed.
export const guidanceUpdateSchema = z.object(shape).partial();
