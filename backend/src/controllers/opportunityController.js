import { incompleteListingsQuery, listingCompleteness } from "../utils/listingCompleteness.js";
import mongoose from "mongoose";
import Opportunity from "../models/opportunity.js";
import Category from "../models/category.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import Application from "../models/application.js";
import { opportunityCreateSchema, opportunityUpdateSchema } from "../validators/opportunityValidators.js";
import { deleteUploadIfUnused } from "../utils/fileUsage.js";
import { text, stripUndefined } from "../utils/requestHelpers.js";
import { applyDeadlineInput, timeZoneForCountry } from "../utils/timeZones.js";
import { audit, changedFields } from "../utils/audit.js";
import { buildFilter } from "../utils/opportunityFilter.js";
import { notifyMatchingSearches } from "../utils/searchAlerts.js";
import { escapeRegex } from "../utils/escapeRegex.js";

// Re-exported so existing imports (and the tests) keep working.
export { buildFilter };

// ---------- helpers ----------



// Runs the query and returns one page of results plus the totals.
// Pinned listings always come first. Then:
// ?sort=deadline -> upcoming deadlines first (nearest first), then rolling (no deadline), then closed.
// Otherwise newest first.
// forAdmin = also return the official-link check (hidden from students).
const getPage = async (filter, query, limit, { forAdmin = false } = {}) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const skip = (page - 1) * limit;

  let opportunities;
  if (text(query.sort) === "deadline") {
    const stillOpen = new Date(); // exact deadline moments (task 11)
    const rows = await Opportunity.aggregate([
      { $match: filter },
      {
        $addFields: {
          _group: {
            $switch: {
              branches: [
                { case: { $eq: [{ $ifNull: ["$deadline", null] }, null] }, then: 1 }, // rolling
                { case: { $gte: ["$deadline", stillOpen] }, then: 0 },               // upcoming
              ],
              default: 2,                                                            // closed
            },
          },
        },
      },
      { $sort: { pinned: -1, _group: 1, deadline: 1, createdAt: -1, _id: 1 } },
      { $skip: skip },
      { $limit: limit },
      // (aggregate ignores "select: false", so the admin-only link check is removed by hand)
      { $project: forAdmin ? { _group: 0 } : { _group: 0, linkCheck: 0 } },
    ]);
    // hydrate() turns plain rows back into documents, so the response looks exactly like find()
    // (including computed fields such as deadlineState).
    // The projection tells hydrate() the link check was left out (otherwise it adds an empty one).
    opportunities = rows.map((row) => Opportunity.hydrate(row, forAdmin ? undefined : { linkCheck: 0 }));
  } else {
    opportunities = await Opportunity.find(filter).select(forAdmin ? "+linkCheck" : "").sort({ pinned: -1, createdAt: -1, _id: 1 }).skip(skip).limit(limit);
  }

  const total = await Opportunity.countDocuments(filter);
  return { opportunities, total, page, pages: Math.ceil(total / limit) || 1 };
};

// True if every category slug really exists in the Categories collection
const categoriesExist = async (slugs = []) => {
  const unique = [...new Set(slugs)];
  if (unique.length === 0) return true;
  const found = await Category.countDocuments({ slug: { $in: unique } });
  return found === unique.length;
};

// Marking a record "verified" without giving a date stamps today's date
const stampVerification = (data) => {
  if (data.verified === true && data.lastVerifiedAt === undefined) data.lastVerifiedAt = new Date();
  return data;
};

// ---------- ADMIN handlers (routes are protected by protect + adminOnly) ----------

// Admin answers carry the listing completeness score (never sent to students).
const withCompleteness = (o) => ({ ...o.toJSON(), completeness: listingCompleteness(o) });

// The minimum CGPA cannot be above its scale (e.g. 4.5 on a 4-point scale).
const cgpaProblem = (cgpaMin, cgpaScale) =>
  cgpaMin != null && cgpaMin > (cgpaScale ?? 4) ? `Minimum CGPA cannot be higher than its scale (${cgpaScale ?? 4})` : "";

// GET /api/admin/opportunities  (drafts and archived items included)
export const listAdminOpportunities = async (req, res) => {
  try {
    const filter = buildFilter(req.query, { publicOnly: false });
    // ?complete=no -> only listings missing something students are matched on (Phase 1)
    if (text(req.query.complete) === "no") filter.$and = [...(filter.$and || []), incompleteListingsQuery()];
    const page = await getPage(filter, req.query, 10, { forAdmin: true });
    page.opportunities = page.opportunities.map(withCompleteness);
    res.json(page);
  } catch (error) {
    console.error("Admin list error:", error.message);
    res.status(500).json({ message: "Could not load opportunities" });
  }
};

