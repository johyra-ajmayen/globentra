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
  // The customer must tick "I have read and agree to the Refund Policy" before paying.
  acceptRefundPolicy: z.literal(true, { error: "Please read and accept the Refund Policy before paying" }),
});

// Admin: approve a customer's refund request (the money is then sent back in SSLCommerz).
export const refundApproveSchema = z.object({
  note: z.string().trim().max(300, "Note is too long (max 300 characters)").optional().default(""),
});

// Admin: refund an order.
export const refundSchema = z.object({
  reason: z.string().trim().max(300, "Reason is too long").optional().default(""),
  // The refund reference SSLCommerz shows after the refund (optional, letters/digits/-/_ only).
  refundRef: z.string().trim().max(60, "Refund reference is too long")
    .regex(/^[A-Za-z0-9_\-]*$/, "The refund reference can only have letters, numbers, - and _").optional().default(""),
});
