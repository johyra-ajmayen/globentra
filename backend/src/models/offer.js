import mongoose from "mongoose";
import { SERVICE_TYPES } from "./documentRequest.js";

// A time-limited discount on Document Studio services, created by admins (Admin -> Pricing).
// While an offer is running (isActive, startsAt <= now < endsAt), new orders for its services get
// percentOff taken off the total. The SERVER applies it when the order is created; when several
// offers cover the same service, the biggest discount wins. Existing orders keep their amount.
export const OFFER_MIN_PERCENT = 5;
export const OFFER_MAX_PERCENT = 70;

const offerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },      // e.g. "Winter intake offer"
    description: { type: String, trim: true, default: "", maxlength: 300 },  // shown on the Pricing page
    percentOff: { type: Number, required: true, min: OFFER_MIN_PERCENT, max: OFFER_MAX_PERCENT },
    services: { type: [{ type: String, enum: SERVICE_TYPES }], required: true },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    isActive: { type: Boolean, default: true }, // admins can pause an offer without deleting it
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; delete ret.createdBy; return ret; } },
  }
);

offerSchema.index({ isActive: 1, endsAt: 1 });

const Offer = mongoose.model("Offer", offerSchema);
export default Offer;

// Offers running at `now`, soonest-ending first.
export function runningOffers(now = new Date()) {
  return Offer.find({ isActive: true, startsAt: { $lte: now }, endsAt: { $gt: now } }).sort({ endsAt: 1 });
}