// GET /api/admin/opportunities/facets  -> the counts behind the admin tabs and dropdowns
export const getAdminFacets = async (req, res) => {
  try {
    const [categories, counts, countries, total, uncategorized] = await Promise.all([
      // Only categories that are stored on records (kind "category")
      Category.find({ kind: "category" }).sort({ order: 1, name: 1 }).select("name slug"),
      // $unwind splits each record into one row per category, then $group counts them
      Opportunity.aggregate([{ $unwind: "$categories" }, { $group: { _id: "$categories", count: { $sum: 1 } } }]),
      Opportunity.aggregate([{ $group: { _id: "$country", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      Opportunity.countDocuments(),
      Opportunity.countDocuments({ $or: [{ categories: { $exists: false } }, { categories: { $size: 0 } }] }),
    ]);

    const countBySlug = Object.fromEntries(counts.map((c) => [c._id, c.count]));

    res.json({
      total,
      uncategorized,
      categories: categories.map((c) => ({ slug: c.slug, name: c.name, count: countBySlug[c.slug] || 0 })),
      countries: countries.map((c) => ({ name: c._id, count: c.count })),
    });
  } catch (error) {
    console.error("Admin facets error:", error.message);
    res.status(500).json({ message: "Could not load the filters" });
  }
};

// GET /api/admin/opportunities/:id  (one entry of ANY status, used by the detail and edit pages)
export const getAdminOpportunity = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid opportunity id" });
    }
    const opportunity = await Opportunity.findById(req.params.id).select("+linkCheck");
    if (!opportunity) return res.status(404).json({ message: "Opportunity not found" });
    res.json({ opportunity: withCompleteness(opportunity) });
  } catch (error) {
    console.error("Admin detail error:", error.message);
    res.status(500).json({ message: "Could not load the opportunity" });
  }
};

// POST /api/admin/opportunities
export const createOpportunity = async (req, res) => {
  try {
    const result = opportunityCreateSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    // The deadline date, time and zone become one exact moment (task 11); the zone defaults to the country's.
    const data = applyDeadlineInput(stampVerification(stripUndefined(result.data)), null, timeZoneForCountry(result.data.country));
    data.deadlineTimeZone ||= timeZoneForCountry(data.country); // stored even without a deadline yet
    if (!(await categoriesExist(data.categories))) {
      return res.status(400).json({ message: "One or more categories do not exist" });
    }
    const cgpa = cgpaProblem(data.cgpaMin, data.cgpaScale);
    if (cgpa) return res.status(400).json({ message: cgpa });

    // Fields we did not send get their defaults from the model
    const opportunity = await Opportunity.create({ ...data, createdBy: req.user._id });
    await audit(req, { action: "opportunity.create", targetType: "opportunity", targetId: opportunity._id, summary: `Created opportunity "${opportunity.title}" (${opportunity.status})` });
    // Published straight away: tell students whose saved searches match (never fails the save).
    if (opportunity.status === "published") await notifyMatchingSearches(opportunity);
    res.status(201).json({ opportunity });
  } catch (error) {
    console.error("Create opportunity error:", error.message);
    res.status(500).json({ message: "Could not save the opportunity" });
  }
};

// PUT /api/admin/opportunities/:id   (send only the fields that changed)
export const updateOpportunity = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid opportunity id" });
    }
    const result = opportunityUpdateSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    let data = stampVerification(stripUndefined(result.data));
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }
    if (!(await categoriesExist(data.categories))) {
      return res.status(400).json({ message: "One or more categories do not exist" });
    }

    // $set changes ONLY the listed fields and leaves every other field alone
    const existing = await Opportunity.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: "Opportunity not found" });
    const cgpa = cgpaProblem(data.cgpaMin !== undefined ? data.cgpaMin : existing.cgpaMin, data.cgpaScale ?? existing.cgpaScale);
    if (cgpa) return res.status(400).json({ message: cgpa });
    // Deadline date/time/zone -> one exact moment (task 11). Changing only the time or zone keeps the date.
    data = applyDeadlineInput(data, existing, timeZoneForCountry(data.country ?? existing.country));

    const opportunity = await Opportunity.findByIdAndUpdate(
      req.params.id,
      // A new official link makes the old check result meaningless, so it is cleared.
      { $set: data.officialLink !== undefined && data.officialLink !== existing.officialLink ? { ...data, linkCheck: null } : data },
      { returnDocument: "after", runValidators: true }
    );
    if (!opportunity) return res.status(404).json({ message: "Opportunity not found" });

    // If the cover image changed, delete the previous upload, but only when no other
    // record (another opportunity, the homepage...) still uses it.
    if (data.image !== undefined && data.image !== existing.image) {
      await deleteUploadIfUnused(existing.image);
    }
    await audit(req, { action: "opportunity.update", targetType: "opportunity", targetId: opportunity._id, summary: `Edited opportunity "${opportunity.title}"${existing.status !== opportunity.status ? ` (${existing.status} → ${opportunity.status})` : ""}`, details: { changed: changedFields(data), statusFrom: existing.status, statusTo: opportunity.status } });
    // Just published (draft/archived -> published): tell students whose saved searches match.
    // Ordinary edits of an already-published entry send no alerts.
    if (existing.status !== "published" && opportunity.status === "published") {
      await notifyMatchingSearches(opportunity);
    }
    res.json({ opportunity });
  } catch (error) {
    console.error("Update opportunity error:", error.message);
    res.status(500).json({ message: "Could not update the opportunity" });
  }
};

