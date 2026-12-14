import { z } from "zod";
import { CONTACT_WAYS, INTEREST_STATUSES, SERVICE_KINDS } from "../models/serviceInterest.js";
import { OPTION_STATUSES } from "../models/serviceOption.js";

// "Ask for free help" form on a service page (/services/:kind).
export const serviceInterestSchema = z.object({
  service: z.enum(SERVICE_KINDS, { message: "Choose a service." }),
  name: z.string().trim().min(2, "Please enter your name").max(100, "Name is too long"),
  email: z.string().trim().toLowerCase().max(254, "Email is too long").email("Please enter a valid email"),
  phone: z.string().trim().max(30, "Phone number is too long").regex(/^[+\d\s()-]*$/, "Please enter a valid phone number").optional().default(""),
  contactBy: z.enum(CONTACT_WAYS, { message: "Choose how we should contact you." }).optional().default("email"),
  country: z.string().trim().max(60, "Country name is too long").optional().default(""),
  option: z.string().trim().max(150, "Option name is too long").optional().default(""), // the option asked about, if any
  message: z.string().trim().min(10, "Please tell us in a few words what you need (at least 10 characters)").max(1000, "Message is too long (max 1,000 characters)"),
  website: z.string().max(200).optional(), // hidden trap field: people leave it empty, bots fill it in
}).refine((d) => d.contactBy === "email" || d.phone.replace(/\D/g, "").length >= 6, {
  message: "Please enter your phone number so we can call or WhatsApp you.",
  path: ["phone"],
});

export const interestStatusSchema = z.object({ status: z.enum(INTEREST_STATUSES) });

// Admin -> Service options: one option of a service. An edit may send only some fields.
const money = z.union([z.number().int("Use whole taka").min(0, "A cost can't be negative").max(100000000, "That cost is too high"), z.null()]).optional();
const optionFields = {
  service: z.enum(SERVICE_KINDS, { message: "Choose a service." }),
  title: z.string().trim().min(3, "Please enter a title").max(120, "Title is too long (max 120 characters)"),
  country: z.string().trim().max(60, "Country name is too long").optional().default(""),
  city: z.string().trim().max(60, "City name is too long").optional().default(""),
  summary: z.string().trim().min(10, "Please write a short summary (at least 10 characters)").max(500, "Summary is too long (max 500 characters)"),
  includes: z.array(z.string().trim().min(1, "An included item is empty").max(160, "Each included item can have up to 160 characters")).max(8, "Up to 8 included items").optional().default([]),
  costFrom: money,
  costTo: money,
  costNote: z.string().trim().max(160, "Cost note is too long").optional().default(""),
  duration: z.string().trim().max(60, "Duration is too long").optional().default(""),
  tag: z.string().trim().max(30, "Label is too long (max 30 characters)").optional().default(""),
  status: z.enum(OPTION_STATUSES).optional().default("published"),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  // The Bangla version: every field optional ("" = show the English one). Bangla needs a little
  // more room than English for the same text.
  bn: z.object({
    title: z.string().trim().max(150, "Bangla title is too long (max 150 characters)").optional().default(""),
    city: z.string().trim().max(60, "Bangla city name is too long").optional().default(""),
    summary: z.string().trim().max(700, "Bangla summary is too long (max 700 characters)").optional().default(""),
    includes: z.array(z.string().trim().min(1, "A Bangla included item is empty").max(200, "Each Bangla included item can have up to 200 characters")).max(8, "Up to 8 Bangla included items").optional().default([]),
    costNote: z.string().trim().max(200, "Bangla cost note is too long").optional().default(""),
    duration: z.string().trim().max(80, "Bangla duration is too long").optional().default(""),
    tag: z.string().trim().max(30, "Bangla label is too long (max 30 characters)").optional().default(""),
  }).optional().default({}),
};
const costsInOrder = (d) => d.costFrom == null || d.costTo == null || d.costTo >= d.costFrom;
const costsIssue = { message: "The highest cost can't be lower than the lowest", path: ["costTo"] };
export const serviceOptionSchema = z.object(optionFields).refine(costsInOrder, costsIssue);
// An edit: every field optional, and no defaults (a missing field stays as it is).
export const serviceOptionUpdateSchema = z.object(Object.fromEntries(
  Object.entries(optionFields).map(([key, rule]) => [key, (rule instanceof z.ZodDefault ? rule.unwrap() : rule).optional()])
)).refine(costsInOrder, costsIssue);
