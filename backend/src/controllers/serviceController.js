import { SERVICE_KINDS } from "../models/serviceInterest.js";
import ServiceOption from "../models/serviceOption.js";
import { serviceOptionSchema, serviceOptionUpdateSchema } from "../validators/serviceValidators.js";
import { audit } from "../utils/audit.js";
import { escapeRegex } from "../utils/escapeRegex.js";

// The enquiries themselves ("Ask for free help", My enquiries, Admin -> Service requests) are in
// controllers/enquiryController.js.

const firstIssue = (result) => result.error.issues[0].message;

// ============================================================================
// Options of a service (listings such as "Knee replacement in Chennai"): the public list and
// Admin -> Service options.
// ============================================================================

// What visitors see of an option (no admin fields).
const PUBLIC_OPTION_FIELDS = "service title country city summary includes costFrom costTo costNote duration tag bn";

// ---------- GET /api/services/options?service=medical&country=India (public) ----------
// service, country or both. Country alone = every service's options there (the country pages).
export const listOptions = async (req, res) => {
  try {
    const service = req.query.service;
    const country = typeof req.query.country === "string" ? req.query.country.trim().slice(0, 80) : "";
    if (service !== undefined && !SERVICE_KINDS.includes(service)) return res.status(400).json({ message: "Choose a service." });
    if (!service && !country) return res.status(400).json({ message: "Choose a service." });
    const filter = { status: "published" };
    if (service) filter.service = service;
    if (country) filter.country = new RegExp(`^${escapeRegex(country)}$`, "i");
    const options = await ServiceOption.find(filter)
      .sort({ sortOrder: 1, createdAt: 1 }).select(PUBLIC_OPTION_FIELDS).lean();
    res.json({ options });
  } catch (error) {
    console.error("List service options error:", error.message);
    res.status(500).json({ message: "Could not load the options" });
  }
};

// ---------- GET /api/services/options/places (public) ----------
// For the homepage destinations: each country with published options, and how many options
// each service has there. Options for "any country / online" have no place, so they are left out.
export const listOptionPlaces = async (req, res) => {
  try {
    const rows = await ServiceOption.aggregate([
      { $match: { status: "published", country: { $nin: ["", null] } } },
      { $group: { _id: { country: "$country", service: "$service" }, count: { $sum: 1 } } },
    ]);
    const byCountry = new Map();
    for (const { _id, count } of rows) {
      const place = byCountry.get(_id.country) || { country: _id.country, total: 0, services: {} };
      place.services[_id.service] = count;
      place.total += count;
      byCountry.set(_id.country, place);
    }
    const places = [...byCountry.values()].sort((a, b) => b.total - a.total || a.country.localeCompare(b.country));
    res.json({ places });
  } catch (error) {
    console.error("List option places error:", error.message);
    res.status(500).json({ message: "Could not load the places" });
  }
};

// ---------- GET /api/admin/service-options?service= ----------
export const adminListOptions = async (req, res) => {
  try {
    const filter = SERVICE_KINDS.includes(req.query.service) ? { service: req.query.service } : {};
    const [options, byService] = await Promise.all([
      ServiceOption.find(filter).sort({ service: 1, sortOrder: 1, createdAt: 1 }).lean(),
      ServiceOption.aggregate([{ $group: { _id: "$service", total: { $sum: 1 }, published: { $sum: { $cond: [{ $eq: ["$status", "published"] }, 1, 0] } } } }]),
    ]);
    const counts = Object.fromEntries(SERVICE_KINDS.map((s) => [s, { total: 0, published: 0 }]));
    for (const row of byService) counts[row._id] = { total: row.total, published: row.published };
    res.json({ options, counts });
  } catch (error) {
    console.error("Admin list service options error:", error.message);
    res.status(500).json({ message: "Could not load the options" });
  }
};

// ---------- POST /api/admin/service-options ----------
export const adminCreateOption = async (req, res) => {
  try {
    const parsed = serviceOptionSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const option = await ServiceOption.create({ ...parsed.data, createdBy: req.user._id });
    await audit(req, { action: "service-option.created", targetType: "service-option", targetId: option._id, summary: `Added the ${option.service} option "${option.title}"` });
    res.status(201).json({ option });
  } catch (error) {
    console.error("Create service option error:", error.message);
    res.status(500).json({ message: "Could not save the option" });
  }
};

// ---------- PATCH /api/admin/service-options/:id ----------
export const adminUpdateOption = async (req, res) => {
  try {
    const option = await ServiceOption.findById(req.params.id);
    if (!option) return res.status(404).json({ message: "Option not found" });
    // The cost check needs both ends: fill in the ones the edit leaves out.
    const parsed = serviceOptionUpdateSchema.safeParse({ costFrom: option.costFrom, costTo: option.costTo, ...(req.body ?? {}) });
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    for (const [key, value] of Object.entries(parsed.data)) if (value !== undefined) option[key] = value;
    await option.save();
    await audit(req, { action: "service-option.updated", targetType: "service-option", targetId: option._id, summary: `Edited the ${option.service} option "${option.title}"` });
    res.json({ option });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Option not found" });
    console.error("Update service option error:", error.message);
    res.status(500).json({ message: "Could not save the option" });
  }
};

// ---------- DELETE /api/admin/service-options/:id ----------
export const adminDeleteOption = async (req, res) => {
  try {
    const option = await ServiceOption.findByIdAndDelete(req.params.id);
    if (!option) return res.status(404).json({ message: "Option not found" });
    await audit(req, { action: "service-option.deleted", targetType: "service-option", targetId: option._id, summary: `Deleted the ${option.service} option "${option.title}"` });
    res.json({ message: "Deleted" });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Option not found" });
    console.error("Delete service option error:", error.message);
    res.status(500).json({ message: "Could not delete the option" });
  }
};