// DELETE /api/admin/opportunities/:id
export const deleteOpportunity = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid opportunity id" });
    }
    const opportunity = await Opportunity.findByIdAndDelete(req.params.id);
    if (!opportunity) return res.status(404).json({ message: "Opportunity not found" });

    // Remove every student's saved copy of it, so no broken links are left behind
    await SavedOpportunity.deleteMany({ opportunity: opportunity._id });

    // Students who tracked it keep their application (title, deadline, notes were copied),
    // but the link to the deleted opportunity is removed so it never points at nothing.
    await Application.updateMany({ opportunity: opportunity._id }, { $set: { opportunity: null } });

    // Remove its uploaded cover image too, unless something else still uses it.
    await deleteUploadIfUnused(opportunity.image);

    await audit(req, { action: "opportunity.delete", targetType: "opportunity", targetId: opportunity._id, summary: `Deleted opportunity "${opportunity.title}"` });
    res.json({ message: "Opportunity deleted" });
  } catch (error) {
    console.error("Delete opportunity error:", error.message);
    res.status(500).json({ message: "Could not delete the opportunity" });
  }
};

// ---------- PUBLIC handlers (no login needed, published items only) ----------

// GET /api/opportunities?search=&type=&category=&country=&degree=&funding=&page=
export const listPublicOpportunities = async (req, res) => {
  try {
    res.json(await getPage(buildFilter(req.query, { publicOnly: true }), req.query, 9));
  } catch (error) {
    console.error("Public list error:", error.message);
    res.status(500).json({ message: "Could not load opportunities" });
  }
};

// GET /api/opportunities/countries/:country  -> a country guide built from published data only
// (Phase 4): how much is open there now, by kind, degree and funding, what closes soon, and how
// many listings confirm Bangladeshi applicants can apply. 404 when nothing is published there.
export const getCountryOverview = async (req, res) => {
  try {
    const name = text(req.params.country).slice(0, 80);
    if (!name) return res.status(404).json({ message: "Country not found" });
    const published = { status: "published", country: new RegExp(`^${escapeRegex(name)}$`, "i") };
    const total = await Opportunity.countDocuments(published);
    if (!total) return res.status(404).json({ message: "Country not found" });

    const open = { ...published, $or: [{ deadline: null }, { deadline: { $gte: new Date() } }] };
    const [openCount, fullyFunded, bdConfirmed, byType, bachelor, master, phd, closingSoon, sample] = await Promise.all([
      Opportunity.countDocuments(open),
      Opportunity.countDocuments({ ...open, fundingType: "fully-funded" }),
      Opportunity.countDocuments({ ...open, "bangladeshEligibility.status": "confirmed" }),
      Opportunity.aggregate([{ $match: open }, { $group: { _id: "$type", count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }]),
      Opportunity.countDocuments({ ...open, degreeLevels: "bachelor" }),
      Opportunity.countDocuments({ ...open, degreeLevels: "master" }),
      Opportunity.countDocuments({ ...open, degreeLevels: "phd" }),
      Opportunity.find({ ...published, deadline: { $gte: new Date() } })
        .sort({ deadline: 1 }).limit(4).select("title organization type deadline deadlineTimeZone fundingType").lean(),
      Opportunity.findOne(published).select("country").lean(), // the name as written in the listings
    ]);
    res.json({
      country: sample.country,
      total,
      open: openCount,
      fullyFunded,
      bdConfirmed,
      byType: byType.map((row) => ({ type: row._id, count: row.count })),
      degreeLevels: { bachelor, master, phd },
      closingSoon,
    });
  } catch (error) {
    console.error("Country overview error:", error.message);
    res.status(500).json({ message: "Could not load this country" });
  }
};

// GET /api/opportunities/filters  -> the countries that exist, for the filter dropdown
export const getFilterOptions = async (req, res) => {
  try {
    const [countries, rows] = await Promise.all([
      Opportunity.distinct("country", { status: "published" }),
      // How many published opportunities of each kind every country has (homepage destinations).
      Opportunity.aggregate([
        { $match: { status: "published" } },
        { $group: { _id: { country: "$country", type: "$type" }, count: { $sum: 1 } } },
      ]),
    ]);
    const byCountry = new Map();
    for (const { _id, count } of rows) {
      const entry = byCountry.get(_id.country) || { country: _id.country, total: 0, types: {} };
      entry.total += count;
      entry.types[_id.type] = count;
      byCountry.set(_id.country, entry);
    }
    const destinations = [...byCountry.values()].sort((a, b) => b.total - a.total || a.country.localeCompare(b.country));
    res.json({ countries: countries.sort((a, b) => a.localeCompare(b)), destinations });
  } catch (error) {
    console.error("Filter options error:", error.message);
    res.status(500).json({ message: "Could not load filters" });
  }
};

// GET /api/opportunities/:id
export const getPublicOpportunity = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid opportunity id" });
    }
    const opportunity = await Opportunity.findOne({ _id: req.params.id, status: "published" });
    if (!opportunity) return res.status(404).json({ message: "Opportunity not found" });
    res.json({ opportunity });
  } catch (error) {
    console.error("Public detail error:", error.message);
    res.status(500).json({ message: "Could not load the opportunity" });
  }
};
