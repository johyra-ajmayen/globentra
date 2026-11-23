import mongoose from "mongoose";
import Opportunity from "../models/opportunity.js";
import { opportunitySchema } from "../validators/opportunityValidators.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import SavedOpportunity from "../models/savedOpportunity.js";


// ---------- helpers ----------

// Only accept plain text from the URL. Without this, a request like ?type[$ne]=x
// could slip a MongoDB operator into our query (NoSQL injection).
const text = (value) => (typeof value === "string" ? value.trim() : "");

// Builds the MongoDB filter from the URL: ?search=&type=&country=&degree=&funding=&status=
const buildFilter = (query, { publicOnly }) => {
  const filter = {};

  if (publicOnly) filter.status = "published"; // the public never sees drafts
  else if (text(query.status)) filter.status = text(query.status);

  if (text(query.type)) filter.type = text(query.type);
  if (text(query.country)) filter.country = text(query.country);
  if (text(query.degree)) filter.degreeLevels = text(query.degree); // matches if the list contains it
  if (text(query.funding)) filter.fundingType = text(query.funding);

  const search = text(query.search);
  if (search) {
    const pattern = { $regex: escapeRegex(search), $options: "i" }; // "i" = ignore capital letters
    filter.$or = [{ title: pattern }, { organization: pattern }, { country: pattern }];
  }
  return filter;
};

// Runs the query and returns one page of results plus the totals
const getPage = async (filter, query, limit) => {
  const page = Math.max(parseInt(query.page) || 1, 1);
  const [opportunities, total] = await Promise.all([
    Opportunity.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Opportunity.countDocuments(filter),
  ]);
  return { opportunities, total, page, pages: Math.ceil(total / limit) || 1 };
};

// ---------- ADMIN handlers (routes are protected by protect + adminOnly) ----------

// GET /api/admin/opportunities  (drafts included)
export const listAdminOpportunities = async (req, res) => {
  try {
    res.json(await getPage(buildFilter(req.query, { publicOnly: false }), req.query, 10));
  } catch (error) {
    console.error("Admin list error:", error.message);
    res.status(500).json({ message: "Could not load opportunities" });
  }
};

// POST /api/admin/opportunities
export const createOpportunity = async (req, res) => {
  try {
    const result = opportunitySchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }
    const opportunity = await Opportunity.create({ ...result.data, createdBy: req.user._id });
    res.status(201).json({ opportunity });
  } catch (error) {
    console.error("Create opportunity error:", error.message);
    res.status(500).json({ message: "Could not save the opportunity" });
  }
};

// PUT /api/admin/opportunities/:id
export const updateOpportunity = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid opportunity id" });
    }
    const result = opportunitySchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }
    // { new: true } returns the updated version instead of the old one
    const opportunity = await Opportunity.findByIdAndUpdate(req.params.id, result.data, {
      new: true,
      runValidators: true,
    });
    if (!opportunity) return res.status(404).json({ message: "Opportunity not found" });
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
    res.json({ message: "Opportunity deleted" });
  } catch (error) {
    console.error("Delete opportunity error:", error.message);
    res.status(500).json({ message: "Could not delete the opportunity" });
  }
};

// ---------- PUBLIC handlers (no login needed, published items only) ----------

// GET /api/opportunities?search=&type=&country=&degree=&funding=&page=
export const listPublicOpportunities = async (req, res) => {
  try {
    res.json(await getPage(buildFilter(req.query, { publicOnly: true }), req.query, 9));
  } catch (error) {
    console.error("Public list error:", error.message);
    res.status(500).json({ message: "Could not load opportunities" });
  }
};

// GET /api/opportunities/filters  -> the countries that exist, for the filter dropdown
export const getFilterOptions = async (req, res) => {
  try {
    const countries = await Opportunity.distinct("country", { status: "published" });
    res.json({ countries: countries.sort((a, b) => a.localeCompare(b)) });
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
// GET /api/admin/opportunities/:id  (one entry of ANY status, used by the edit form)
export const getAdminOpportunity = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid opportunity id" });
    }
    const opportunity = await Opportunity.findById(req.params.id);
    if (!opportunity) return res.status(404).json({ message: "Opportunity not found" });
    res.json({ opportunity });
  } catch (error) {
    console.error("Admin detail error:", error.message);
    res.status(500).json({ message: "Could not load the opportunity" });
  }
};