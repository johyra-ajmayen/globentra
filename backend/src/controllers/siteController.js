import mongoose from "mongoose";
import SiteInfo, { PUBLIC_SITE_FIELDS, isSiteInfoComplete } from "../models/siteInfo.js";
import ContactMessage, { CONTACT_STATUSES } from "../models/contactMessage.js";
import { contactMessageSchema, contactStatusSchema, siteInfoSchema } from "../validators/siteValidators.js";
import { audit, changedFields } from "../utils/audit.js";
import { notifyAdmins } from "../utils/notify.js";
import { normalizeLanguage } from "../utils/messages.js";
import { FIXED_HOLIDAYS, WEEKLY_DAYS_OFF, clearHolidayCache } from "../utils/workingDays.js";

// Site & contact info, and the Contact page's messages (Module 31).

const firstIssue = (result) => result.error.issues[0].message;
const publicView = (doc) => {
  const info = Object.fromEntries(PUBLIC_SITE_FIELDS.map((field) => [field, doc?.[field] || ""]));
  return { info, complete: isSiteInfoComplete(info), updatedAt: doc?.updatedAt || null };
};

// The business calendar for the reply target (admin only): the holidays an admin added, sorted,
// and the built-in rules, so the page can show them.
const calendarView = (doc) => ({
  holidays: [...(doc?.holidays || [])].sort((a, b) => a.date.localeCompare(b.date)),
  calendar: { weeklyDaysOff: WEEKLY_DAYS_OFF, fixedHolidays: FIXED_HOLIDAYS },
});

// ---------- GET /api/site-info (public) ----------
export const getSiteInfo = async (req, res) => {
  try {
    const doc = await SiteInfo.findOne({ key: "main" }).lean();
    res.set("Cache-Control", "public, max-age=300"); // the footer asks on every page
    res.json(publicView(doc));
  } catch (error) {
    console.error("Site info error:", error.message);
    res.status(500).json({ message: "Could not load the contact details" });
  }
};

// ---------- GET /api/admin/site-info ----------
export const getAdminSiteInfo = async (req, res) => {
  try {
    const doc = await SiteInfo.findOne({ key: "main" }).lean();
    res.json({ ...publicView(doc), ...calendarView(doc) });
  } catch (error) {
    console.error("Admin site info error:", error.message);
    res.status(500).json({ message: "Could not load the contact details" });
  }
};

// ---------- PUT /api/admin/site-info ----------
export const updateSiteInfo = async (req, res) => {
  try {
    const parsed = siteInfoSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const doc = await SiteInfo.findOneAndUpdate(
      { key: "main" },
      { $set: { ...parsed.data, updatedBy: req.user._id } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    ).lean();
    clearHolidayCache();
    await audit(req, { action: "site.update", targetType: "site", targetId: "main", summary: "Updated site & contact info", details: { changed: changedFields(parsed.data) } });
    res.json({ message: "Contact details saved.", ...publicView(doc), ...calendarView(doc) });
  } catch (error) {
    console.error("Update site info error:", error.message);
    res.status(500).json({ message: "Could not save the contact details" });
  }
};

// ---------- POST /api/contact (public) ----------
export const sendContactMessage = async (req, res) => {
  try {
    const parsed = contactMessageSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const { website, ...fields } = parsed.data;
    const thanks = { message: "Thank you. Your message has reached our team, and we will reply by email." };
    // The hidden trap field was filled in: a bot. Answer as usual, but keep nothing.
    if (website) return res.status(201).json(thanks);

    const saved = await ContactMessage.create({ ...fields, language: normalizeLanguage(req.body?.language) });
    await notifyAdmins({
      type: "contact-message",
      title: (t) => t("admin.contact.title", { name: saved.name }),
      message: saved.subject,
      emailMessage: (t) => t("admin.email.contact"),
      link: "/admin/messages",
    }, { email: true });
    res.status(201).json(thanks);
  } catch (error) {
    console.error("Contact message error:", error.message);
    res.status(500).json({ message: "Your message could not be sent. Please try again in a moment." });
  }
};

// ---------- GET /api/admin/messages?status=new|handled&page= ----------
export const listContactMessages = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 20;
    const filter = CONTACT_STATUSES.includes(req.query.status) ? { status: req.query.status } : {};
    const [messages, total, newCount, handledCount] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("handledBy", "fullName").lean(),
      ContactMessage.countDocuments(filter),
      ContactMessage.countDocuments({ status: "new" }),
      ContactMessage.countDocuments({ status: "handled" }),
    ]);
    res.json({ messages, total, page, pages: Math.max(1, Math.ceil(total / limit)), counts: { new: newCount, handled: handledCount } });
  } catch (error) {
    console.error("List contact messages error:", error.message);
    res.status(500).json({ message: "Could not load the messages" });
  }
};

// ---------- PATCH /api/admin/messages/:id   body: { status } ----------
export const updateContactMessage = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid message id" });
    const parsed = contactStatusSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const handled = parsed.data.status === "handled";
    const message = await ContactMessage.findByIdAndUpdate(
      req.params.id,
      { $set: { status: parsed.data.status, handledAt: handled ? new Date() : null, handledBy: handled ? req.user._id : null } },
      { returnDocument: "after" }
    ).populate("handledBy", "fullName");
    if (!message) return res.status(404).json({ message: "Message not found" });
    await audit(req, { action: handled ? "contact.handled" : "contact.reopened", targetType: "contact", targetId: message._id, summary: handled ? "Marked a contact message as handled" : "Reopened a contact message" }); // no personal content in the log
    res.json({ message });
  } catch (error) {
    console.error("Update contact message error:", error.message);
    res.status(500).json({ message: "Could not update the message" });
  }
};

// ---------- DELETE /api/admin/messages/:id ----------
export const deleteContactMessage = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid message id" });
    const message = await ContactMessage.findByIdAndDelete(req.params.id);
    if (!message) return res.status(404).json({ message: "Message not found" });
    await audit(req, { action: "contact.delete", targetType: "contact", targetId: message._id, summary: "Deleted a contact message" });
    res.json({ message: "Message deleted." });
  } catch (error) {
    console.error("Delete contact message error:", error.message);
    res.status(500).json({ message: "Could not delete the message" });
  }
};
