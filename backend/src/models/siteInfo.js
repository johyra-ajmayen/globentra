import mongoose from "mongoose";

// The business's own details (Module 31): who runs GLOBENTRA and how to reach them.
// One record only (key "main"), edited in Admin -> Site & contact info. Shown on the Contact page,
// in the footer and inside the Privacy Policy, Terms and Refund Policy. Empty until an admin
// fills it in: the site never shows made-up contact details.
const siteInfoSchema = new mongoose.Schema(
  {
    key: { type: String, default: "main", unique: true },
    operatorName: { type: String, trim: true, default: "" }, // the person or company that runs GLOBENTRA
    email: { type: String, trim: true, lowercase: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },        // full postal address
    officeHours: { type: String, trim: true, default: "" },    // e.g. "Sun–Thu, 10am–6pm (Bangladesh time)"
    tradeLicense: { type: String, trim: true, default: "" },   // optional registration / trade licence number
    facebookUrl: { type: String, trim: true, default: "" },
    linkedinUrl: { type: String, trim: true, default: "" },
    // Public holidays whose date changes every year (Eid, Puja, Ashura...), from the government's
    // yearly list. Not working days for the reply target (utils/workingDays.js). Fixed-date
    // holidays such as Victory Day are built in and need not be added.
    holidays: {
      type: [{ _id: false, date: { type: String, required: true }, name: { type: String, trim: true, default: "" } }],
      default: [],
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// The fields anyone may see (never who edited it).
export const PUBLIC_SITE_FIELDS = ["operatorName", "email", "phone", "address", "officeHours", "tradeLicense", "facebookUrl", "linkedinUrl"];

// "Complete" = enough for the Contact page and the policies (SSLCommerz asks for these).
export const isSiteInfoComplete = (info) => Boolean(info?.operatorName && info?.email && info?.phone && info?.address);

const SiteInfo = mongoose.model("SiteInfo", siteInfoSchema);
export default SiteInfo;
