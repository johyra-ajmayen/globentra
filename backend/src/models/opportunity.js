import mongoose from "mongoose";
import { LINK_STATUSES } from "../utils/linkCheck.js";

// Allowed values, written ONCE here. The validator reuses them.
// "type" is the broad kind of opportunity. "categories" (below) are the finer, admin-managed groups.
export const OPPORTUNITY_TYPES = [
  "scholarship",
  "university",
  "destination",
  "fellowship", // fellowships and internships
  "exchange",   // exchange programs
  "course",     // online courses and certifications
  "event",      // conferences and grants
];
export const DEGREE_LEVELS = ["bachelor", "master", "phd", "other"];
export const FUNDING_TYPES = ["fully-funded", "partially-funded", "self-funded", "not-applicable"];
export const STATUSES = ["draft", "published", "archived"];
export const BD_ELIGIBILITY = ["confirmed", "not-eligible", "needs-verification"];

const DAY = 24 * 60 * 60 * 1000; // one day in milliseconds

// Small sub-records. { _id: false } = these little items do not need their own id.
const linkSchema = new mongoose.Schema(
  { label: { type: String, trim: true, default: "" }, url: { type: String, required: true, trim: true } },
  { _id: false }
);
const dateItemSchema = new mongoose.Schema(
  { label: { type: String, required: true, trim: true }, date: { type: Date, required: true } },
  { _id: false }
);
// The last automatic check of the official link (Module 21). Admin-only information.
const linkCheckSchema = new mongoose.Schema(
  {
    status: { type: String, enum: LINK_STATUSES, required: true },
    httpStatus: { type: Number, default: null },
    finalUrl: { type: String, default: "" },
    note: { type: String, default: "" },
    checkedAt: { type: Date, required: true },
  },
  { _id: false }
);

// Internal fields we never want in an API response
const hideInternal = (doc, ret) => {
  delete ret.createdBy;
  delete ret.__v;
  return ret;
};

const opportunitySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: OPPORTUNITY_TYPES, required: true },

    // Category SLUGS (like "scholarships"). One record can have several, so no duplicates are needed.
    categories: [{ type: String, trim: true, lowercase: true }],

    organization: { type: String, trim: true, default: "" },
    aboutOrganization: { type: String, trim: true, default: "" },
    country: { type: String, required: true, trim: true },
    location: { type: String, trim: true, default: "" }, // city or region

    degreeLevels: [{ type: String, enum: DEGREE_LEVELS }],
    subjects: [{ type: String, trim: true }],            // study fields

    fundingType: { type: String, enum: FUNDING_TYPES, default: "not-applicable" },
    fundingDetails: { type: String, trim: true, default: "" },
    tuitionInfo: { type: String, trim: true, default: "" }, // only when officially published

    description: { type: String, required: true, trim: true },
    eligibility: { type: String, trim: true, default: "" },
    academicRequirements: { type: String, trim: true, default: "" },
    englishRequirements: { type: String, trim: true, default: "" },
    ieltsMin: { type: Number, min: 0, max: 9, default: null }, // for filtering. Null = not stated
    // Phase 1 (listing data): more numbers students can be matched against. Null = not stated.
    toeflMin: { type: Number, min: 0, max: 120, default: null },     // TOEFL iBT total
    duolingoMin: { type: Number, min: 10, max: 160, default: null }, // Duolingo English Test
    cgpaMin: { type: Number, min: 0, max: 100, default: null },      // minimum grade, on cgpaScale
    cgpaScale: { type: Number, enum: [4, 5, 10, 100], default: 4 },  // 4 = the usual Bangladeshi CGPA
    // Yearly costs in the listing's own currency (as the university publishes them).
    costCurrency: { type: String, trim: true, uppercase: true, default: "" }, // e.g. "EUR", "GBP"
    tuitionPerYear: { type: Number, min: 0, default: null },    // 0 = no tuition
    livingCostPerYear: { type: Number, min: 0, default: null }, // the official estimate

    requiredDocuments: [{ type: String, trim: true }],
    applicationProcess: { type: String, trim: true, default: "" },

    // The exact closing moment, and the time zone the provider wrote it in (Phase 2, task 11):
    // "23:59 on 31 March, Europe/Berlin" is stored as 21:59 UTC + "Europe/Berlin".
    deadline: { type: Date, default: null },
    deadlineTimeZone: { type: String, trim: true, default: "" },
    rollingDeadline: { type: Boolean, default: false }, // true = no fixed deadline (applications all year)
    importantDates: [dateItemSchema],

    officialLink: { type: String, required: true, trim: true },
    sourceLinks: [linkSchema],
    // select: false = left out of every query unless asked for with .select("+linkCheck"),
    // so students never see it; only the admin pages ask for it. null = never checked.
    linkCheck: { type: linkCheckSchema, default: null, select: false },

    // Can Bangladeshi applicants apply? We never assume. The default says "not checked yet".
    bangladeshEligibility: {
      status: { type: String, enum: BD_ELIGIBILITY, default: "needs-verification" },
      note: { type: String, trim: true, default: "" },
    },

    // Verification: an admin confirmed the details on the official source, and when
    verified: { type: Boolean, default: false },
    lastVerifiedAt: { type: Date, default: null },

    // Pinned listings always come first on the Opportunities page (and in the admin list),
    // whatever order is chosen. An admin sets it with "Pin to the top" in the listing form.
    pinned: { type: Boolean, default: false },

    image: { type: String, trim: true, default: "" }, // a path like /images/city-1.webp

    status: { type: String, enum: STATUSES, default: "draft" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    id: false, // we do not need the extra "id" copy of "_id"
    // virtuals: true = include our computed "deadlineState" in API responses
    toJSON: { virtuals: true, transform: hideInternal },
    toObject: { virtuals: true, transform: hideInternal },
  }
);

// A VIRTUAL is a value calculated on the fly. It is never stored, so it can never be out of date.
// A deadline is an exact moment (task 11), so it is compared with the current moment.
opportunitySchema.virtual("deadlineState").get(function () {
  if (!this.deadline) return "open"; // no fixed deadline
  const now = Date.now();
  const deadline = new Date(this.deadline).getTime();
  if (deadline < now) return "expired";
  if (deadline <= now + 30 * DAY) return "closing-soon";
  return "open";
});

// Indexes make filtering fast when there are thousands of records
opportunitySchema.index({ status: 1, type: 1, country: 1 });
opportunitySchema.index({ status: 1, deadline: 1 });
opportunitySchema.index({ categories: 1 });

const Opportunity = mongoose.model("Opportunity", opportunitySchema);
export default Opportunity;