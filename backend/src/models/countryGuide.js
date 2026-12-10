import mongoose from "mongoose";

// Country guides (Phase 1, task 8): practical, admin-written guidance for one study destination,
// in English and Bangla. Shown on the country page (/destinations/:country) once published.
// Facts change (fees, visa rules), so each guide keeps its sources and the date an admin last
// checked it against them; the page shows that date.

export const GUIDE_LANGUAGES = ["en", "bn"];

// The text of a guide in one language. Lists are one item per entry.
const guideText = new mongoose.Schema(
  {
    summary: { type: String, trim: true, default: "" },      // 1-3 sentences: why study there
    costs: { type: String, trim: true, default: "" },        // tuition and living costs explained
    englishTests: { type: String, trim: true, default: "" }, // which tests, typical scores, MOI letters
    visaSteps: { type: [String], default: [] },               // the visa process, in order
    timeline: { type: [String], default: [] },                // e.g. "12 months before: shortlist ..."
    paperwork: { type: [String], default: [] },               // documents to prepare in Bangladesh
    // After an offer (Phase 3, task 14): shown to a student whose application reached "offer".
    // Item N in Bangla is the translation of item N in English (ticks follow the English text).
    visaChecklist: { type: [String], default: [] },           // what to gather and do for the student visa
    housingTips: { type: [String], default: [] },             // finding a place to live
    preDeparture: { type: [String], default: [] },            // the last things to do before flying
  },
  { _id: false }
);

const countryGuideSchema = new mongoose.Schema(
  {
    // As written in the listings (e.g. "Germany", "United Kingdom"), so the page can match them.
    country: { type: String, required: true, trim: true },
    en: { type: guideText, default: () => ({}) },
    bn: { type: guideText, default: () => ({}) },

    // Typical yearly figures in the country's own currency (optional). The public page also
    // shows a rough taka amount (utils/currency.js).
    costCurrency: { type: String, trim: true, uppercase: true, default: "" },
    tuitionFrom: { type: Number, min: 0, default: null },
    tuitionTo: { type: Number, min: 0, default: null },
    livingPerYear: { type: Number, min: 0, default: null },

    // Cost planner (Phase 5): costs paid once, before or on arrival (visa fee, health surcharge,
    // flight from Dhaka, English test...), each in its own currency. "proofOfFunds" marks money the
    // student must SHOW for the visa (e.g. Germany's blocked account) rather than spend.
    oneTimeCosts: {
      type: [{
        labelEn: { type: String, trim: true, required: true },
        labelBn: { type: String, trim: true, default: "" },
        amount: { type: Number, min: 0, required: true },
        currency: { type: String, trim: true, uppercase: true, required: true },
        proofOfFunds: { type: Boolean, default: false },
        _id: false,
      }],
      default: [],
    },

    sources: { type: [{ label: { type: String, trim: true }, url: { type: String, trim: true }, _id: false }], default: [] },
    checkedAt: { type: Date, default: null }, // when an admin last checked it against the sources
    isPublished: { type: Boolean, default: false },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: (doc, ret) => { delete ret.updatedBy; delete ret.__v; return ret; } },
  }
);

// One guide per country, whatever the capitalisation.
countryGuideSchema.index({ country: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

const CountryGuide = mongoose.model("CountryGuide", countryGuideSchema);
export default CountryGuide;
