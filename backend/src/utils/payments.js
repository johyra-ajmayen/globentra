import ServicePrice from "../models/servicePrice.js";
import Order from "../models/order.js";
import DocumentRequest from "../models/documentRequest.js";
import ServiceInterest from "../models/serviceInterest.js";
import { runningOffers } from "../models/offer.js";
import { isLiveStore } from "./sslcommerz.js";

// Payments go through the SSLCommerz gateway (Module 28): its free TEST store, or its LIVE
// store when SSLCOMMERZ_LIVE=true (real money). (Until December 2026 there was also a built-in
// practice checkout, PAYMENT_PROVIDER=sandbox; it was removed once SSLCommerz worked again.)
// Online payment is ready when the store id and password are set (always on the live server).
export const paymentsReady = () =>
  Boolean(String(process.env.SSLCOMMERZ_STORE_ID || "").trim() && String(process.env.SSLCOMMERZ_STORE_PASSWORD || "").trim());
// No real money moves with SSLCommerz's test store. Admin pages say so.
export const isTestMoney = () => !isLiveStore();

const SERVICE_TITLES = { check: "Document Check", correction: "Correction & Editing", make: "Make One (Drafting)" };

// The price for a service, calculated on the SERVER from the admin's price list.
// Returns null when the service is free (no active price, or a price of 0).
// A running offer (Admin -> Pricing -> Offers) takes its percentage off the total; when several
// cover the service, the biggest discount wins. Whole units: the discount is rounded up (in the customer's favour).
export async function priceFor(serviceType, priority = "normal", now = new Date()) {
  const price = await ServicePrice.findOne({ serviceType, isActive: true }).lean();
  if (!price) return null;
  const baseAmount = price.amount;
  const surchargeAmount = priority === "urgent" ? price.urgentSurcharge || 0 : 0;
  const fullAmount = baseAmount + surchargeAmount;
  if (fullAmount <= 0) return null;

  const offers = await runningOffers(now).where({ services: serviceType }).lean();
  const offer = offers.reduce((best, o) => (!best || o.percentOff > best.percentOff ? o : best), null);
  const discountAmount = offer ? Math.min(fullAmount - 1, Math.ceil((fullAmount * offer.percentOff) / 100)) : 0;
  return {
    baseAmount,
    surchargeAmount,
    discountAmount,
    offer: offer && discountAmount > 0 ? { id: offer._id, title: offer.title, percentOff: offer.percentOff } : null,
    amount: fullAmount - discountAmount,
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
    discountAmount: price.discountAmount,
    offer: price.offer?.id ?? null,
    offerTitle: price.offer?.title ?? "",
    offerPercent: price.offer?.percentOff ?? 0,
    amount: price.amount,
    currency: price.currency,
    provider: "sslcommerz",
  });
}

// Creates the order that pays an ACCEPTED enquiry estimate (the customer saw the price and
// confirmed it), or returns null when nothing is to be paid (0 taka, or a visitor without account).
export async function createOrderForEnquiry(entry) {
  const q = entry.quote;
  if (!q || !entry.user || !(q.amount > 0)) return null;
  return Order.create({
    user: entry.user,
    enquiry: entry._id,
    itemTitle: `${entry.reference}: ${q.title || "Service help"}`.slice(0, 250),
    serviceType: "enquiry",
    baseAmount: q.amount,
    amount: q.amount,
    currency: "BDT",
    provider: "sslcommerz",
  });
}

// Does the thing this order pays for still exist and belong to this person?
export async function orderTargetExists(order, userId) {
  if (order.documentRequest) {
    return Boolean(await DocumentRequest.exists({ _id: order.documentRequest, user: userId }));
  }
  if (order.enquiry) {
    return Boolean(await ServiceInterest.exists({ _id: order.enquiry, user: userId, status: { $ne: "cancelled" } }));
  }
  return false;
}

// Records the payment state ("paid" | "refunded") on what the order pays for.
export async function markOrderTarget(order, paymentStatus) {
  if (order.documentRequest) {
    await DocumentRequest.updateOne({ _id: order.documentRequest }, { $set: { paymentStatus } });
  }
  if (order.enquiry) {
    await ServiceInterest.updateOne(
      { _id: order.enquiry, "quote.order": order._id },
      { $set: { "quote.paymentStatus": paymentStatus, lastActivityAt: new Date() } }
    );
  }
}

// Refund Policy check for a PAID order: has the team started the work it paid for?
//   "full"    = not started yet, so the policy promises a full refund;
//   "review"  = work has started or was delivered, so the admin decides case by case
//               (the policy says such payments are normally not refunded).
// Document request: started once it leaves "pending". Enquiry: started once the team (a person,
// not the automatic acknowledgement) sent a message after the payment, or the case was finished.
export async function refundEligibility(order) {
  const id = (ref) => ref?._id ?? ref;
  if (order.documentRequest) {
    const request = await DocumentRequest.findById(id(order.documentRequest)).select("status").lean();
    return !request || request.status === "pending" ? "full" : "review";
  }
  if (order.enquiry) {
    const started = await ServiceInterest.exists({
      _id: id(order.enquiry),
      $or: [
        { status: { $in: ["completed", "closed"] } },
        { messages: { $elemMatch: { from: "team", auto: { $ne: true }, createdAt: { $gt: order.paidAt || new Date(0) } } } },
      ],
    });
    return started ? "review" : "full";
  }
  return "review";
}
