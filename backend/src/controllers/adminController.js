import mongoose from "mongoose";
import { enquiryStats } from "./enquiryController.js";
import User from "../models/user.js";
import ServiceInterest, { SERVICE_KINDS } from "../models/serviceInterest.js";
import { z } from "zod";
import Opportunity from "../models/opportunity.js";
import Category from "../models/category.js";
import DocumentTemplate from "../models/documentTemplate.js";
import DocumentRequest from "../models/documentRequest.js";
import Order from "../models/order.js";
import Application, { APPLICATION_STATUSES } from "../models/application.js";
import { slugify, stripUndefined, text } from "../utils/requestHelpers.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { devInboxEnabled, emailProvider, getMockOutbox, getRecentDeliveries, isMockEmail, REAL_EMAIL_PROVIDERS, retiredEmailProvider, sendEmail, senderEmail, senderName } from "../utils/email.js";
import { getMockSmsOutbox, smsDevInboxEnabled, smsProvider } from "../utils/sms.js";
import { categoryCreateSchema, categoryUpdateSchema } from "../validators/categoryValidators.js";
import { audit, changedFields } from "../utils/audit.js";
import AuditLog, { AUDIT_TARGETS } from "../models/auditLog.js";
import { LINK_PROBLEMS } from "../utils/opportunityFilter.js";
import JobRun from "../models/jobRun.js";
import { archiveAfterDays } from "../utils/dailyCheck.js";
import { getStorageUsage } from "../utils/storageUsage.js";

// An empty icon means "keep the current one / use the default", so it is not saved.
const withoutEmptyIcon = (data) => {
  if (data.icon === "") delete data.icon;
  return data;
};

// ---------- Admin insights (Module 13) ----------
// Business and engagement numbers for the admin dashboard. All are TOTALS across everyone:
// no individual user's applications, payments or documents are exposed here.
const DAY = 24 * 60 * 60 * 1000;
const countBy = (rows, keys) => Object.fromEntries(keys.map((k) => [k, rows.find((r) => r._id === k)?.count || 0]));

