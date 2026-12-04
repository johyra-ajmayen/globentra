import Opportunity from "../models/opportunity.js";
import JobRun from "../models/jobRun.js";
import { linkChecker } from "./linkCheck.js";
import { auditSystem } from "./audit.js";
import { notifyAdmins } from "./notify.js";

// ============================================================================
// The daily check (feature 3). Once a day, by itself:
//  1. checks the official links of published listings not checked in a week (a few per day,
//     with the same safety rules as the admin's "Check links" button), and
//  2. archives published listings whose deadline passed more than AUTO_ARCHIVE_AFTER_DAYS ago
//     (default 30; 0 = never), so students do not find dead opportunities.
// Admins get one notification when something new needs them, and every change is written to the
// activity log as "Automatic daily check". Settings: AUTO_LINK_CHECKS=off turns the link part off.
// ============================================================================

const DAY = 24 * 60 * 60 * 1000;
const JOB = "daily-check";
const LINKS_PER_DAY = 30;
const CONCURRENCY = 4;
const RECHECK_AFTER = 7 * DAY;
const BROKEN = ["broken", "blocked"];

export const archiveAfterDays = () => {
  const value = parseInt(process.env.AUTO_ARCHIVE_AFTER_DAYS ?? "30", 10);
  return Number.isFinite(value) && value >= 0 ? value : 30;
};
const linkChecksOn = () => process.env.AUTO_LINK_CHECKS !== "off";

// 1. Expired listings -> archived. Listings without a deadline (rolling) are never archived.
export async function archiveExpired(now = new Date()) {
  const days = archiveAfterDays();
  if (days === 0) return [];
  const expired = await Opportunity.find({ status: "published", deadline: { $ne: null, $lt: new Date(now.getTime() - days * DAY) } })
    .select("title deadline").lean();
  const archived = [];
  for (const o of expired) {
    // Atomic: only a listing that is STILL published is archived (an admin may have just changed it).
    const done = await Opportunity.updateOne({ _id: o._id, status: "published" }, { $set: { status: "archived" } });
    if (done.modifiedCount !== 1) continue;
    archived.push(o);
    await auditSystem({
      action: "opportunity.auto-archive", targetType: "opportunity", targetId: o._id,
      summary: `Archived "${o.title}": its deadline (${o.deadline.toISOString().slice(0, 10)}) passed more than ${days} days ago`,
    });
  }
  return archived;
}

// 2. Official links: the ones never checked or not checked in a week, oldest first.
export async function checkDueLinks(now = new Date()) {
  if (!linkChecksOn()) return { checked: 0, newlyBroken: [] };
  const due = await Opportunity.find({
    status: "published",
    $or: [{ linkCheck: null }, { "linkCheck.checkedAt": { $lt: new Date(now.getTime() - RECHECK_AFTER) } }],
  }).select("+linkCheck title officialLink").sort({ "linkCheck.checkedAt": 1, createdAt: 1 }).limit(LINKS_PER_DAY).lean();

  const newlyBroken = [];
  for (let i = 0; i < due.length; i += CONCURRENCY) {
    const group = due.slice(i, i + CONCURRENCY);
    const results = await Promise.all(group.map((o) => linkChecker.check(o.officialLink).catch(() => null)));
    for (const [n, o] of group.entries()) {
      const linkCheck = results[n];
      if (!linkCheck) continue;
      // Saved without changing the listing's "last updated" date: checking is not editing.
      await Opportunity.updateOne({ _id: o._id }, { $set: { linkCheck } }, { timestamps: false });
      const wasBroken = BROKEN.includes(o.linkCheck?.status);
      if (BROKEN.includes(linkCheck.status) && !wasBroken) newlyBroken.push(o);
    }
  }
  if (due.length) {
    await auditSystem({
      action: "opportunity.auto-link-check", targetType: "opportunity",
      summary: `Checked ${due.length} official link${due.length === 1 ? "" : "s"}: ${newlyBroken.length} newly broken`,
      details: { checked: due.length, newlyBroken: newlyBroken.length },
    });
  }
  return { checked: due.length, newlyBroken };
}

// Runs both, at most once per 23 hours across restarts and server copies. Returns the result,
// or null when it already ran recently.
export async function runDailyCheck(now = new Date()) {
  // Atomic claim: only one run can take today's slot.
  let claimed;
  try {
    claimed = await JobRun.findOneAndUpdate(
      { name: JOB, $or: [{ lastRunAt: null }, { lastRunAt: { $lt: new Date(now.getTime() - 23 * 60 * 60 * 1000) } }] },
      { $set: { lastRunAt: now } },
      { upsert: true, returnDocument: "after" }
    );
  } catch (error) {
    if (error.code === 11000) return null; // the record exists and the last run was recent
    throw error;
  }
  if (!claimed) return null;

  const links = await checkDueLinks(now);
  const archived = await archiveExpired(now);
  const result = { archived: archived.length, checked: links.checked, newlyBroken: links.newlyBroken.length };
  await JobRun.updateOne({ name: JOB }, { $set: { lastResult: result } });

  if (result.archived || result.newlyBroken) {
    await notifyAdmins({
      type: "maintenance",
      title: (t) => t("admin.maint.title", {
        summary: [
          result.newlyBroken && t("admin.maint.broken", { count: result.newlyBroken }),
          result.archived && t("admin.maint.archived", { count: result.archived }),
        ].filter(Boolean).join(", "),
      }),
      message: (t) => t("admin.maint.message"),
      link: result.newlyBroken ? "/admin/opportunities?link=problems" : "/admin/opportunities?status=archived",
    });
  }
  return result;
}
