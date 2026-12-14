import ServiceInterest, { INTEREST_STATUSES, SERVICE_KINDS } from "../models/serviceInterest.js";
import ServiceOption from "../models/serviceOption.js";
import { interestStatusSchema, serviceInterestSchema, serviceOptionSchema, serviceOptionUpdateSchema } from "../validators/serviceValidators.js";
import { normalizeLanguage, translator } from "../utils/messages.js";
import { notifyAdmins } from "../utils/notify.js";
import { sendEmail } from "../utils/email.js";
import { audit } from "../utils/audit.js";

// ============================================================================
// Services beyond study abroad (Phase 6): the public "ask for free help" form, and
// Admin -> Service requests (its API paths still say "waitlist", from when the services were
// upcoming).
// ============================================================================

const firstIssue = (result) => result.error.issues[0].message;
// The service's name in an admin notification, in the admin's language.
const SERVICE_NAMES = {
  en: { medical: "medical treatment", travel: "travel", jobs: "overseas jobs", academic: "academic careers", relocation: "relocation" },
  bn: { medical: "চিকিৎসা", travel: "ভ্রমণ", jobs: "বিদেশে চাকরি", academic: "একাডেমিক ক্যারিয়ার", relocation: "স্থানান্তর" },
};

const THANKS = { message: "Thank you! We've received your request and will reply within 2 working days." };

// ---------- POST /api/services/interest (public): ask for free help with a service ----------
export const requestService = async (req, res) => {
  try {
    const parsed = serviceInterestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const { website, ...fields } = parsed.data;
    // The hidden trap field was filled in: a bot. Answer as usual, but keep nothing.
    if (website) return res.status(201).json(THANKS);

    // Asking again updates the request (one entry per email and service) and it needs a reply again.
    const language = normalizeLanguage(req.body?.language);
    const saved = await ServiceInterest.findOneAndUpdate(
      { service: fields.service, email: fields.email },
      { ...fields, language, status: "new", contactedAt: null, contactedBy: null },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    );
    await notifyAdmins({
      type: "service-interest",
      title: (t, lang) => t("admin.serviceInterest.title", { name: saved.name, service: (SERVICE_NAMES[lang] || SERVICE_NAMES.en)[saved.service] }),
      message: `${saved.option ? `${saved.option} · ` : ""}${saved.country ? `${saved.country} · ` : ""}${saved.message.slice(0, 120)}`,
      link: `/admin/service-waitlist?service=${saved.service}`,
    });

    // A short confirmation by email. It repeats nothing the person typed (not even the name), so
    // the form cannot be used to send someone else a message.
    try {
      const t = translator(language);
      const service = (SERVICE_NAMES[language] || SERVICE_NAMES.en)[saved.service];
      await sendEmail({
        to: saved.email,
        lang: language,
        tag: "service-request",
        subject: t("service.request.subject", { service }),
        text: t("service.request.body", { service, contact: t(`service.contact.${saved.contactBy}`) }),
      });
    } catch (error) {
      console.error("Service request email error:", error.message); // the request itself is saved
    }
    res.status(201).json(THANKS);
  } catch (error) {
    if (error?.code === 11000) return res.status(201).json(THANKS); // the same request sent twice at once
    console.error("Service request error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again in a moment." });
  }
};

// ---------- GET /api/admin/service-waitlist?service=&status=&page= ----------
export const adminListWaitlist = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 25;
    const filter = {};
    if (SERVICE_KINDS.includes(req.query.service)) filter.service = req.query.service;
    if (INTEREST_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    const [entries, total, byService] = await Promise.all([
      ServiceInterest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate("contactedBy", "fullName").lean(),
      ServiceInterest.countDocuments(filter),
      ServiceInterest.aggregate([{ $group: { _id: "$service", total: { $sum: 1 }, new: { $sum: { $cond: [{ $eq: ["$status", "new"] }, 1, 0] } } } }]),
    ]);
    const counts = Object.fromEntries(SERVICE_KINDS.map((s) => [s, { total: 0, new: 0 }]));
    for (const row of byService) counts[row._id] = { total: row.total, new: row.new };
    res.json({ entries, total, page, pages: Math.max(1, Math.ceil(total / limit)), counts });
  } catch (error) {
    console.error("List service waitlist error:", error.message);
    res.status(500).json({ message: "Could not load the waitlist" });
  }
};

// ---------- PATCH /api/admin/service-waitlist/:id  { status: "new" | "contacted" } ----------
export const adminUpdateInterest = async (req, res) => {
  try {
    const parsed = interestStatusSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: "Status must be new or contacted" });
    const contacted = parsed.data.status === "contacted";
    const entry = await ServiceInterest.findByIdAndUpdate(
      req.params.id,
      { status: parsed.data.status, contactedAt: contacted ? new Date() : null, contactedBy: contacted ? req.user._id : null },
      { new: true }
    ).populate("contactedBy", "fullName");
    if (!entry) return res.status(404).json({ message: "Entry not found" });
    await audit(req, {
      action: contacted ? "service-interest.contacted" : "service-interest.reopened",
      targetType: "service-interest", targetId: entry._id,
      summary: contacted ? `Marked a ${entry.service} waitlist entry as contacted` : `Marked a ${entry.service} waitlist entry as not contacted`,
    }); // no personal details in the log
    res.json({ entry });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Entry not found" });
    console.error("Update service waitlist error:", error.message);
    res.status(500).json({ message: "Could not update the entry" });
  }
};

// ---------- DELETE /api/admin/service-waitlist/:id ----------
export const adminDeleteInterest = async (req, res) => {
  try {
    const entry = await ServiceInterest.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found" });
    await audit(req, { action: "service-interest.deleted", targetType: "service-interest", targetId: entry._id, summary: `Deleted a ${entry.service} waitlist entry` });
    res.json({ message: "Deleted" });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Entry not found" });
    console.error("Delete service waitlist error:", error.message);
    res.status(500).json({ message: "Could not delete the entry" });
  }
};

// ============================================================================
// Options of a service (listings such as "Knee replacement in Chennai"): the public list and
// Admin -> Service options.
// ============================================================================

// What visitors see of an option (no admin fields).
const PUBLIC_OPTION_FIELDS = "service title country city summary includes costFrom costTo costNote duration tag bn";

// ---------- GET /api/services/options?service=medical (public) ----------
export const listOptions = async (req, res) => {
  try {
    if (!SERVICE_KINDS.includes(req.query.service)) return res.status(400).json({ message: "Choose a service." });
    const options = await ServiceOption.find({ service: req.query.service, status: "published" })
      .sort({ sortOrder: 1, createdAt: 1 }).select(PUBLIC_OPTION_FIELDS).lean();
    res.json({ options });
  } catch (error) {
    console.error("List service options error:", error.message);
    res.status(500).json({ message: "Could not load the options" });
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
