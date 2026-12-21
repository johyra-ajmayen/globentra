import { z } from "zod";
import { CURRENCIES } from "../models/servicePrice.js";
import { SERVICE_TYPES } from "../models/documentRequest.js";
import { OFFER_MAX_PERCENT, OFFER_MIN_PERCENT } from "../models/offer.js";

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

// Admin: create or edit an offer (Admin -> Pricing -> Offers). Dates are ISO strings.
const offerDate = (label) => z.coerce.date({ error: label + " is not a valid date" });
export const offerSchema = z
  .object({
    title: z.string().trim().min(3, "Give the offer a title").max(80, "Title is too long"),
    description: z.string().trim().max(300, "Description is too long").optional().default(""),
    percentOff: z.number({ error: "Discount must be a number" }).int("Discount must be a whole number")
      .min(OFFER_MIN_PERCENT, `Discount must be at least ${OFFER_MIN_PERCENT}%`).max(OFFER_MAX_PERCENT, `Discount can be at most ${OFFER_MAX_PERCENT}%`),
    services: z.array(z.enum(SERVICE_TYPES, { error: "Unknown service" })).min(1, "Choose at least one service")
      .transform((list) => [...new Set(list)]),
    startsAt: offerDate("Start date"),
    endsAt: offerDate("End date"),
    isActive: z.boolean().optional().default(true),
  })
  .refine((o) => o.endsAt > o.startsAt, { message: "The end date must be after the start date", path: ["endsAt"] });

// User: the result chosen on the sandbox checkout page. Nothing else (no card data) is accepted.
export const sandboxPaySchema = z.object({
  outcome: z.enum(["success", "fail"], { error: "Choose a test outcome" }),
  method: z.enum(["mobile", "card", "bank"], { error: "Choose a way to pay" }).optional(),
  // Who pays: the wallet number for mobile banking, the name on the card or bank account
  // otherwise. Never a card number, PIN or code. The server keeps only a masked wallet number.
  account: z.string().trim().max(60, "That name is too long").optional(),
}).superRefine((v, ctx) => {
  if (v.method === "mobile" && v.account && !bdMobile(v.account)) {
    ctx.addIssue({ code: "custom", path: ["account"], message: "Enter a valid Bangladeshi mobile number, e.g. 01712345678" });
  }
});

// A Bangladeshi mobile number (01XXXXXXXXX, with or without +880) -> "01XXXXXXXXX", or "" if invalid.
export function bdMobile(value) {
  const digits = String(value || "").replace(/[\s-]/g, "").replace(/^\+?880/, "0");
  return /^01[3-9]\d{8}$/.test(digits) ? digits : "";
}

// "01712345678" -> "017•••••678": what the receipt shows.
export function maskMobile(value) {
  const d = bdMobile(value);
  return d ? `${d.slice(0, 3)}•••••${d.slice(-3)}` : "";
}

// User: ask for a refund of a paid order.
export const refundRequestSchema = z.object({
  reason: z.string().trim().min(5, "Please tell us briefly why (at least 5 characters)").max(500, "Reason is too long (max 500 characters)"),
});

// Admin: decline a refund request (the reason is shown to the customer).
export const refundDeclineSchema = z.object({
  reason: z.string().trim().min(5, "Please give the customer a reason (at least 5 characters)").max(500, "Reason is too long (max 500 characters)"),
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
