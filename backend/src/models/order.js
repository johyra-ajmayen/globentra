import mongoose from "mongoose";
import { SERVICE_TYPES, REQUEST_PRIORITIES } from "./documentRequest.js";
import { CURRENCIES } from "./servicePrice.js";

// pending   = created, waiting for payment
// paid      = payment confirmed
// failed    = the last payment attempt failed (the user can try again)
// cancelled = the request was cancelled before payment
// refunded  = money returned (by an admin, or automatically when a paid pending request is cancelled)
export const ORDER_STATUSES = ["pending", "paid", "failed", "cancelled", "refunded"];
export const PAYABLE_STATUSES = ["pending", "failed"];
// What an order pays for: a document service (check/correction/make), or the team's help on a
// service enquiry after the customer accepted its estimate ("enquiry").
export const ORDER_SERVICE_TYPES = [...SERVICE_TYPES, "enquiry"];

// "sslcommerz" = the SSLCommerz gateway (test or live store), used for every new order.
// "sandbox" = the built-in practice checkout used until December 2026; kept so older records still load.
export const PAYMENT_PROVIDERS = ["sandbox", "sslcommerz"];

// One payment for one document request. The amount is calculated by the SERVER from the admin's
// price list when the order is created, and never taken from the browser.
// Orders are financial records: they are kept even if the request is later deleted
// (title and amounts are copied, so the record still makes sense).
const orderSchema = new mongoose.Schema(
  {
    // Who paid. Set to null if the customer deletes their account: the order stays as a financial
    // record (amounts, dates, reference), but no longer points at a person.
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    customerDeleted: { type: Boolean, default: false },
    documentRequest: { type: mongoose.Schema.Types.ObjectId, ref: "DocumentRequest", default: null },
    // Or the service enquiry (MED-1001…) whose accepted estimate this order pays.
    enquiry: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceInterest", default: null },

    itemTitle: { type: String, required: true, trim: true }, // e.g. "Document Check: My Harvard SOP"
    serviceType: { type: String, enum: ORDER_SERVICE_TYPES, required: true },
    priority: { type: String, enum: REQUEST_PRIORITIES, default: "normal" },

    baseAmount: { type: Number, min: 0, required: true },
    surchargeAmount: { type: Number, min: 0, default: 0 },
    // A running offer at the time of ordering (Admin -> Pricing -> Offers): copied, so the record
    // still makes sense if the offer is later edited or deleted.
    discountAmount: { type: Number, min: 0, default: 0 },
    offer: { type: mongoose.Schema.Types.ObjectId, ref: "Offer", default: null },
    offerTitle: { type: String, trim: true, default: "" },
    offerPercent: { type: Number, min: 0, default: 0 },
    amount: { type: Number, min: 0, required: true }, // total = base + surcharge - discount
    currency: { type: String, enum: CURRENCIES, default: "BDT" },

    status: { type: String, enum: ORDER_STATUSES, default: "pending" },
    provider: { type: String, enum: PAYMENT_PROVIDERS, default: "sslcommerz" },
    paymentRef: { type: String, default: "" },      // the bank's transaction ID from SSLCommerz
    // SSLCommerz (Module 28): every payment attempt gets its own transaction ID (tran_id); the
    // gateway's confirmation must name one of them. Card/wallet used and SSLCommerz's risk flag
    // (1 = risky) are kept for the admin.
    tranIds: { type: [String], default: [] },
    gatewayValId: { type: String, default: "" },
    paymentMethod: { type: String, default: "" },
    // Only on orders paid through the old built-in checkout: the masked wallet number ("017•••••678") or the account holder's name.
    paymentAccount: { type: String, default: "" },
    riskLevel: { type: Number, default: null },
    failureReason: { type: String, default: "" },
    attempts: { type: Number, default: 0 },
    paidAt: { type: Date, default: null },
    refundedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    refundReason: { type: String, trim: true, default: "" },
    // The refund's reference from the SSLCommerz merchant panel (refund_ref_id), typed in by the
    // admin when the money is sent back. Shown to the customer and on the refund email.
    refundRef: { type: String, trim: true, default: "" },
    // When the customer ticked "I have read and agree to the Refund Policy" before paying.
    refundPolicyAcceptedAt: { type: Date, default: null },
    // The customer's refund request, in steps:
    //   "requested" -> an admin approves it ("approved": the money is being sent back, the order is
    //   still "paid") -> the admin records the refund (order "refunded").
    //   Or the admin declines it ("declined", with a reason the customer sees; they may ask again).
    // "" = never asked.
    refundRequest: {
      status: { type: String, enum: ["", "requested", "approved", "declined"], default: "" },
      reason: { type: String, trim: true, default: "" },
      requestedAt: { type: Date, default: null },
      decidedAt: { type: Date, default: null },
      approvalNote: { type: String, trim: true, default: "" },
      declineReason: { type: String, trim: true, default: "" },
    },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; return ret; } },
  }
);

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ documentRequest: 1 });
orderSchema.index({ enquiry: 1 }, { partialFilterExpression: { enquiry: { $type: "objectId" } } });
orderSchema.index({ tranIds: 1 });

const Order = mongoose.model("Order", orderSchema);
export default Order;