async function getInsights(now) {
  const days30 = new Date(now.getTime() - 30 * DAY);
  const days90 = new Date(now.getTime() - 90 * DAY);

  const [
    verifiedApplicants, orderStatus, revenueAll, revenue30, requestStatus, completion, applicationStatus,
    linkProblems, linksUnchecked,
  ] = await Promise.all([
    User.countDocuments({ role: "applicant", emailVerified: true }),
    Order.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    // Money actually kept: paid orders (refunded ones are not "paid" any more), per currency.
    Order.aggregate([{ $match: { status: "paid" } }, { $group: { _id: "$currency", amount: { $sum: "$amount" } } }]),
    Order.aggregate([{ $match: { status: "paid", paidAt: { $gte: days30 } } }, { $group: { _id: "$currency", amount: { $sum: "$amount" } } }]),
    DocumentRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    // Average time from submission to completion, for requests completed in the last 90 days.
    // (reviewedAt is the time of the latest review save, which for completed requests is when it was finished.)
    DocumentRequest.aggregate([
      { $match: { status: "completed", reviewedAt: { $gte: days90 } } },
      { $group: { _id: null, count: { $sum: 1 }, avgMs: { $avg: { $subtract: ["$reviewedAt", "$createdAt"] } } } },
    ]),
    Application.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    // Official links (Module 21), ignoring archived entries
    Opportunity.countDocuments({ status: { $ne: "archived" }, "linkCheck.status": { $in: LINK_PROBLEMS } }),
    Opportunity.countDocuments({ status: { $ne: "archived" }, "linkCheck.status": { $exists: false } }),
  ]);

  const apps = countBy(applicationStatus, APPLICATION_STATUSES);
  const completed = completion[0];
  const money = (rows) => rows.map((r) => ({ currency: r._id, amount: r.amount })).sort((a, b) => a.currency.localeCompare(b.currency));

  return {
    verifiedApplicants,
    business: {
      testMode: process.env.SSLCOMMERZ_LIVE !== "true", // SSLCommerz test store: no real money
      revenue: money(revenueAll),
      revenueLast30Days: money(revenue30),
      orders: countBy(orderStatus, ["pending", "paid", "failed", "cancelled", "refunded"]),
    },
    reviews: {
      ...countBy(requestStatus, ["pending", "in-review", "needs-info", "completed"]),
      completedLast90Days: completed?.count || 0,
      // Rounded to one decimal; null when nothing was completed recently (shown as "—").
      avgDaysToComplete: completed ? Math.round((completed.avgMs / DAY) * 10) / 10 : null,
    },
    applications: {
      total: Object.values(apps).reduce((sum, n) => sum + n, 0),
      byStatus: apps,
      inProgress: apps.planning + apps.preparing,
      awaitingDecision: apps.submitted + apps.interview,
      offers: apps.offer,
    },
    links: { problems: linkProblems, unchecked: linksUnchecked },
  };
}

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

    const insights = await getInsights(now);
    const enquiries = await enquiryStats(now); // service enquiries (cases) for the six services
    // Feature 3: when the automatic daily check last ran, and what it did (counts only).
    const dailyCheck = await JobRun.findOne({ name: "daily-check" }).select("lastRunAt lastResult -_id").lean();
    // Phase 4: how full the database is (free plan: 512 MB for records and files together).
    const storage = await getStorageUsage();

    res.json({
      stats: {
        ...insights,
        dailyCheck: dailyCheck ? { ...dailyCheck, archiveAfterDays: archiveAfterDays() } : null,
        storage,
        totalUsers, applicants, admins, inactive, newThisWeek,
        opportunities: { total: oppTotal, published, draft, archived, scholarships },
        byType: byType.map((t) => ({ type: t._id, count: t.count })),
        recentOpportunities,
        closingSoon,
        enquiries,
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

const staffAccessSchema = z.object({
  staff: z.boolean(),
  services: z.array(z.enum(SERVICE_KINDS, { error: "Choose services from the list" })).max(SERVICE_KINDS.length).optional(),
}).strict().refine((v) => !v.staff || (v.services && v.services.length > 0), "Choose at least one service for a staff member");

// GET /api/admin/users?search=ali&page=1  -> user list with search and pages
export const getUsers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 10;
    // text() ignores anything that is not plain text (e.g. ?search[]=a would crash .trim() before)
    const search = text(req.query.search);

    const pattern = { $regex: escapeRegex(search), $options: "i" };
    const filter = search ? { $or: [{ fullName: pattern }, { email: pattern }] } : {};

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

    await audit(req, { action: user.isActive ? "user.activate" : "user.deactivate", targetType: "user", targetId: user._id, summary: `${user.isActive ? "Activated" : "Deactivated"} the account of ${user.email}`, details: { isActive: user.isActive } });
    res.json({ user });
  } catch (error) {
    console.error("Status error:", error.message);
    res.status(500).json({ message: "Could not update the user" });
  }
};

// PATCH /api/admin/users/:id/staff  { staff: true, services: ["medical"] } or { staff: false }
// Makes a customer account a staff account that sees ONLY the enquiries of those services (and
// nothing else in the admin area), changes the services, or makes it a customer account again.
// Admin accounts are not changed here. Staff need two-step sign-in before the team area opens.
export const setStaffAccess = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid user id" });
    const parsed = staffAccessSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.role === "admin") return res.status(400).json({ message: "Admin accounts already see every service" });

    const { staff, services = [] } = parsed.data;
    const before = user.role === "staff" ? [...(user.staffServices || [])] : null;
    if (staff) {
      user.role = "staff";
      user.staffServices = [...new Set(services)];
      // Cases of services they no longer handle go back to "not assigned".
      await ServiceInterest.updateMany({ assignedTo: user._id, service: { $nin: user.staffServices } }, { $set: { assignedTo: null } });
    } else {
      user.role = "applicant";
      user.staffServices = undefined;
      // Cases they were handling go back to "not assigned", so nobody waits on them.
      await ServiceInterest.updateMany({ assignedTo: user._id }, { $set: { assignedTo: null } });
    }
    await user.save();
    await audit(req, {
      action: staff ? "user.staff" : "user.staff.remove", targetType: "user", targetId: user._id,
      summary: staff ? `Made ${user.email} staff for: ${user.staffServices.join(", ")}` : `Made ${user.email} a customer account again`,
      details: { before, after: staff ? user.staffServices : null },
    });
    res.json({ user });
  } catch (error) {
    console.error("Staff access error:", error.message);
    res.status(500).json({ message: "Could not update the user" });
  }
};

// ---------- CATEGORY MANAGEMENT ----------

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
    const result = categoryCreateSchema.safeParse(req.body ?? {});
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }
    const data = withoutEmptyIcon(stripUndefined(result.data));

    const slug = slugify(data.name);
    if (await Category.findOne({ slug })) {
      return res.status(409).json({ message: "A category with that name already exists" });
    }
    // Same defaults the admin form has always used for a new category.
    const category = await Category.create({ icon: "graduation-cap", order: 99, ...data, slug });
    await audit(req, { action: "category.create", targetType: "category", targetId: category._id, summary: `Created category "${category.name}"`, details: { kind: category.kind } });
    res.status(201).json({ category });
  } catch (error) {
    // 11000 = duplicate slug: two admins created the same name at the same moment.
    if (error.code === 11000) {
      return res.status(409).json({ message: "A category with that name already exists" });
    }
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
    const result = categoryUpdateSchema.safeParse(req.body ?? {});
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }
    const data = withoutEmptyIcon(stripUndefined(result.data));

    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: "Category not found" });

    // The slug is NOT changed, so existing links keep working even if the name changes.
    category.set(data);
    await category.save();
    await audit(req, { action: "category.update", targetType: "category", targetId: category._id, summary: `Edited category "${category.name}"`, details: { changed: changedFields(data) } });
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
    await audit(req, { action: "category.delete", targetType: "category", targetId: category._id, summary: `Deleted category "${category.name}"` });
    res.json({ message: "Category deleted" });
  } catch (error) {
    console.error("Delete category error:", error.message);
    res.status(500).json({ message: "Could not delete the category" });
  }
};
// ---------- DEV INBOX (mock email mode only) ----------

