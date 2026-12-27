import { z } from "zod";
import { CONSULTATION_SERVICES, CONSULTATION_TOPICS, TOPICS_BY_SERVICE } from "../models/consultation.js";
import { isCalendarDate, isTime } from "../utils/timeZones.js";

// Consultations (Phase 5). Times are typed in Bangladesh time by the admin.
export const MAX_SLOTS_PER_REQUEST = 20;

const time = z.string({ error: "Enter a time" }).trim().refine(isTime, "The time must look like 16:30");

// Admin: "Sat 13 Dec, 16:00 to 18:00, 30-minute slots" -> 4 slots.
export const createSlotsSchema = z
  .object({
    date: z.string({ error: "Choose a date" }).trim().refine(isCalendarDate, "Choose a valid date"),
    from: time,
    to: time,
    minutes: z.coerce.number({ error: "Choose a slot length" }).int().min(15, "Slots are at least 15 minutes").max(120, "Slots are at most 2 hours"),
    // "" = these times are for any service.
    service: z.enum([...CONSULTATION_SERVICES, ""], { error: "Choose a valid service" }).optional().default(""),
  })
  .refine((d) => d.from < d.to, { message: "The end time must be after the start time", path: ["to"] });

// Student: what the consultation is about.
// The service defaults to study, which is what every booking was before services were added.
export const bookSchema = z
  .object({
    service: z.enum(CONSULTATION_SERVICES, { error: "Choose what the consultation is for" }).optional().default("study"),
    topic: z.enum(CONSULTATION_TOPICS, { error: "Choose a topic" }),
    question: z.string().trim().max(1000, "Please keep your question under 1 000 characters").optional().default(""),
  })
  .refine((d) => TOPICS_BY_SERVICE[d.service].includes(d.topic), { message: "Choose a topic for this service", path: ["topic"] });

// Admin: add/change the video link, mark done or missed, or cancel with a reason.
export const adminUpdateSchema = z
  .object({
    meetingLink: z
      .string()
      .trim()
      .max(500, "Link is too long")
      .refine((v) => v === "" || /^https:\/\/\S+$/i.test(v), "The video link must start with https://")
      .optional(),
    status: z.enum(["done", "missed", "cancelled"], { error: "Choose a valid status" }).optional(),
    cancelReason: z.string().trim().max(300, "Please keep the reason under 300 characters").optional(),
  })
  .refine((d) => d.meetingLink !== undefined || d.status !== undefined, { message: "Nothing to update" });
