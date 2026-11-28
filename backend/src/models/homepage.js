import mongoose from "mongoose";

// Allowed visibility states for the whole homepage configuration.
export const HOMEPAGE_STATUSES = ["draft", "published"];

// A small sub-record describing one featured destination tile.
// { _id: false } = these little items do not need their own id.
const destinationSchema = new mongoose.Schema(
  {
    country: { type: String, required: true, trim: true },
    label: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

// Internal fields we never want in an API response
const hideInternal = (doc, ret) => {
  delete ret.__v;
  return ret;
};

// There is only ever ONE of these documents. A fixed, well-known _id keeps it unique
// and lets us fetch it with findById without scanning the collection.
export const HOMEPAGE_ID = "homepage";

const homepageSchema = new mongoose.Schema(
  {
    // The fixed string id keeps this configuration unique. Declaring it here (instead of
    // relying on a save hook) means Mongoose knows the type, so findById("homepage") works.
    _id: { type: String, required: true, default: HOMEPAGE_ID },

    // Hero section
    heroHeading: { type: String, trim: true, default: "" },
    heroSubtitle: { type: String, trim: true, default: "" },
    heroImage: { type: String, trim: true, default: "" }, // a local path like /uploads/<name>

    // Hero call-to-action buttons. link may be a relative path (/opportunities) or a full https URL.
    primaryCtaText: { type: String, trim: true, default: "" },
    primaryCtaLink: { type: String, trim: true, default: "" },
    secondaryCtaText: { type: String, trim: true, default: "" },
    secondaryCtaLink: { type: String, trim: true, default: "" },

    // Announcement bar
    announcementText: { type: String, trim: true, default: "" },
    announcementVisible: { type: Boolean, default: false },

    // How It Works section
    howItWorksHeading: { type: String, trim: true, default: "" },
    howItWorksSubtitle: { type: String, trim: true, default: "" },

    // Featured content (references existing Opportunity records, never duplicated)
    featuredOpportunityIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Opportunity" }],
    featuredDestinations: [destinationSchema],

    // Visibility + audit
    status: { type: String, enum: HOMEPAGE_STATUSES, default: "draft" },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    id: false,
    toJSON: { transform: hideInternal },
    toObject: { transform: hideInternal },
  }
);

const Homepage = mongoose.model("Homepage", homepageSchema);
export default Homepage;