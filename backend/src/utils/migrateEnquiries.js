// One-time upgrade of service requests made before the enquiry case workflow (the command line is
// src/seed/migrateEnquiries.js; tested in tests/enquiries.test.js). Non-destructive:
//
// - each request without a reference gets one ("MED-1001"), oldest first, after the newest number
//   already in use;
// - the waitlist's "contacted" status becomes "acknowledged";
// - a status history is started from what is known (sent, and replied when it was);
// - the waitlist's UNIQUE { service, email } index is removed, so a person can send a new enquiry
//   after an earlier one for the same service is finished.
//
// Nothing is deleted. The log lists the old values, so --rollback can put them back (the index is
// not re-created: a non-unique index already covers the same searches).
import ServiceInterest, { FIRST_ENQUIRY_NUMBER, REFERENCE_PREFIX } from "../models/serviceInterest.js";

const OLD_UNIQUE_INDEX = "service_1_email_1";

export async function planEnquiryMigration() {
  const entries = await ServiceInterest.find({ $or: [{ reference: null }, { reference: { $exists: false } }, { status: "contacted" }, { history: { $size: 0 } }] })
    .sort({ createdAt: 1, _id: 1 }).lean();
  let indexes = [];
  try {
    indexes = await ServiceInterest.collection.indexes();
  } catch {
    indexes = []; // the collection does not exist yet
  }
  const oldIndex = indexes.find((i) => i.name === OLD_UNIQUE_INDEX && i.unique);
  return { entries, dropIndex: Boolean(oldIndex) };
}

export async function applyEnquiryMigration(plan) {
  const log = { entries: [], droppedIndex: false };
  const last = await ServiceInterest.findOne({ number: { $type: "number" } }).sort({ number: -1 }).select("number").lean();
  let next = (last?.number || FIRST_ENQUIRY_NUMBER - 1) + 1;
  for (const entry of plan.entries) {
    const set = {};
    if (!entry.reference) {
      set.number = next;
      set.reference = `${REFERENCE_PREFIX[entry.service]}-${next}`;
      next += 1;
    }
    if (entry.status === "contacted") set.status = "acknowledged";
    if (!entry.history?.length) {
      set.history = [{ status: "new", byName: "Customer", reason: "", at: entry.createdAt }];
      if (entry.status === "contacted") {
        set.history.push({ status: "acknowledged", by: entry.contactedBy || null, byName: "Admin", reason: "Marked as replied (before the case workflow)", at: entry.contactedAt || entry.updatedAt });
      }
    }
    if (!entry.lastActivityAt) set.lastActivityAt = entry.updatedAt || entry.createdAt;
    if (!entry.firstReplyAt && entry.contactedAt) set.firstReplyAt = entry.contactedAt;
    if (!Object.keys(set).length) continue;
    await ServiceInterest.updateOne({ _id: entry._id }, { $set: set });
    log.entries.push({
      id: String(entry._id),
      before: {
        number: entry.number ?? null, reference: entry.reference ?? null, status: entry.status,
        history: entry.history ?? [], lastActivityAt: entry.lastActivityAt ?? null, firstReplyAt: entry.firstReplyAt ?? null,
      },
      changed: Object.keys(set),
    });
  }
  if (plan.dropIndex) {
    await ServiceInterest.collection.dropIndex(OLD_UNIQUE_INDEX);
    log.droppedIndex = true;
  }
  return log;
}

export async function rollbackEnquiryMigration(log) {
  let restored = 0;
  for (const item of log.entries || []) {
    const set = {};
    for (const key of item.changed) set[key] = item.before[key] ?? null;
    if (set.history === null) set.history = [];
    const result = await ServiceInterest.updateOne({ _id: item.id }, { $set: set });
    restored += result.modifiedCount;
  }
  return restored;
}
