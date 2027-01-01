import mongoose from "mongoose";
import Guidance, { GUIDANCE_KINDS } from "../models/guidance.js";
import { guidanceCreateSchema, guidanceUpdateSchema } from "../validators/guidanceValidators.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { text, stripUndefined } from "../utils/requestHelpers.js";
import { audit, changedFields } from "../utils/audit.js";

// ---------- helpers ----------

// ---------- ADMIN handlers (routes are protected by protect + adminOnly) ----------

// GET /api/admin/guidance?search=&kind=&category=&page=
export const listAdminGuidance = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 10;
    const search = text(req.query.search);
    const category = text(req.query.category);
    const kind = text(req.query.kind);

    const filter = {};
    if (GUIDANCE_KINDS.includes(kind)) filter.kind = kind;
    if (category) filter.category = category;
    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      filter.$or = [{ title: pattern }, { body: pattern }, { category: pattern }, { "bn.title": pattern }, { "bn.body": pattern }];
    }

    const [entries, total, categories] = await Promise.all([
      Guidance.find(filter)
        .sort({ kind: 1, order: 1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Guidance.countDocuments(filter),
      Guidance.distinct("category"),
    ]);

    res.json({
      entries,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
    });
  } catch (error) {
    console.error("Admin guidance error:", error.message);
    res.status(500).json({ message: "Could not load guidance" });
  }
};

// POST /api/admin/guidance
export const createGuidance = async (req, res) => {
  try {
    const result = guidanceCreateSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    const entry = await Guidance.create({
      ...stripUndefined(result.data),
      updatedBy: req.user._id,
    });

    await audit(req, { action: "guidance.create", targetType: "guidance", targetId: entry._id, summary: `Created ${entry.kind === "guide" ? "guide" : "FAQ"} "${entry.title}"` });
    res.status(201).json({ entry });
  } catch (error) {
    console.error("Create guidance error:", error.message);
    res.status(500).json({ message: "Could not save the entry" });
  }
};

// PUT /api/admin/guidance/:id  (send only the fields that changed)
export const updateGuidance = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid entry id" });
    }
    const result = guidanceUpdateSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    const data = stripUndefined(result.data);
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    // Set each Bangla field on its own ("bn.title"), so sending only one of them keeps the others.
    const { bn, ...rest } = data;
    const bnFields = Object.fromEntries(Object.entries(bn || {}).map(([key, value]) => [`bn.${key}`, value]));

    const entry = await Guidance.findByIdAndUpdate(
      req.params.id,
      { $set: { ...rest, ...bnFields, updatedBy: req.user._id } },
      { returnDocument: "after", runValidators: true }
    );
    if (!entry) return res.status(404).json({ message: "Entry not found" });

    await audit(req, { action: "guidance.update", targetType: "guidance", targetId: entry._id, summary: `Edited "${entry.title}"`, details: { changed: changedFields(data), isPublished: data.isPublished } });
    res.json({ entry });
  } catch (error) {
    console.error("Update guidance error:", error.message);
    res.status(500).json({ message: "Could not update the entry" });
  }
};

// DELETE /api/admin/guidance/:id
export const deleteGuidance = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid entry id" });
    }
    const entry = await Guidance.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found" });

    await audit(req, { action: "guidance.delete", targetType: "guidance", targetId: entry._id, summary: `Deleted "${entry.title}"` });
    res.json({ message: "Entry deleted" });
  } catch (error) {
    console.error("Delete guidance error:", error.message);
    res.status(500).json({ message: "Could not delete the entry" });
  }
};

// ---------- PUBLIC handler (no login needed, published entries only) ----------

// GET /api/guidance
export const listPublicGuidance = async (req, res) => {
  try {
    const entries = await Guidance.find({ isPublished: true })
      .sort({ kind: 1, order: 1, title: 1 })
      .select("title body kind category bn order updatedAt");

    res.json({ entries });
  } catch (error) {
    console.error("Public guidance error:", error.message);
    res.status(500).json({ message: "Could not load guidance" });
  }
};
