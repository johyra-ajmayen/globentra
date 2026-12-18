import { z } from "zod";

// Admin -> Site & contact info. Every field may be left empty ("") until it is known.
const text = (max, label) => z.string().trim().max(max, `${label} is too long`).default("");
const webLink = (label) => z.string().trim().max(300, `${label} is too long`)
  .refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), `${label} must start with https://`).default("");

export const siteInfoSchema = z.object({
  operatorName: text(150, "The name"),
  email: z.string().trim().toLowerCase().max(254, "Email is too long")
    .refine((v) => v === "" || z.email().safeParse(v).success, "Please enter a valid email").default(""),
  phone: z.string().trim().max(30, "Phone number is too long")
    .refine((v) => v === "" || /^\+?[0-9][0-9\s()-]{5,25}$/.test(v), "Please enter a valid phone number").default(""),
  address: text(300, "Address"),
  officeHours: text(120, "Office hours"),
  tradeLicense: text(80, "Licence number"),
  facebookUrl: webLink("Facebook link"),
  linkedinUrl: webLink("LinkedIn link"),
  // Left out = keep the saved list (older admin pages do not send it).
  holidays: z.array(z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Please give each holiday a date")
      .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), "Please give each holiday a real date"),
    name: z.string().trim().max(80, "A holiday name is too long").default(""),
  }).strict()).max(60, "At most 60 holidays").optional(),
}).strict();

// The Contact page form. "website" is a hidden trap field: people never see it, bots fill it in.
export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(100, "Name is too long"),
  email: z.string().trim().toLowerCase().max(254, "Email is too long").email("Please enter a valid email"),
  subject: z.string().trim().min(3, "Please enter a subject").max(150, "Subject is too long"),
  message: z.string().trim().min(10, "Please write a little more (at least 10 characters)").max(5000, "Message is too long (max 5,000 characters)"),
  website: z.string().max(200).optional(),
});

export const contactStatusSchema = z.object({ status: z.enum(["new", "handled"]) });
