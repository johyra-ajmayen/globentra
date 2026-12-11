import ServiceInterest, { INTEREST_STATUSES, SERVICE_KINDS } from "../models/serviceInterest.js";
import { interestStatusSchema, serviceInterestSchema } from "../validators/serviceValidators.js";
import { normalizeLanguage } from "../utils/messages.js";
import { notifyAdmins } from "../utils/notify.js";
import { audit } from "../utils/audit.js";

// ============================================================================
// Upcoming services (Phase 6): the public waitlist form, and Admin -> Service waitlist.
// ============================================================================

const firstIssue = (result) => result.error.issues[0].message;
// The service's name in an admin notification, in the admin's language.
const SERVICE_NAMES = {
  en: { medical: "medical treatment", travel: "travel", jobs: "overseas jobs", academic: "academic careers", relocation: "relocation" },
  bn: { medical: "চিকিৎসা", travel: "ভ্রমণ", jobs: "বিদেশে চাকরি", academic: "একাডেমিক ক্যারিয়ার", relocation: "স্থানান্তর" },
};

// ---------- POST /api/services/interest (public) ----------
export const joinWaitlist = async (req, res) => {
  try {
    const parsed = serviceInterestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const { website, ...fields } = parsed.data;
    const thanks = { message: "You're on the list. We'll email you when this service opens." };
    // The hidden trap field was filled in: a bot. Answer as usual, but keep nothing.
    if (website) return res.status(201).json(thanks);

    // Joining again updates the details (one entry per email and service).
    const existing = await ServiceInterest.findOne({ service: fields.service, email: fields.email }).select("_id").lean();
    const saved = await ServiceInterest.findOneAndUpdate(
      { service: fields.service, email: fields.email },
      { ...fields, language: normalizeLanguage(req.body?.language) },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    );
    if (!existing) {
      await notifyAdmins({
        type: "service-interest",
        title: (t, lang) => t("admin.serviceInterest.title", { name: saved.name, service: (SERVICE_NAMES[lang] || SERVICE_NAMES.en)[saved.service] }),
        message: saved.country ? `${saved.country}${saved.message ? ` · ${saved.message.slice(0, 120)}` : ""}` : saved.message.slice(0, 120),
        link: `/admin/service-waitlist?service=${saved.service}`,
      });
    }
    res.status(201).json(thanks);
  } catch (error) {
    if (error?.code === 11000) return res.status(201).json({ message: "You're on the list. We'll email you when this service opens." });
    console.error("Service waitlist error:", error.message);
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
