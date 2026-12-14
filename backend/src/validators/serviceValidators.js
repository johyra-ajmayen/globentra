import { z } from "zod";
import { CONTACT_WAYS, INTEREST_STATUSES, SERVICE_KINDS } from "../models/serviceInterest.js";

// "Ask for free help" form on a service page (/services/:kind).
export const serviceInterestSchema = z.object({
  service: z.enum(SERVICE_KINDS, { message: "Choose a service." }),
  name: z.string().trim().min(2, "Please enter your name").max(100, "Name is too long"),
  email: z.string().trim().toLowerCase().max(254, "Email is too long").email("Please enter a valid email"),
  phone: z.string().trim().max(30, "Phone number is too long").regex(/^[+\d\s()-]*$/, "Please enter a valid phone number").optional().default(""),
  contactBy: z.enum(CONTACT_WAYS, { message: "Choose how we should contact you." }).optional().default("email"),
  country: z.string().trim().max(60, "Country name is too long").optional().default(""),
  message: z.string().trim().min(10, "Please tell us in a few words what you need (at least 10 characters)").max(1000, "Message is too long (max 1,000 characters)"),
  website: z.string().max(200).optional(), // hidden trap field: people leave it empty, bots fill it in
}).refine((d) => d.contactBy === "email" || d.phone.replace(/\D/g, "").length >= 6, {
  message: "Please enter your phone number so we can call or WhatsApp you.",
  path: ["phone"],
});

export const interestStatusSchema = z.object({ status: z.enum(INTEREST_STATUSES) });
