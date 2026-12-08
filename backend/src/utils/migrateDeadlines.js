import Opportunity from "../models/opportunity.js";
import Application from "../models/application.js";
import { BANGLADESH_TIME_ZONE, looksDateOnly, timeZoneForCountry, zonedToUtc } from "./timeZones.js";

// ============================================================================
// One-time change for task 11: deadlines saved before deadlines had a time.
//
// Before, a deadline was a date only, saved as midnight UTC ("2027-03-31T00:00:00Z") and treated
// as open until the end of that day. Now a deadline is an exact moment plus its time zone. This
// turns each old date-only deadline into 23:59 on the same date in the listing's time zone
// (the country's), and records that zone. Tracked applications copied from a listing get the
// listing's zone; a student's own entry gets its country's zone, or Bangladesh time.
//
// Only records with a deadline and NO time zone yet are touched, so running it twice changes
// nothing the second time. Every change is logged, and the log can undo it (rollback).
// Command line: src/seed/migrateDeadlines.js (npm run migrate:deadlines).
// ============================================================================

const noZone = { $in: [null, ""] };
const unmigrated = { deadline: { $ne: null }, $or: [{ deadlineTimeZone: noZone }, { deadlineTimeZone: { $exists: false } }] };

// The new value for one old deadline: same date, 23:59 in the zone. A value that already has a
// time of day (not midnight UTC) keeps its exact moment and only gets the zone.
function convert(deadline, timeZone) {
  if (!looksDateOnly(deadline)) return deadline;
  return zonedToUtc(deadline.toISOString().slice(0, 10), "23:59", timeZone);
}

// What would change (nothing is written). Returns [{ collection, id, title, from, to, timeZone }].
export async function planDeadlineMigration() {
  const plan = [];
  const listings = await Opportunity.find(unmigrated).select("title country deadline").lean();
  for (const o of listings) {
    const timeZone = timeZoneForCountry(o.country);
    plan.push({ collection: "opportunities", id: String(o._id), title: o.title, from: o.deadline, to: convert(o.deadline, timeZone), timeZone });
  }

  const apps = await Application.find(unmigrated).select("title country deadline opportunity").lean();
  const linkedIds = [...new Set(apps.filter((a) => a.opportunity).map((a) => String(a.opportunity)))];
  const linked = new Map(
    (await Opportunity.find({ _id: { $in: linkedIds } }).select("country deadlineTimeZone").lean()).map((o) => [String(o._id), o])
  );
  for (const a of apps) {
    const listing = a.opportunity ? linked.get(String(a.opportunity)) : null;
    let timeZone = listing ? listing.deadlineTimeZone || timeZoneForCountry(listing.country) : timeZoneForCountry(a.country);
    if (!listing && timeZone === "UTC") timeZone = BANGLADESH_TIME_ZONE; // a student's own entry with no known country
    plan.push({ collection: "applications", id: String(a._id), title: a.title, from: a.deadline, to: convert(a.deadline, timeZone), timeZone });
  }
  return plan;
}

const modelFor = (collection) => (collection === "applications" ? Application : Opportunity);

// Writes the plan. Each update only applies if the record is still unchanged and unmigrated.
// Returns the log: [{ collection, id, from, to, timeZone, status: "migrated" | "skipped" }].
export async function applyDeadlineMigration(plan) {
  const log = [];
  for (const item of plan) {
    const result = await modelFor(item.collection).updateOne(
      { _id: item.id, deadline: item.from, ...unmigrated },
      { $set: { deadline: item.to, deadlineTimeZone: item.timeZone } }
    );
    log.push({ ...item, from: item.from.toISOString(), to: item.to.toISOString(), status: result.modifiedCount ? "migrated" : "skipped" });
  }
  return log;
}

// Undoes a log: puts back the old date-only value, where the record still has the migrated one.
export async function rollbackDeadlineMigration(log) {
  let undone = 0;
  for (const item of log.filter((e) => e.status === "migrated")) {
    const result = await modelFor(item.collection).updateOne(
      { _id: item.id, deadline: new Date(item.to), deadlineTimeZone: item.timeZone },
      { $set: { deadline: new Date(item.from), deadlineTimeZone: "" } }
    );
    undone += result.modifiedCount;
  }
  return undone;
}
