import mongoose from "mongoose";
import Opportunity from "../models/opportunity.js";
import { linkChecker } from "../utils/linkCheck.js";
import { audit } from "../utils/audit.js";

// ============================================================================
// Official-link health check, admin side (Module 21). The safety rules for visiting links
// live in utils/linkCheck.js. Results are stored on the opportunity (linkCheck) without
// changing its "last updated" date, because checking a link is not editing the entry.
// ============================================================================

export const BATCH_SIZE = 12;            // links per "Check links" press (keeps the request short)
const CONCURRENCY = 4;                   // links visited at the same time
const RECHECK_AFTER = 24 * 60 * 60 * 1000; // a link checked in the last day is not checked again by the batch

const STATUS_WORDS = { ok: "works", moved: "has moved", unsure: "could not be confirmed", broken: "is broken", blocked: "was refused (unsafe address)" };

async function checkAndSave(opportunity) {
  const linkCheck = await linkChecker.check(opportunity.officialLink);
  await Opportunity.updateOne({ _id: opportunity._id }, { $set: { linkCheck } }, { timestamps: false });
  return linkCheck;
}

// POST /api/admin/opportunities/:id/check-link
export const checkOneLink = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid opportunity id" });
  const opportunity = await Opportunity.findById(req.params.id).select("title officialLink");
  if (!opportunity) return res.status(404).json({ message: "Opportunity not found" });

  const linkCheck = await checkAndSave(opportunity);
  await audit(req, {
    action: "opportunity.link-check", targetType: "opportunity", targetId: opportunity._id,
    summary: `Checked the official link of "${opportunity.title}": ${STATUS_WORDS[linkCheck.status]}${linkCheck.httpStatus ? ` (HTTP ${linkCheck.httpStatus})` : ""}`,
    details: { status: linkCheck.status, httpStatus: linkCheck.httpStatus },
  });
  res.json({ linkCheck });
};

// POST /api/admin/opportunities/check-links
// Checks the links that were never checked, or not in the last day (oldest first), a few at a
// time. Archived entries are skipped. Press again to continue with the next ones.
export const checkLinkBatch = async (req, res) => {
  const due = {
    status: { $ne: "archived" },
    $or: [{ linkCheck: null }, { "linkCheck.checkedAt": { $lt: new Date(Date.now() - RECHECK_AFTER) } }],
  };
  // Never-checked entries (no date) sort first, then the oldest checks.
  const batch = await Opportunity.find(due).select("+linkCheck title officialLink")
    .sort({ "linkCheck.checkedAt": 1, createdAt: 1 }).limit(BATCH_SIZE).lean();

  const results = [];
  for (let i = 0; i < batch.length; i += CONCURRENCY) {
    const group = batch.slice(i, i + CONCURRENCY);
    const checks = await Promise.all(group.map((o) => checkAndSave(o)));
    group.forEach((o, n) => results.push({ _id: o._id, title: o.title, officialLink: o.officialLink, ...checks[n] }));
  }

  const counts = Object.fromEntries(Object.keys(STATUS_WORDS).map((s) => [s, results.filter((r) => r.status === s).length]));
  const remaining = await Opportunity.countDocuments(due);
  if (results.length > 0) {
    await audit(req, {
      action: "opportunity.link-check-batch", targetType: "opportunity",
      summary: `Checked ${results.length} official link${results.length === 1 ? "" : "s"}: ${counts.ok} working, ` +
        `${counts.moved + counts.unsure} to look at, ${counts.broken + counts.blocked} broken`,
      details: { counts },
    });
  }
  res.json({ checked: results.length, remaining, counts, results });
};
