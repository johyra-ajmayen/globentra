import { z } from "zod";
import { SCHOLARSHIP_TYPES } from "../models/costPlan.js";

// Saved cost plans (Phase 5). The same shape for saving a new plan and replacing one.

const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Choose a currency, e.g. EUR or BDT");
const money = (label) => z.number({ error: `${label} must be a number` }).min(0, `${label} cannot be negative`).max(100000000, `${label} is too large`);

export const costPlanSchema = z.object({
  name: z.string({ error: "Give the plan a name" }).trim().min(1, "Give the plan a name").max(60, "The plan name is too long (60 characters at most)"),
  country: z.string().trim().max(60, "The country name is too long").optional(),
  opportunity: z.string().regex(/^[a-f0-9]{24}$/i, "Invalid listing").nullable().optional(),
  opportunityTitle: z.string().trim().max(200, "The listing title is too long").optional(),
  currency,
  tuitionPerYear: money("Tuition"),
  livingPerYear: money("Living costs"),
  years: z.number({ error: "Years must be a number" }).min(0.5, "The course must last at least half a year").max(8, "Use 8 years at most"),
  scholarship: z.object({
    type: z.enum(SCHOLARSHIP_TYPES, { error: "Choose a scholarship type" }),
    coversPerYear: money("The scholarship amount").optional(),
  }).strict(),
  oneTimeCosts: z.array(z.object({
    label: z.string({ error: "Each one-time cost needs a name" }).trim().min(1, "Each one-time cost needs a name").max(80, "A one-time cost name is too long"),
    amount: money("A one-time cost"),
    currency,
    proofOfFunds: z.boolean().optional(),
  }).strict()).max(15, "Use up to 15 one-time costs"),
}).strict();
