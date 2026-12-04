import { z } from "zod";

// Study profile (feature 1). Every part is optional; lists are cleaned (trimmed, no duplicates).
const cleanList = (label) =>
  z.array(z.string().trim().min(2, `Each ${label} needs at least 2 characters`).max(60, `A ${label} is too long`))
    .max(5, `Choose up to 5 ${label}s`)
    .transform((list) => list.filter((v, i) => list.findIndex((w) => w.toLowerCase() === v.toLowerCase()) === i)); // first spelling wins

export const studyProfileSchema = z.object({
  degree: z.enum(["", "bachelor", "master", "phd", "other"]).default(""),
  fields: cleanList("field").default([]),
  countries: cleanList("country").default([]),
  ieltsScore: z.number().min(0, "The score must be between 0 and 9").max(9, "The score must be between 0 and 9")
    .refine((n) => Number.isInteger(n * 2), "Use a whole or half score, e.g. 6.5").nullable().default(null),
  funding: z.enum(["", "fully-funded", "partially-funded"]).default(""),
}).strict();
