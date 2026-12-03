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

// User: billing details SSLCommerz requires to open its payment page (Module 28). They are sent
// to SSLCommerz only and NOT stored by GLOBENTRA.
export const checkoutSchema = z.object({
  phone: z.string().trim().regex(/^\+?[0-9][0-9\s-]{5,18}$/, "Please enter a valid phone number"),
  address: z.string().trim().min(3, "Please enter your address").max(50, "Address is too long (max 50 characters)"),
  city: z.string().trim().min(2, "Please enter your city").max(50, "City is too long"),
  postcode: z.string().trim().min(2, "Please enter your postcode").max(10, "Postcode is too long"),
});

// Admin: refund an order.
export const refundSchema = z.object({
  reason: z.string().trim().max(300, "Reason is too long").optional().default(""),
});
