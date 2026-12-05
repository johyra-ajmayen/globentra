import crypto from "crypto";
import ServicePrice from "../models/servicePrice.js";
import Order from "../models/order.js";
import { isLiveStore } from "./sslcommerz.js";

// Which payment provider the server uses (PAYMENT_PROVIDER):
//   "sandbox"    = simulated on our own test page: no gateway, no money (the default)
//   "sslcommerz" = the real SSLCommerz gateway (Module 28): its free TEST store, or its LIVE
//                  store when SSLCOMMERZ_LIVE=true (real money)
export const PAYMENT_PROVIDER_NAMES = ["sandbox", "sslcommerz"];
export const paymentProvider = () => process.env.PAYMENT_PROVIDER || "sandbox";
export const isSandbox = () => paymentProvider() === "sandbox";
export const usesSslcommerz = () => paymentProvider() === "sslcommerz";
// No real money moves: the simulated checkout, or SSLCommerz's test store. The site says so.
export const isTestMoney = () => isSandbox() || !isLiveStore();
// Told to the website, so it shows the right checkout: "simulated" | "sslcommerz"
export const checkoutKind = () => (usesSslcommerz() ? "sslcommerz" : "simulated");

const SERVICE_TITLES = { check: "Document Check", correction: "Correction & Editing", make: "Make One (Drafting)" };

// The price for a service, calculated on the SERVER from the admin's price list.
// Returns null when the service is free (no active price, or a price of 0).
export async function priceFor(serviceType, priority = "normal") {
  const price = await ServicePrice.findOne({ serviceType, isActive: true }).lean();
  if (!price) return null;
  const baseAmount = price.amount;
  const surchargeAmount = priority === "urgent" ? price.urgentSurcharge || 0 : 0;
  const amount = baseAmount + surchargeAmount;
  if (amount <= 0) return null;
  return {
    baseAmount,
    surchargeAmount,
    amount,
    currency: price.currency,
    title: price.title || SERVICE_TITLES[serviceType] || serviceType,
  };
}

// Creates the order for a newly submitted request, or returns null for a free service.
export async function createOrderForRequest(request) {
  const price = await priceFor(request.serviceType, request.priority);
  if (!price) return null;
  return Order.create({
    user: request.user,
    documentRequest: request._id,
    itemTitle: `${price.title}: ${request.title}`.slice(0, 250),
    serviceType: request.serviceType,
    priority: request.priority,
    baseAmount: price.baseAmount,
    surchargeAmount: price.surchargeAmount,
    amount: price.amount,
    currency: price.currency,
    provider: paymentProvider(),
  });
}

// SANDBOX ONLY: pretends to charge the customer. No card details are ever collected or sent.
// The person chooses the outcome on the test checkout page, so both paths can be demonstrated.
export function sandboxCharge(outcome) {
  if (outcome === "success") {
    return { ok: true, paymentRef: `SBX-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}` };
  }
  return { ok: false, failureReason: "The payment was declined. No money was taken." };
}
