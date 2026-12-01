import { z } from "zod";
import { CURRENCIES } from "../models/servicePrice.js";

// Whole currency units only (e.g. 1500 taka), with a sensible ceiling to catch typos.
const money = (label) =>
  z.number({ error: `${label} must be a number` }).int(`${label} must be a whole number`).min(0, `${label} cannot be negative`).max(1_000_000, `${label} is too large`);

// Admin: save the price for one service (PUT /api/admin/pricing/:serviceType).
export const servicePriceSchema = z.object({
  title: z.string().trim().max(80, "Title is too long").optional(),
  description: z.string().trim().max(500, "Description is too long").optional(),
  amount: money("Price"),
  urgentSurcharge: money("Urgent surcharge").optional().default(0),
  currency: z.enum(CURRENCIES, { error: "Choose a valid currency" }).optional().default("BDT"),
  isActive: z.boolean().optional().default(true),
});

// User: the result chosen on the sandbox checkout page. Nothing else (no card data) is accepted.
export const sandboxPaySchema = z.object({
  outcome: z.enum(["success", "fail"], { error: "Choose a test outcome" }),
});

// Admin: refund an order.
export const refundSchema = z.object({
  reason: z.string().trim().max(300, "Reason is too long").optional().default(""),
});
