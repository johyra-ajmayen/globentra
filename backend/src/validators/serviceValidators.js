import { z } from "zod";
import { INTEREST_STATUSES, SERVICE_KINDS } from "../models/serviceInterest.js";

// "Tell me when it opens" form on an upcoming service page.
export const serviceInterestSchema = z.object({
  service: z.enum(SERVICE_KINDS, { message: "Choose a service." }),
  name: z.string().trim().min(2, "Please enter your name").max(100, "Name is too long"),
  email: z.string().trim().toLowerCase().max(254, "Email is too long").email("Please enter a valid email"),
  phone: z.string().trim().max(30, "Phone number is too long").regex(/^[+\d\s()-]*$/, "Please enter a valid phone number").optional().default(""),
  country: z.string().trim().max(60, "Country name is too long").optional().default(""),
  message: z.string().trim().max(1000, "Message is too long (max 1,000 characters)").optional().default(""),
  website: z.string().max(200).optional(), // hidden trap field: people leave it empty, bots fill it in
});

export const interestStatusSchema = z.object({ status: z.enum(INTEREST_STATUSES) });
