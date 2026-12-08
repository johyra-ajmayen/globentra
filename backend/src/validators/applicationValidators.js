import { z } from "zod";
import { APPLICATION_STATUSES, MAX_CHECKLIST_ITEMS } from "../models/application.js";
import { isCalendarDate, isDateOnly, isTime, isValidTimeZone } from "../utils/timeZones.js";

const objectId = z.string().trim().regex(/^[a-f\d]{24}$/i, "Invalid opportunity id");

// Empty text or null clears the date; anything else must be a real date.
const optionalDate = z
  .string()
  .trim()
  .nullable()
  .refine((v) => !v || !Number.isNaN(new Date(v).getTime()), "Please enter a valid date")
  .transform((v) => (v ? new Date(v) : null));

// http(s) links only, so a "javascript:" link can never be stored and clicked.
const link = z
  .string()
  .trim()
  .max(500, "Link is too long")
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Link must start with http:// or https://");

const checklist = z
  .array(
    z.object({
      label: z.string().trim().min(1, "A checklist item cannot be empty").max(150, "Checklist item is too long"),
      done: z.boolean().optional().default(false),
    })
  )
  .max(MAX_CHECKLIST_ITEMS, `At most ${MAX_CHECKLIST_ITEMS} checklist items`);

// Fields the student can edit. No ".default()" on the shared shape: a partial update must never
// overwrite saved values with defaults.
const shape = {
  title: z.string({ error: "Title is required" }).trim().min(2, "Title must be at least 2 characters").max(150, "Title is too long"),
  organization: z.string().trim().max(150, "Organization is too long"),
  country: z.string().trim().max(80, "Country is too long"),
  link,
  status: z.enum(APPLICATION_STATUSES, { error: "Choose a valid status" }),
  // Deadline (task 11): a date with an optional time and time zone, or an exact date-time.
  deadline: z.string().trim().nullable()
    .refine((v) => !v || (isDateOnly(v) ? isCalendarDate(v) : !Number.isNaN(new Date(v).getTime())), "Please enter a valid date"),
  deadlineTime: z.string().trim().refine((v) => v === "" || isTime(v), "The time must look like 23:59"),
  deadlineTimeZone: z.string().trim().refine((v) => v === "" || isValidTimeZone(v), "Choose a valid time zone"),
  submittedAt: optionalDate,
  notes: z.string().trim().max(3000, "Notes are too long (max 3 000 characters)"),
  checklist,
};

// CREATE: either from a GLOBENTRA opportunity (opportunityId) or a custom entry (title required).
export const applicationCreateSchema = z
  .object(shape)
  .partial()
  .extend({ opportunityId: objectId.optional() })
  .refine((data) => data.opportunityId || data.title, {
    message: "Choose an opportunity or enter a title",
    path: ["title"],
  });

// UPDATE: send only what changed. The linked opportunity cannot be changed.
// Ticking an item of the after-offer checklists (task 14).
export const afterOfferTickSchema = z.object({
  item: z.string({ error: "Choose a checklist item" }).regex(/^(visa|departure)-[0-9a-f]{10}$/, "Unknown checklist item"),
  done: z.boolean({ error: "done must be true or false" }),
}).strict();

export const applicationUpdateSchema = z.object(shape).partial();
