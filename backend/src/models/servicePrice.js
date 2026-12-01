import mongoose from "mongoose";
import { SERVICE_TYPES } from "./documentRequest.js";

export const CURRENCIES = ["BDT", "USD"];

// The price of one document service (check / correction / make), set by admins.
// Amounts are WHOLE currency units (e.g. 1500 = 1,500 taka). There is no price for a service
// until an admin saves one; a service without an active price stays free.
const servicePriceSchema = new mongoose.Schema(
  {
    serviceType: { type: String, enum: SERVICE_TYPES, required: true, unique: true },
    title: { type: String, trim: true, default: "" },        // e.g. "Document Check"
    description: { type: String, trim: true, default: "" },  // what is included
    amount: { type: Number, min: 0, required: true },        // base price
    urgentSurcharge: { type: Number, min: 0, default: 0 },   // added for "urgent" requests
    currency: { type: String, enum: CURRENCIES, default: "BDT" },
    isActive: { type: Boolean, default: true },              // inactive = free again
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.__v; delete ret.updatedBy; return ret; } },
  }
);

const ServicePrice = mongoose.model("ServicePrice", servicePriceSchema);
export default ServicePrice;
