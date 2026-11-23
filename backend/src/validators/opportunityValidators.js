import { z } from "zod";
import { OPPORTUNITY_TYPES, DEGREE_LEVELS, FUNDING_TYPES } from "../models/opportunity.js";

// The deadline arrives as text like "2027-01-31", or empty if there is none.
// Empty -> null, valid text -> a real Date, anything else -> an error.
const optionalDate = z
  .string()
  .trim()
  .optional()
  .nullable()
  .refine((v) => !v || !Number.isNaN(new Date(v).getTime()), "Deadline must be a valid date")
  .transform((v) => (v ? new Date(v) : null));

// Links must start with http:// or https:// (this blocks things like "javascript:...")
const isWebLink = (v) => /^https?:\/\/\S+$/i.test(v);

export const opportunitySchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(150, "Title is too long"),
  type: z.enum(OPPORTUNITY_TYPES),
  organization: z.string().trim().max(150, "Organization name is too long").default(""),
  country: z.string().trim().min(2, "Country is required"),
  degreeLevels: z.array(z.enum(DEGREE_LEVELS)).default([]),
  fundingType: z.enum(FUNDING_TYPES).default("not-applicable"),
  description: z.string().trim().min(20, "Description must be at least 20 characters").max(2000, "Description is too long"),
  eligibility: z.string().trim().max(3000, "Eligibility text is too long").default(""),
  deadline: optionalDate,
  officialLink: z.string().trim().refine(isWebLink, "Official link must start with http:// or https://"),
  status: z.enum(["draft", "published"]).default("draft"),
});