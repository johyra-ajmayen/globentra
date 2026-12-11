import { z } from "zod";
import { LINK_KINDS, TICKET_CATEGORIES } from "../models/supportTicket.js";

// Support tickets (Phase 5). The forms are sent as multipart (they may carry a file), so every
// field arrives as text.

export const MAX_BODY = 4000;
const body = z.string({ error: "Write your message" }).trim().min(1, "Write your message").max(MAX_BODY, `The message is too long (${MAX_BODY} characters at most)`);
const objectId = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid link");

export const newTicketSchema = z.object({
  subject: z.string({ error: "Give your ticket a subject" }).trim().min(3, "Give your ticket a subject").max(120, "The subject is too long (120 characters at most)"),
  category: z.enum(TICKET_CATEGORIES, { error: "Choose what it is about" }),
  body,
  linkKind: z.enum([...LINK_KINDS, ""]).optional(),
  linkId: z.union([objectId, z.literal("")]).optional(),
});

export const replySchema = z.object({
  body,
  // Admins only: send the reply and close the ticket in one step.
  close: z.enum(["true", "false"]).optional(),
});

export const adminStatusSchema = z.object({
  status: z.enum(["open", "closed"], { error: "Choose open or closed" }),
}).strict();
