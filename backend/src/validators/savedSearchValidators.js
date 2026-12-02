import { z } from "zod";
import { OPPORTUNITY_TYPES, DEGREE_LEVELS, FUNDING_TYPES } from "../models/opportunity.js";

const shortText = (max) => z.string().trim().max(max, "That filter is too long");

// The Explorer filters a saved search may contain. Unknown keys are dropped by zod.
export const savedSearchFilters = z
  .object({
    search: shortText(100),
    type: z.enum(OPPORTUNITY_TYPES, { error: "Invalid opportunity type" }),
    country: shortText(80),
    degree: z.enum(DEGREE_LEVELS, { error: "Invalid degree level" }),
    funding: z.enum(FUNDING_TYPES, { error: "Invalid funding type" }),
    category: shortText(60),
    subject: shortText(60),
    // IELTS in half-band steps, like the Explorer's dropdown.
    // An empty value means "no IELTS filter" (not 0).
    ielts: z.preprocess(
      (v) => (v === "" || v === null ? undefined : v),
      z.coerce.number().min(0, "Invalid IELTS score").max(9, "Invalid IELTS score").multipleOf(0.5, "IELTS must be in steps of 0.5").optional()
    ),
  })
  .partial();

export const createSavedSearchSchema = z.object({
  name: shortText(80).optional(),
  filters: savedSearchFilters,
  alertsEnabled: z.boolean().optional().default(true),
});

export const updateSavedSearchSchema = z
  .object({
    name: z.string().trim().min(1, "Please give the search a name").max(80, "Name is too long"),
    alertsEnabled: z.boolean(),
  })
  .partial();
