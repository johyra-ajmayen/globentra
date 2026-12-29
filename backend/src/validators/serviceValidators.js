import { z } from "zod";
import { CONTACT_WAYS, DETAIL_KEYS, ENQUIRY_STATUSES, SERVICE_KINDS } from "../models/serviceInterest.js";
import { OPTION_STATUSES } from "../models/serviceOption.js";
import { PACKAGE_STATUSES } from "../models/servicePackage.js";

const ALL_DETAIL_KEYS = [...new Set(Object.values(DETAIL_KEYS).flat())];

// "Ask for free help" form on a service page (/services/:kind).
export const serviceInterestSchema = z.object({
  // Short answers to the service's own questions (dates, travellers, who is moving...).
  // partialRecord: any of the keys, not all of them (zod 4's record with an enum wants every key).
  details: z.partialRecord(z.enum(ALL_DETAIL_KEYS), z.string().trim().max(100, "An answer is too long (max 100 characters)")).optional(),
  service: z.enum(SERVICE_KINDS, { message: "Choose a service." }),
  name: z.string().trim().min(2, "Please enter your name").max(100, "Name is too long"),
  email: z.string().trim().toLowerCase().max(254, "Email is too long").email("Please enter a valid email"),
  phone: z.string().trim().max(30, "Phone number is too long").regex(/^[+\d\s()-]*$/, "Please enter a valid phone number").optional().default(""),
  contactBy: z.enum(CONTACT_WAYS, { message: "Choose how we should contact you." }).optional().default("email"),
  country: z.string().trim().max(60, "Country name is too long").optional().default(""),
  option: z.string().trim().max(150, "Option name is too long").optional().default(""), // the option asked about, if any
  message: z.string().trim().min(10, "Please tell us in a few words what you need (at least 10 characters)").max(1000, "Message is too long (max 1,000 characters)"),
  website: z.string().max(200).optional(), // hidden trap field: people leave it empty, bots fill it in
  package: z.string().regex(/^[a-f\d]{24}$/i, "Choose a package from the list.").optional(), // a service package chosen on the page
}).refine((d) => d.contactBy === "email" || d.phone.replace(/\D/g, "").length >= 6, {
  message: "Please enter your phone number so we can call or WhatsApp you.",
  path: ["phone"],
});

// ---------- the enquiry case ----------
const messageBody = z.string().trim().min(2, "Please write a message").max(2000, "Message is too long (max 2,000 characters)");

// A customer's reply, or the team's message ("askCustomer": the team waits for an answer).
export const enquiryMessageSchema = z.object({ body: messageBody });
// askCustomer arrives as "true"/"false" when the message is sent as a form with a file.
export const teamMessageSchema = z.object({
  body: messageBody,
  askCustomer: z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v), z.boolean().optional().default(false)),
  // The file is the finished work: the customer finds it under "Your finished documents".
  deliverable: z.preprocess((v) => (v === "true" ? true : v === "false" ? false : v), z.boolean().optional().default(false)),
});

// "Apply and pay" (Pricing page): a fixed-price package with the person's details. Documents are
// uploaded one by one afterwards, onto the request it creates.
const shortText = (max, label) => z.string().trim().max(max, `${label} is too long (max ${max} characters)`).optional().default("");
export const applySchema = z.object({
  package: z.string().regex(/^[a-f\d]{24}$/i, "Choose a service package."),
  phone: z.string().trim().min(6, "Please enter your phone number").max(30, "Phone number is too long").regex(/^[+\d\s()-]*$/, "Please enter a valid phone number"),
  contactBy: z.enum(CONTACT_WAYS).optional().default("email"),
  country: shortText(60, "Country"),
  dateOfBirth: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Please enter a valid date of birth").optional().default(""),
  address: shortText(200, "Address"),
  passportStatus: shortText(100, "Passport"),
  education: shortText(150, "Highest qualification"),
  institution: shortText(150, "Institution"),
  result: shortText(60, "Result"),
  englishTest: shortText(60, "English test"),
  target: z.string().trim().min(3, "Tell us what you are applying for (a university, scholarship, visa or purpose)").max(300, "This is too long (max 300 characters)"),
  opportunity: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  deadline: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, "Please enter a valid deadline").optional().default(""),
  notes: shortText(2000, "Your notes"),
  acceptTerms: z.literal(true, { error: "Please read and accept the Terms of Service and the Refund Policy." }),
  language: z.enum(["en", "bn"]).optional().default("en"),
});
// Admin checking a staff member's message: approve (optionally with corrected text) or return it.
export const approveMessageSchema = z.object({ body: messageBody.optional() });
export const returnMessageSchema = z.object({ note: z.string().trim().min(2, "Tell the staff member what to change").max(1000, "Please keep the note under 1,000 characters") });
// Staff correcting a returned (or waiting) message: it goes back to the admin.
export const editMessageSchema = z.object({
  body: messageBody,
  askCustomer: z.boolean().optional(),
});
export const enquiryNoteSchema = z.object({ body: z.string().trim().min(2, "Please write a note").max(2000, "Note is too long (max 2,000 characters)") });

