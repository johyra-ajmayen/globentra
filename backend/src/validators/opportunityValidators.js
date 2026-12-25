import { z } from "zod";
import {
  OPPORTUNITY_TYPES, DEGREE_LEVELS, FUNDING_TYPES, STATUSES, BD_ELIGIBILITY,
} from "../models/opportunity.js";
import { isCalendarDate, isDateOnly, isTime, isValidTimeZone } from "../utils/timeZones.js";

// Links must start with http:// or https:// (this blocks things like "javascript:...")
const webLink = (message) => z.string().trim().refine((v) => /^https?:\/\/\S+$/i.test(v), message);

// A date typed as text, like "2027-03-31".  Empty text or null -> null.  Anything else must be a real date.
const optionalDate = z
  .string()
  .trim()
  .nullable()
  .refine((v) => !v || !Number.isNaN(new Date(v).getTime()), "Date must be a valid date")
  .transform((v) => (v ? new Date(v) : null));

// A deadline as sent by the form: a calendar date, an exact date-time, or empty/null (no deadline).
export const deadlineInput = z
  .string()
  .trim()
  .nullable()
  .refine((v) => !v || (isDateOnly(v) ? isCalendarDate(v) : !Number.isNaN(new Date(v).getTime())), "Deadline must be a valid date");

// A list of short texts, like subjects or required documents
const textList = (maxItems, maxLength) => z.array(z.string().trim().min(1).max(maxLength)).max(maxItems);

// Every field, written once.
// IMPORTANT: no ".default()" anywhere. The database model supplies defaults when a record is CREATED.
// If defaults lived here, a partial update would overwrite saved data with empty values.
const shape = {
  title: z.string({ error: "Title is required" }).trim().min(3, "Title must be at least 3 characters").max(150, "Title is too long"),
  type: z.enum(OPPORTUNITY_TYPES, { error: "Choose a valid type" }),
  categories: z.array(z.string().trim().toLowerCase().min(1)).max(10, "Choose at most 10 categories"),

  organization: z.string().trim().max(150, "Organization name is too long"),
  aboutOrganization: z.string().trim().max(2000, "About text is too long"),
  country: z.string({ error: "Country is required" }).trim().min(2, "Country is required"),
  location: z.string().trim().max(150, "Location is too long"),

  degreeLevels: z.array(z.enum(DEGREE_LEVELS)),
  subjects: textList(30, 80),

  fundingType: z.enum(FUNDING_TYPES),
  fundingDetails: z.string().trim().max(2000, "Funding details are too long"),
  tuitionInfo: z.string().trim().max(1000, "Tuition text is too long"),

  description: z.string({ error: "Description is required" }).trim().min(20, "Description must be at least 20 characters").max(3000, "Description is too long"),
  eligibility: z.string().trim().max(3000, "Eligibility text is too long"),
  academicRequirements: z.string().trim().max(2000, "Academic requirements are too long"),
  englishRequirements: z.string().trim().max(1000, "English requirements are too long"),
  ieltsMin: z.number({ error: "IELTS score must be a number" }).min(0, "IELTS score must be between 0 and 9").max(9, "IELTS score must be between 0 and 9").multipleOf(0.5, "IELTS score must be in steps of 0.5").nullable(),

  toeflMin: z.number({ error: "TOEFL score must be a number" }).int("TOEFL score must be a whole number").min(0, "TOEFL score must be between 0 and 120").max(120, "TOEFL score must be between 0 and 120").nullable(),
  duolingoMin: z.number({ error: "Duolingo score must be a number" }).int("Duolingo score must be a whole number").min(10, "Duolingo score must be between 10 and 160").max(160, "Duolingo score must be between 10 and 160").nullable(),
  cgpaMin: z.number({ error: "Minimum CGPA must be a number" }).min(0, "Minimum CGPA cannot be negative").max(100, "Minimum CGPA is too high").nullable(),
  cgpaScale: z.union([z.literal(4), z.literal(5), z.literal(10), z.literal(100)], { error: "CGPA scale must be 4, 5, 10 or 100" }),
  costCurrency: z.string().trim().toUpperCase().refine((v) => v === "" || /^[A-Z]{3}$/.test(v), "Currency must be a 3-letter code, e.g. EUR"),
  tuitionPerYear: z.number({ error: "Tuition must be a number" }).min(0, "Tuition cannot be negative").max(10000000, "Tuition is too high").nullable(),
  livingCostPerYear: z.number({ error: "Living cost must be a number" }).min(0, "Living cost cannot be negative").max(10000000, "Living cost is too high").nullable(),
  rollingDeadline: z.boolean(),

  requiredDocuments: textList(30, 150),
  applicationProcess: z.string().trim().max(3000, "Application process is too long"),

  // Deadline (task 11): a date "2027-03-31" with an optional time ("23:59" if left out) and time
  // zone (the country's if left out), or an exact date-time. The controller turns it into a moment.
  deadline: deadlineInput,
  deadlineTime: z.string().trim().refine((v) => v === "" || isTime(v), "Deadline time must look like 23:59"),
  deadlineTimeZone: z.string().trim().refine((v) => v === "" || isValidTimeZone(v), "Choose a valid time zone"),
  importantDates: z.array(z.object({
    label: z.string().trim().min(1, "Each date needs a label").max(100),
    date: z.string().trim().refine((v) => !Number.isNaN(new Date(v).getTime()), "Important date must be a valid date").transform((v) => new Date(v)),
  })).max(10),

  officialLink: webLink("Official link must start with http:// or https://"),
  sourceLinks: z.array(z.object({
    label: z.string().trim().max(100),
    url: webLink("Source links must start with http:// or https://"),
  })).max(10),

  bangladeshEligibility: z.object({
    status: z.enum(BD_ELIGIBILITY),
    note: z.string().trim().max(500, "Note is too long").optional(),
  }),

  verified: z.boolean(),
  lastVerifiedAt: optionalDate,

  pinned: z.boolean(),

  // Local image files only: a path starting with /images/ (static) or /uploads/ (admin uploads).
  // This blocks hotlinking other sites.
  image: z.string().trim().max(300).refine((v) => !v || v.startsWith("/images/") || v.startsWith("/uploads/"), "Image must be a local path (/images/ or /uploads/)"),

  status: z.enum(STATUSES),
};

// CREATE: these five are required, everything else is optional (the model fills in defaults).
// ".partial()" makes every field optional, ".extend()" then makes the five required again.
// Fields we do not list (like createdBy or _id) are removed automatically, so nobody can sneak them in.
export const opportunityCreateSchema = z.object(shape).partial().extend({
  title: shape.title,
  type: shape.type,
  country: shape.country,
  description: shape.description,
  officialLink: shape.officialLink,
});

// UPDATE: send only what changed. Everything is optional.
export const opportunityUpdateSchema = z.object(shape).partial();

// Old name, kept so nothing else breaks
export const opportunitySchema = opportunityCreateSchema;