import mongoose from "mongoose";
import Homepage, { HOMEPAGE_ID } from "../models/homepage.js";
import Opportunity from "../models/opportunity.js";
import { homepageUpdateSchema } from "../validators/homepageValidators.js";
import { deleteUploadIfUnused } from "../utils/fileUsage.js";
import { stripUndefined } from "../utils/requestHelpers.js";
import { audit, changedFields } from "../utils/audit.js";

// The default content shown when nothing has been saved yet.
// The hero image is intentionally empty so the existing signature illustration is used.
export const DEFAULT_HOMEPAGE = {
  heroHeading: "Your dreams deserve a global destination.",
  heroSubtitle:
    "Discover international scholarships, explore universities and prepare your application documents with guidance designed around your future.",
  heroImage: "",
  primaryCtaText: "Explore opportunities",
  primaryCtaLink: "/opportunities",
  secondaryCtaText: "Meet your AI guide",
  secondaryCtaLink: "#ai-assistant",
  announcementText: "",
  announcementVisible: false,
  howItWorksHeading: "From curious to applying, in four steps.",
  howItWorksSubtitle: "",
  featuredOpportunityIds: [],
  featuredDestinations: [],
  status: "draft",
};

// ---------- helpers ----------

// True only if every id is a real, existing Opportunity that is currently published.
// We never feature drafts or archived items on the public homepage.
const featuredIdsValid = async (ids = []) => {
  const unique = [...new Set(ids.map((id) => id.toString()))];
  if (unique.length === 0) return true;
  const found = await Opportunity.countDocuments({ _id: { $in: unique }, status: "published" });
  return found === unique.length;
};

// Returns the single configuration, creating a sensible default if none exists.
const getOrCreate = async () => {
  let config = await Homepage.findById(HOMEPAGE_ID);
  if (!config) config = await Homepage.create({ _id: HOMEPAGE_ID, ...DEFAULT_HOMEPAGE });
  return config;
};

// ---------- ADMIN handlers (routes are protected by protect + adminOnly) ----------

// GET /api/admin/homepage  -> the full configuration (draft or published)
export const getAdminHomepage = async (req, res) => {
  try {
    const homepage = await getOrCreate();
    res.json({ homepage });
  } catch (error) {
    console.error("Admin get homepage error:", error.message);
    res.status(500).json({ message: "Could not load the homepage content" });
  }
};

// PUT /api/admin/homepage  -> update the configuration (send only what changed, or the whole thing)
export const updateHomepage = async (req, res) => {
  try {
    const result = homepageUpdateSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    const data = stripUndefined(result.data);
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    if (data.featuredOpportunityIds !== undefined && !(await featuredIdsValid(data.featuredOpportunityIds))) {
      return res.status(400).json({ message: "Featured opportunities must be existing published opportunities" });
    }

    const existing = await getOrCreate();

    const homepage = await Homepage.findByIdAndUpdate(
      HOMEPAGE_ID,
      { $set: { ...data, updatedBy: req.user._id } },
      { returnDocument: "after", runValidators: true }
    );

    // If the hero image changed, delete the previous upload, but only when no other
    // record (for example an opportunity) still uses the same file.
    if (data.heroImage !== undefined && data.heroImage !== existing.heroImage) {
      await deleteUploadIfUnused(existing.heroImage);
    }

    await audit(req, { action: "homepage.update", targetType: "homepage", targetId: "homepage", summary: `Updated the homepage${data.status && data.status !== existing.status ? ` (${data.status})` : ""}`, details: { changed: changedFields(data), status: homepage.status } });
    res.json({ homepage });
  } catch (error) {
    console.error("Update homepage error:", error.message);
    res.status(500).json({ message: "Could not save the homepage content" });
  }
};

// ---------- PUBLIC handler (no login needed, published config only) ----------

// GET /api/homepage  -> the published configuration plus its featured opportunities (published only).
// If the configuration is still a draft, we return featured: [] and a published flag of false so the
// frontend can fall back to its existing content.
export const getPublicHomepage = async (req, res) => {
  try {
    const homepage = await Homepage.findById(HOMEPAGE_ID).lean();
    if (!homepage || homepage.status !== "published") {
      return res.json({ published: false, homepage: null });
    }

    // Only published opportunities are ever sent to the public, even if an admin featured a draft id.
    const ids = (homepage.featuredOpportunityIds || []).filter((id) => mongoose.isValidObjectId(id));
    const featured = ids.length
      ? await Opportunity.find({ _id: { $in: ids }, status: "published" })
      : [];
    // Keep the admin's chosen order
    const order = ids.map((id) => id.toString());
    featured.sort((a, b) => order.indexOf(a._id.toString()) - order.indexOf(b._id.toString()));

    res.json({ published: true, homepage: { ...homepage, featuredOpportunityIds: undefined }, featured });
  } catch (error) {
    console.error("Public homepage error:", error.message);
    res.status(500).json({ message: "Could not load the homepage content" });
  }
};