// Admin: change the status (with a reason for the record), the next step or who handles it.
// "contacted" is still accepted from older pages and means "acknowledged".
export const enquiryUpdateSchema = z.object({
  status: z.enum([...ENQUIRY_STATUSES, "contacted"]).optional(),
  reason: z.string().trim().max(300, "Reason is too long (max 300 characters)").optional().default(""),
  nextStep: z.string().trim().max(500, "Next step is too long (max 500 characters)").optional(),
  assignedTo: z.union([z.string().regex(/^[a-f\d]{24}$/i, "Choose an admin"), z.null()]).optional(),
}).refine((d) => d.status !== undefined || d.nextStep !== undefined || d.assignedTo !== undefined, { message: "Nothing to change" });
export const interestStatusSchema = enquiryUpdateSchema; // the older name

// Admin: an estimate or quote in taka.
const lineList = z.array(z.string().trim().min(1).max(160, "Each line can have up to 160 characters")).max(10, "Up to 10 lines").optional().default([]);
export const enquiryQuoteSchema = z.object({
  title: z.string().trim().min(3, "Please give the estimate a title").max(150, "Title is too long"),
  amount: z.number({ message: "Please enter the amount in taka" }).int("Use whole taka").min(0, "The amount can't be negative").max(100000000, "That amount is too high"),
  kind: z.enum(["estimate", "quote"]).optional().default("estimate"),
  includes: lineList,
  excludes: lineList,
  note: z.string().trim().max(500, "Note is too long").optional().default(""),
  validUntil: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2027-01-31"), z.null()]).optional().default(null),
});

// Customer: accept or decline the estimate.
export const quoteDecisionSchema = z.object({
  decision: z.enum(["accept", "decline"], { message: "Choose accept or decline" }),
  reason: z.string().trim().max(300, "Reason is too long (max 300 characters)").optional().default(""),
});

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

// Admin -> Pricing -> Service packages. An edit may send only some fields.
const taka = z.number().int("Use whole taka").min(0, "A price can't be negative").max(10000000, "That price is too high");
const packageFields = {
  service: z.enum(SERVICE_KINDS, { message: "Choose a service." }),
  title: z.string().trim().min(3, "Please enter a title").max(80, "Title is too long (max 80 characters)"),
  summary: z.string().trim().min(10, "Please write a short summary (at least 10 characters)").max(300, "Summary is too long (max 300 characters)"),
  parts: z.array(z.object({
    name: z.string().trim().min(1, "A part of the package is empty").max(140, "Each part can have up to 140 characters"),
    price: z.union([taka, z.null()]).optional().default(null),
  })).min(1, "List at least one thing the package includes").max(8, "Up to 8 parts"),
  excludes: z.array(z.string().trim().min(1, "A 'not included' item is empty").max(140, "Each 'not included' item can have up to 140 characters")).max(6, "Up to 6 'not included' items").optional().default([]),
  requirements: z.array(z.string().trim().min(1, "A required document is empty").max(140, "Each required document can have up to 140 characters")).max(8, "Up to 8 required documents").optional().default([]),
  price: taka,
  duration: z.string().trim().max(60, "Duration is too long").optional().default(""),
  tag: z.string().trim().max(30, "Label is too long (max 30 characters)").optional().default(""),
  status: z.enum(PACKAGE_STATUSES).optional().default("published"),
  sortOrder: z.number().int().min(0).max(9999).optional().default(0),
  bn: z.object({
    title: z.string().trim().max(100, "Bangla title is too long").optional().default(""),
    summary: z.string().trim().max(420, "Bangla summary is too long").optional().default(""),
    parts: z.array(z.string().trim().max(200, "Each Bangla part can have up to 200 characters")).max(8).optional().default([]),
    excludes: z.array(z.string().trim().max(200, "Each Bangla 'not included' item can have up to 200 characters")).max(6).optional().default([]),
    requirements: z.array(z.string().trim().max(200, "Each Bangla required document can have up to 200 characters")).max(8).optional().default([]),
    duration: z.string().trim().max(80, "Bangla duration is too long").optional().default(""),
    tag: z.string().trim().max(30, "Bangla label is too long").optional().default(""),
  }).optional().default({}),
};
export const servicePackageSchema = z.object(packageFields);
export const servicePackageUpdateSchema = z.object(Object.fromEntries(
  Object.entries(packageFields).map(([key, rule]) => [key, (rule instanceof z.ZodDefault ? rule.unwrap() : rule).optional()])
));
