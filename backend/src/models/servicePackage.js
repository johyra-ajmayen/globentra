import mongoose from "mongoose";
import { SERVICE_KINDS } from "./serviceInterest.js";

// ============================================================================
// Service packages: GLOBENTRA's own help for one service, bundled at one fixed price in taka,
// e.g. "Complete trip planner" (itinerary + flight and hotel options + visa checklist) for ৳3,000.
//
// Unlike service options (help by destination, with an ESTIMATED total that includes hospital
// bills, flights...), a package price is only GLOBENTRA's fee, and it is fixed: a customer who
// chooses one gets it as a quote on their enquiry, accepts it on "My enquiries", then pays.
// Third-party costs (visa fees, hospital bills, tickets) are never in a package: `excludes`
// says so.
//
// `parts` are the pieces of help in the package, each with the price it has when bought on its
// own (optional). When every part has a price, the site shows the "one by one" total next to
// the package price: a real comparison made from the admin's own prices, never an invented
// discount.
// Admins manage packages in Admin -> Pricing.
// ============================================================================

export const PACKAGE_STATUSES = ["published", "draft"];

const servicePackageSchema = new mongoose.Schema(
  {
    service: { type: String, enum: SERVICE_KINDS, required: true },
    title: { type: String, required: true, trim: true },
    summary: { type: String, required: true, trim: true },
    parts: {
      type: [{ _id: false, name: { type: String, required: true, trim: true }, price: { type: Number, default: null } }],
      default: [],
    },
    excludes: { type: [String], default: [] },
    // The documents the customer should upload with "Apply and pay" (shown before they pay).
    requirements: { type: [String], default: [] },
    price: { type: Number, required: true, min: 0 },     // taka, GLOBENTRA's fee only
    duration: { type: String, trim: true, default: "" }, // "about 7 working days"
    tag: { type: String, trim: true, default: "" },      // "Most chosen"
    // The Bangla version (optional: an empty field shows the English one). Parts and exclusions
    // are listed in the same order as the English ones.
    bn: {
      title: { type: String, trim: true, default: "" },
      summary: { type: String, trim: true, default: "" },
      parts: { type: [String], default: [] },
      excludes: { type: [String], default: [] },
      requirements: { type: [String], default: [] },
      duration: { type: String, trim: true, default: "" },
      tag: { type: String, trim: true, default: "" },
    },
    status: { type: String, enum: PACKAGE_STATUSES, default: "published" },
    sortOrder: { type: Number, default: 0 },
    starter: { type: Boolean, default: false }, // added by "npm run packages -- --add"
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

servicePackageSchema.index({ service: 1, status: 1, sortOrder: 1 });

// The "one by one" total, when every part has its own price; otherwise null.
export function separateTotal(pkg) {
  const parts = pkg?.parts || [];
  if (!parts.length || parts.some((p) => !(p.price > 0))) return null;
  return parts.reduce((sum, p) => sum + p.price, 0);
}

const ServicePackage = mongoose.model("ServicePackage", servicePackageSchema);
export default ServicePackage;
