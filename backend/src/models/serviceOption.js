import mongoose from "mongoose";
import { SERVICE_KINDS } from "./serviceInterest.js";

// ============================================================================
// Options of a service (Phase 6), like listings: "Knee replacement in Chennai", "Japan:
// Specified Skilled Worker jobs", "Canada: sponsor your spouse and children". Each describes a
// package of help by place (what we do, what's included, an ESTIMATED cost in taka, how long it
// takes). Admins manage them (Admin -> Service options); visitors see the published ones on the
// service's page and ask about one with the request form.
//
// They describe help by destination, not named hospitals or companies: GLOBENTRA has no
// partnerships to advertise, so options never claim one.
// ============================================================================

export const OPTION_STATUSES = ["published", "draft"];

const serviceOptionSchema = new mongoose.Schema(
  {
    service: { type: String, enum: SERVICE_KINDS, required: true },
    title: { type: String, required: true, trim: true },
    country: { type: String, trim: true, default: "" },   // "" = any country / online
    city: { type: String, trim: true, default: "" },
    summary: { type: String, required: true, trim: true },
    includes: { type: [String], default: [] },               // what our help includes
    costFrom: { type: Number, default: null },               // estimated total, in taka
    costTo: { type: Number, default: null },
    costNote: { type: String, trim: true, default: "" },     // what the estimate covers
    duration: { type: String, trim: true, default: "" },     // "2 to 3 weeks", "about 12 months"
    tag: { type: String, trim: true, default: "" },          // a short label, e.g. "Popular"
    // The Bangla version, for visitors reading in Bangla. Optional: an empty field shows the
    // English one. (Country names are translated on the site, so there is no Bangla country.)
    bn: {
      title: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, default: "" },
      summary: { type: String, trim: true, default: "" },
      includes: { type: [String], default: [] },
      costNote: { type: String, trim: true, default: "" },
      duration: { type: String, trim: true, default: "" },
      tag: { type: String, trim: true, default: "" },
    },
    status: { type: String, enum: OPTION_STATUSES, default: "published" },
    sortOrder: { type: Number, default: 0 },                  // smaller first
    sample: { type: Boolean, default: false },                // added by "npm run services:sample"
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

serviceOptionSchema.index({ service: 1, status: 1, sortOrder: 1 });

const ServiceOption = mongoose.model("ServiceOption", serviceOptionSchema);
export default ServiceOption;
