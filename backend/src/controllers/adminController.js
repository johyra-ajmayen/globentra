import mongoose from "mongoose";
import User from "../models/user.js";
import Opportunity from "../models/opportunity.js";
import Category, { CATEGORY_KINDS } from "../models/category.js";
import DocumentTemplate from "../models/documentTemplate.js";
import DocumentRequest from "../models/documentRequest.js";

// GET /api/admin/stats  -> real numbers for the dashboard (users + opportunities)
export const getStats = async (req, res) => {
  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Promise.all runs every count at the same time (faster than one by one).
    const now = new Date();
    const in30Days = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    // The fields the dashboard actually renders. Keeping the projection small
    // means the dashboard never downloads long descriptions it will not show.
    const SUMMARY_FIELDS = "title type status image country deadline updatedAt createdAt";

    const [
      totalUsers, applicants, admins, inactive, newThisWeek,
      oppTotal, published, draft, archived, scholarships, byType,
      recentOpportunities, closingSoon,
      docTemplatesTotal, docTemplatesActive, docRequestsTotal, docRequestsPending, docRequestsInReview,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "applicant" }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ createdAt: { $gte: weekAgo } }),
      Opportunity.countDocuments(),
      Opportunity.countDocuments({ status: "published" }),
      Opportunity.countDocuments({ status: "draft" }),
      Opportunity.countDocuments({ status: "archived" }),
      Opportunity.countDocuments({ type: "scholarship" }),
      Opportunity.aggregate([{ $group: { _id: "$type", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      // Most recently edited records, whatever their status, so an admin sees work in progress.
      Opportunity.find().sort({ updatedAt: -1 }).limit(5).select(SUMMARY_FIELDS).lean(),
      // Published records whose deadline falls in the next 30 days.
      Opportunity.find({ status: "published", deadline: { $gte: now, $lte: in30Days } })
        .sort({ deadline: 1 })
        .limit(5)
        .select(SUMMARY_FIELDS)
        .lean(),
      DocumentTemplate.countDocuments(),
      DocumentTemplate.countDocuments({ isActive: true }),
      DocumentRequest.countDocuments(),
      DocumentRequest.countDocuments({ status: "pending" }),
      DocumentRequest.countDocuments({ status: "in-review" }),
    ]);

    res.json({
      stats: {
        totalUsers, applicants, admins, inactive, newThisWeek,
        opportunities: { total: oppTotal, published, draft, archived, scholarships },
        byType: byType.map((t) => ({ type: t._id, count: t.count })),
        recentOpportunities,
        closingSoon,
        documents: {
          templatesTotal: docTemplatesTotal,
          templatesActive: docTemplatesActive,
          requestsTotal: docRequestsTotal,
          requestsPending: docRequestsPending,
          requestsInReview: docRequestsInReview,
        },
      },
    });
  } catch (error) {
    console.error("Stats error:", error.message);
    res.status(500).json({ message: "Could not load statistics" });
  }
};

// GET /api/admin/users?search=ali&page=1  -> user list with search and pages
export const getUsers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 10;
    const search = (req.query.search || "").trim();

    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const filter = search
      ? { $or: [{ fullName: { $regex: safe, $options: "i" } }, { email: { $regex: safe, $options: "i" } }] }
      : {};

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      User.countDocuments(filter),
    ]);

    res.json({ users, total, page, pages: Math.ceil(total / limit) || 1 });
  } catch (error) {
    console.error("Users error:", error.message);
    res.status(500).json({ message: "Could not load users" });
  }
};

// PATCH /api/admin/users/:id/status  -> activate or deactivate an account
export const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    if (id === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot deactivate your own account" });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.isActive = !user.isActive;
    await user.save();

    res.json({ user });
  } catch (error) {
    console.error("Status error:", error.message);
    res.status(500).json({ message: "Could not update the user" });
  }
};

// ---------- CATEGORY MANAGEMENT ----------

const slugify = (value) =>
  value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// GET /api/admin/categories -> every category with how many opportunities use it
export const listCategories = async (req, res) => {
  try {
    const [categories, counts] = await Promise.all([
      Category.find().sort({ kind: 1, order: 1, name: 1 }).lean(),
      Opportunity.aggregate([
        { $match: { status: { $ne: "archived" } } },
        { $unwind: "$categories" },
        { $group: { _id: "$categories", count: { $sum: 1 } } },
      ]),
    ]);
    const countBySlug = Object.fromEntries(counts.map((c) => [c._id, c.count]));
    res.json({ categories: categories.map((c) => ({ ...c, count: countBySlug[c.slug] || 0 })) });
  } catch (error) {
    console.error("List categories error:", error.message);
    res.status(500).json({ message: "Could not load categories" });
  }
};

// POST /api/admin/categories
export const createCategory = async (req, res) => {
  try {
    const { name, kind = "category", description = "", icon = "graduation-cap", order = 99, filterValue = "" } = req.body;
    if (!name || name.trim().length < 2) {
      return res.status(400).json({ message: "Name must be at least 2 characters" });
    }
    if (!CATEGORY_KINDS.includes(kind)) {
      return res.status(400).json({
        message: `Invalid category kind. Choose one of: ${CATEGORY_KINDS.join(", ")}`,
      });
    }
    const slug = slugify(name);
    if (!slug) return res.status(400).json({ message: "Name must contain letters or numbers" });
    if (await Category.findOne({ slug })) {
      return res.status(409).json({ message: "A category with that name already exists" });
    }
    const category = await Category.create({
      slug, name: name.trim(), kind, description, icon, order: Number(order) || 99, filterValue,
    });
    res.status(201).json({ category });
  } catch (error) {
    console.error("Create category error:", error.message);
    res.status(500).json({ message: "Could not create the category" });
  }
};

// PUT /api/admin/categories/:id  (slug is kept stable so existing links keep working)
export const updateCategory = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid category id" });
    }
    const { name, kind, description, icon, order, filterValue } = req.body;
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found" });

    if (name && name.trim().length >= 2) category.name = name.trim();
    if (kind !== undefined) {
      if (!CATEGORY_KINDS.includes(kind)) {
        return res.status(400).json({
          message: `Invalid category kind. Choose one of: ${CATEGORY_KINDS.join(", ")}`,
        });
      }
      category.kind = kind;
    }
    if (description !== undefined) category.description = description;
    if (icon) category.icon = icon;
    if (order !== undefined) category.order = Number(order) || 0;
    if (filterValue !== undefined) category.filterValue = filterValue;

    await category.save();
    res.json({ category });
  } catch (error) {
    console.error("Update category error:", error.message);
    res.status(500).json({ message: "Could not update the category" });
  }
};

// DELETE /api/admin/categories/:id  (blocked while opportunities still use it)
export const deleteCategory = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid category id" });
    }
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found" });

    const inUse = await Opportunity.countDocuments({ categories: category.slug });
    if (inUse > 0) {
      return res.status(409).json({ message: `This category is used by ${inUse} opportunity(ies). Reassign them first.` });
    }
    await category.deleteOne();
    res.json({ message: "Category deleted" });
  } catch (error) {
    console.error("Delete category error:", error.message);
    res.status(500).json({ message: "Could not delete the category" });
  }
};