// GET /api/admin/dev/emails -> the emails the mock provider "sent" (newest first).
// They contain working reset links, so this exists ONLY in mock mode and never in production.
export const listDevEmails = (req, res) => {
  if (!devInboxEnabled()) {
    return res.status(404).json({ message: "The developer inbox is only available in mock email mode (not in production)." });
  }
  res.json({ emails: getMockOutbox(), mode: emailProvider() });
};

// GET /api/admin/dev/sms -> the text messages the mock SMS provider "sent" (admin phone codes).
// Same rule as the email inbox: they contain working codes, so never in production.
export const listDevSms = (req, res) => {
  if (!smsDevInboxEnabled()) {
    return res.status(404).json({ message: "The SMS test inbox is only available in mock SMS mode (not in production)." });
  }
  res.json({ messages: getMockSmsOutbox(), mode: smsProvider() });
};

// ---------- EMAIL (Module 32) ----------

// GET /api/admin/email/status: how emails leave the server (never the Gmail secrets).
export const getEmailStatus = (req, res) => {
  const provider = emailProvider();
  const real = Boolean(REAL_EMAIL_PROVIDERS[provider]);
  const retired = retiredEmailProvider();
  res.json({
    provider,
    providerName: REAL_EMAIL_PROVIDERS[provider] || null, // "Gmail"
    real,
    from: real ? { name: senderName(), email: senderEmail() } : null,
    dailyLimit: provider === "gmail" ? 500 : null, // about 500 a day on a personal Gmail account
    // The real emails sent since the server last started: to, subject, type, time, accepted or the reason.
    recent: real ? getRecentDeliveries() : [],
    // A setting from before Gmail (EMAIL_PROVIDER=brevo or mailjet): nothing is being sent.
    retiredProvider: retired,
    devInbox: devInboxEnabled(),
    smsInbox: smsDevInboxEnabled(), // admin phone codes (utils/sms.js)
    adminEmail: req.user.email,
  });
};

// POST /api/admin/email/test: sends a short test email to the signed-in admin, so the email
// service setup can be checked from the dashboard. The service's reason is shown if it refuses.
export const sendTestEmail = async (req, res) => {
  try {
    await sendEmail({
      to: req.user.email,
      toName: req.user.fullName,
      tag: "test",
      subject: "GLOBENTRA test email",
      text: `Hello ${req.user.fullName},

This is a test email from GLOBENTRA. If you can read it, emails are working.

Sent ${new Date().toUTCString()} using ${REAL_EMAIL_PROVIDERS[emailProvider()] || "test mode"}.`,
    });
    res.json({
      message: isMockEmail()
        ? "Test email created. No email service is connected yet, so it was not sent: you can read it in the list below."
        : `Test email sent to ${req.user.email}. Check that inbox (and the spam folder).`,
    });
  } catch (error) {
    console.error("Test email error:", error.message);
    res.status(502).json({ message: `The test email could not be sent. ${error.message}` });
  }
};

// ---------- ACTIVITY LOG (Module 16) ----------

// GET /api/admin/activity?targetType=&actor=&page=   (read-only: entries are never edited or deleted)
export const listActivity = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = 25;
    const targetType = text(req.query.targetType);
    const actor = text(req.query.actor);

    const filter = {};
    if (AUDIT_TARGETS.includes(targetType)) filter.targetType = targetType;
    if (actor) {
      const pattern = { $regex: escapeRegex(actor), $options: "i" };
      filter.$or = [{ actorName: pattern }, { actorEmail: pattern }];
    }

    const [entries, total] = await Promise.all([
      AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit),
      AuditLog.countDocuments(filter),
    ]);
    res.json({ entries, total, page, pages: Math.ceil(total / limit) || 1, targetTypes: AUDIT_TARGETS });
  } catch (error) {
    console.error("Activity log error:", error.message);
    res.status(500).json({ message: "Could not load the activity log" });
  }
};
