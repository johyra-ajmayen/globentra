import mongoose from "mongoose";
import DocumentTemplate, { DOCUMENT_PURPOSES, DOCUMENT_TYPES } from "../models/documentTemplate.js";
import { documentCreateSchema, documentUpdateSchema } from "../validators/documentValidators.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { deleteUploadIfUnused } from "../utils/fileUsage.js";
import { text, stripUndefined, slugify } from "../utils/requestHelpers.js";
import { audit, changedFields } from "../utils/audit.js";

// ---------- helpers ----------

// Builds a slug that is not used yet. Titles may repeat, so "cv-template-2" is possible.
const uniqueSlug = async (title) => {
  const base = slugify(title) || "template";
  let slug = base;
  let number = 2;
  while (await DocumentTemplate.exists({ slug })) {
    slug = `${base}-${number}`;
    number += 1;
  }
  return slug;
};

// ---------- ADMIN handlers (routes are protected by protect + adminOnly) ----------

// GET /api/admin/documents?search=&category=&documentType=&purpose=&status=&page=
export const listAdminDocuments = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 12;
    const search = text(req.query.search);
    const category = text(req.query.category);
    const documentType = text(req.query.documentType);
    const purpose = text(req.query.purpose);
    const status = text(req.query.status);

    const filter = {};
    if (category) filter.category = category;
    if (DOCUMENT_TYPES.includes(documentType)) filter.documentType = documentType;
    if (DOCUMENT_PURPOSES.includes(purpose)) filter.purpose = purpose;
    if (status === "active") filter.isActive = true;
    else if (status === "hidden") filter.isActive = false;

    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      filter.$or = [
        { title: pattern },
        { description: pattern },
        { fileName: pattern },
        { category: pattern },
      ];
    }

    const [documents, total, categories, totalAll, activeCount, byTypeAgg, byPurposeAgg] =
      await Promise.all([
        DocumentTemplate.find(filter)
          .sort({ order: 1, createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit),
        DocumentTemplate.countDocuments(filter),
        DocumentTemplate.distinct("category"),
        DocumentTemplate.countDocuments(),
        DocumentTemplate.countDocuments({ isActive: true }),
        DocumentTemplate.aggregate([{ $group: { _id: "$documentType", count: { $sum: 1 } } }]),
        DocumentTemplate.aggregate([{ $group: { _id: "$purpose", count: { $sum: 1 } } }]),
      ]);

    res.json({
      documents,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      categories: categories.filter(Boolean).sort((a, b) => a.localeCompare(b)),
      summary: {
        totalAll,
        active: activeCount,
        hidden: Math.max(totalAll - activeCount, 0),
        byType: Object.fromEntries(byTypeAgg.map((entry) => [entry._id || "other", entry.count])),
        byPurpose: Object.fromEntries(byPurposeAgg.map((entry) => [entry._id || "general", entry.count])),
      },
    });
  } catch (error) {
    console.error("Admin documents error:", error.message);
    res.status(500).json({ message: "Could not load document templates" });
  }
};

// POST /api/admin/documents
export const createDocument = async (req, res) => {
  try {
    const result = documentCreateSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    const data = stripUndefined(result.data);
    const document = await DocumentTemplate.create({
      ...data,
      slug: await uniqueSlug(data.title),
      createdBy: req.user._id,
    });

    await audit(req, { action: "template.create", targetType: "template", targetId: document._id, summary: `Added template "${document.title}"` });
    res.status(201).json({ document });
  } catch (error) {
    // 11000 = duplicate key. Two admins saving the same title at once can cause it.
    if (error.code === 11000) {
      return res.status(409).json({ message: "A template with that name already exists" });
    }
    console.error("Create document error:", error.message);
    res.status(500).json({ message: "Could not save the template" });
  }
};

// PUT /api/admin/documents/:id  (send only the fields that changed)
export const updateDocument = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid template id" });
    }
    const result = documentUpdateSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    const data = stripUndefined(result.data);
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    const existing = await DocumentTemplate.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: "Template not found" });

    // $set changes ONLY the listed fields and leaves every other field alone
    const document = await DocumentTemplate.findByIdAndUpdate(
      req.params.id,
      { $set: data },
      { returnDocument: "after", runValidators: true }
    );

    // If the file changed, remove the previous local upload when nothing else uses it.
    if (data.fileUrl !== undefined && data.fileUrl !== existing.fileUrl) {
      await deleteUploadIfUnused(existing.fileUrl);
    }

    await audit(req, { action: "template.update", targetType: "template", targetId: document._id, summary: `Edited template "${document.title}"`, details: { changed: changedFields(data), isActive: data.isActive } });
    res.json({ document });
  } catch (error) {
    console.error("Update document error:", error.message);
    res.status(500).json({ message: "Could not update the template" });
  }
};

// DELETE /api/admin/documents/:id
export const deleteDocument = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid template id" });
    }
    const document = await DocumentTemplate.findByIdAndDelete(req.params.id);
    if (!document) return res.status(404).json({ message: "Template not found" });

    await deleteUploadIfUnused(document.fileUrl);
    await audit(req, { action: "template.delete", targetType: "template", targetId: document._id, summary: `Deleted template "${document.title}"` });
    res.json({ message: "Template deleted" });
  } catch (error) {
    console.error("Delete document error:", error.message);
    res.status(500).json({ message: "Could not delete the template" });
  }
};

// ---------- PUBLIC handler (no login needed, active templates only) ----------

// GET /api/documents?category=&documentType=&purpose=
export const listPublicDocuments = async (req, res) => {
  try {
    const category = text(req.query.category);
    const documentType = text(req.query.documentType);
    const purpose = text(req.query.purpose);

    const filter = { isActive: true };
    if (category) filter.category = category;
    if (DOCUMENT_TYPES.includes(documentType)) filter.documentType = documentType;
    if (DOCUMENT_PURPOSES.includes(purpose)) filter.purpose = purpose;

    const documents = await DocumentTemplate.find(filter)
      .sort({ isFeatured: -1, order: 1, createdAt: -1 })
      .select(
        "title slug description category documentType purpose versionLabel guidelines isFeatured fileUrl fileName fileSize fileType updatedAt"
      );

    res.json({ documents });
  } catch (error) {
    console.error("Public documents error:", error.message);
    res.status(500).json({ message: "Could not load document templates" });
  }
};
