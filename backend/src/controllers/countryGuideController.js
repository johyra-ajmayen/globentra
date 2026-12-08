import mongoose from "mongoose";
import CountryGuide, { GUIDE_LANGUAGES } from "../models/countryGuide.js";
import { countryGuideCreateSchema, countryGuideUpdateSchema, publishProblem } from "../validators/countryGuideValidators.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { stripUndefined } from "../utils/requestHelpers.js";
import { audit, changedFields } from "../utils/audit.js";
import { toBdt } from "../utils/currency.js";

// Country guides (Phase 1, task 8): admins write them in English and Bangla; the public sees
// only published ones, on the country page.

const TEXT_PARTS = ["summary", "costs", "englishTests", "visaSteps", "timeline", "paperwork", "visaChecklist", "housingTips", "preDeparture"];
const filled = (v) => (Array.isArray(v) ? v.length > 0 : Boolean(String(v || "").trim()));

// Which parts are still empty, per language (the admin list shows it).
export function guideGaps(guide) {
  return Object.fromEntries(GUIDE_LANGUAGES.map((lang) => [lang, TEXT_PARTS.filter((part) => !filled(guide[lang]?.[part]))]));
}

// One guide per country, compared without caring about capitals ("germany" = "Germany").
const sameCountry = (country) => ({ country: { $regex: `^${escapeRegex(country)}$`, $options: "i" } });

// A partial update of one language must not wipe its other parts: { en: { summary } } is
// saved as "en.summary" only.
function toSet(data) {
  const set = {};
  for (const [key, value] of Object.entries(data)) {
    if (GUIDE_LANGUAGES.includes(key)) {
      for (const [part, text] of Object.entries(value)) set[`${key}.${part}`] = text;
    } else {
      set[key] = value;
    }
  }
  return set;
}

const duplicate = (error) => error?.code === 11000;

// ---------- ADMIN (protect + adminOnly) ----------

// GET /api/admin/country-guides
export const listAdminGuides = async (req, res) => {
  try {
    const guides = await CountryGuide.find().sort({ country: 1 }).lean();
    res.json({
      guides: guides.map((g) => ({
        _id: g._id, country: g.country, isPublished: g.isPublished, checkedAt: g.checkedAt, updatedAt: g.updatedAt, gaps: guideGaps(g),
      })),
    });
  } catch (error) {
    console.error("Admin country guides error:", error.message);
    res.status(500).json({ message: "Could not load the country guides" });
  }
};

// GET /api/admin/country-guides/:id
export const getAdminGuide = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid guide id" });
    const guide = await CountryGuide.findById(req.params.id);
    if (!guide) return res.status(404).json({ message: "Guide not found" });
    res.json({ guide, gaps: guideGaps(guide) });
  } catch (error) {
    console.error("Admin country guide error:", error.message);
    res.status(500).json({ message: "Could not load the guide" });
  }
};

// POST /api/admin/country-guides
export const createGuide = async (req, res) => {
  try {
    const result = countryGuideCreateSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });
    const data = stripUndefined(result.data);
    if (data.isPublished) {
      const problem = publishProblem(data);
      if (problem) return res.status(400).json({ message: problem });
    }
    if (await CountryGuide.exists(sameCountry(data.country))) {
      return res.status(409).json({ message: `There is already a guide for ${data.country}` });
    }
    const guide = await CountryGuide.create({ ...data, updatedBy: req.user._id });
    await audit(req, { action: "countryGuide.create", targetType: "country-guide", targetId: guide._id, summary: `Created the ${guide.country} guide` });
    res.status(201).json({ guide, gaps: guideGaps(guide) });
  } catch (error) {
    if (duplicate(error)) return res.status(409).json({ message: "There is already a guide for this country" });
    console.error("Create country guide error:", error.message);
    res.status(500).json({ message: "Could not save the guide" });
  }
};

// PUT /api/admin/country-guides/:id  (send only what changed)
export const updateGuide = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid guide id" });
    const result = countryGuideUpdateSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });
    const data = stripUndefined(result.data);
    if (Object.keys(data).length === 0) return res.status(400).json({ message: "Nothing to update" });

    const current = await CountryGuide.findById(req.params.id).lean();
    if (!current) return res.status(404).json({ message: "Guide not found" });
    if (data.country && data.country.toLowerCase() !== current.country.toLowerCase()
      && await CountryGuide.exists({ ...sameCountry(data.country), _id: { $ne: current._id } })) {
      return res.status(409).json({ message: `There is already a guide for ${data.country}` });
    }
    // Check publishing against the guide as it WILL be after this change.
    const after = {
      ...current, ...data,
      en: { ...current.en, ...(data.en || {}) }, bn: { ...current.bn, ...(data.bn || {}) },
    };
    if (after.isPublished) {
      const problem = publishProblem(after);
      if (problem) return res.status(400).json({ message: problem });
    }

    const guide = await CountryGuide.findByIdAndUpdate(
      req.params.id,
      { $set: { ...toSet(data), updatedBy: req.user._id } },
      { returnDocument: "after", runValidators: true }
    );
    await audit(req, {
      action: "countryGuide.update", targetType: "country-guide", targetId: guide._id,
      summary: `Edited the ${guide.country} guide`, details: { changed: changedFields(data), isPublished: data.isPublished },
    });
    res.json({ guide, gaps: guideGaps(guide) });
  } catch (error) {
    if (duplicate(error)) return res.status(409).json({ message: "There is already a guide for this country" });
    console.error("Update country guide error:", error.message);
    res.status(500).json({ message: "Could not update the guide" });
  }
};

// DELETE /api/admin/country-guides/:id
export const deleteGuide = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid guide id" });
    const guide = await CountryGuide.findByIdAndDelete(req.params.id);
    if (!guide) return res.status(404).json({ message: "Guide not found" });
    await audit(req, { action: "countryGuide.delete", targetType: "country-guide", targetId: guide._id, summary: `Deleted the ${guide.country} guide` });
    res.json({ message: "Guide deleted" });
  } catch (error) {
    console.error("Delete country guide error:", error.message);
    res.status(500).json({ message: "Could not delete the guide" });
  }
};

// ---------- PUBLIC (published guides only) ----------

// GET /api/country-guides  -> the countries that have a published guide
export const listPublicGuides = async (req, res) => {
  try {
    const guides = await CountryGuide.find({ isPublished: true }).sort({ country: 1 }).select("country en.summary bn.summary checkedAt").lean();
    res.json({ guides });
  } catch (error) {
    console.error("Public country guides error:", error.message);
    res.status(500).json({ message: "Could not load the country guides" });
  }
};

// GET /api/country-guides/:country
export const getPublicGuide = async (req, res) => {
  try {
    const country = String(req.params.country || "").trim();
    if (!country || country.length > 60) return res.status(404).json({ message: "No guide for this country yet" });
    const guide = await CountryGuide.findOne({ ...sameCountry(country), isPublished: true })
      .select("-updatedBy -__v -isPublished")
      .lean();
    if (!guide) return res.status(404).json({ message: "No guide for this country yet" });
    // A rough amount in taka next to each figure (approximate rates; see utils/currency.js).
    const bdt = (n) => (n == null ? null : toBdt(n, guide.costCurrency));
    res.json({ guide: { ...guide, bdt: { tuitionFrom: bdt(guide.tuitionFrom), tuitionTo: bdt(guide.tuitionTo), livingPerYear: bdt(guide.livingPerYear) } } });
  } catch (error) {
    console.error("Public country guide error:", error.message);
    res.status(500).json({ message: "Could not load the guide" });
  }
};
