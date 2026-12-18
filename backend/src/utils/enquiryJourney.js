import { endOfWorkingDays, replyDueAt } from "./workingDays.js";
import { statusOf } from "../models/serviceInterest.js";

// What happens with an enquiry, step by step, so the customer always sees where it is and what
// comes next: done steps with their date, the current step, and expected dates for the next ones.
// Expected dates are service TARGETS in working days (Sunday to Thursday, Bangladesh time), never
// promises: the team can be faster or need longer, e.g. while waiting for the customer.

// Working days the team usually needs, after its first reply, to prepare options and a cost
// estimate for each service.
export const OPTIONS_WORKING_DAYS = { medical: 5, travel: 3, jobs: 3, academic: 5, relocation: 5 };
// The "Get ready" list of each service page has this many items (frontend i18n
// services.<kind>.ready1..5); customers tick them on their enquiry.
export const CHECKLIST_ITEMS = 5;

const DECIDED = ["accepted", "declined"];

export function buildJourney(entry, holidays) {
  const status = statusOf(entry);
  const final = ["completed", "closed", "cancelled"].includes(status);
  const quote = entry.quote && entry.quote.status !== "withdrawn" ? entry.quote : null;
  const reached = (s) => (entry.history || []).find((h) => (h.status === "contacted" ? "acknowledged" : h.status) === s)?.at || null;
  const firstReply = entry.firstReplyAt || null;
  const optionsBy = firstReply
    ? endOfWorkingDays(firstReply, OPTIONS_WORKING_DAYS[entry.service] || 5, holidays)
    : endOfWorkingDays(replyDueAt(entry.createdAt, holidays), OPTIONS_WORKING_DAYS[entry.service] || 5, holidays);

  const steps = [
    { key: "received", at: entry.createdAt },
    { key: "reply", at: firstReply, expected: firstReply ? null : replyDueAt(entry.createdAt, holidays) },
    { key: "options", at: quote?.sentAt || null, expected: quote ? null : optionsBy },
    { key: "decision", at: DECIDED.includes(quote?.status) ? quote.decidedAt : null },
    { key: "work", at: reached("in-progress") },
    { key: "done", at: final ? entry.closedAt || reached(status) || entry.lastActivityAt : null },
  ];
  // The current step: the first one not done yet (none once the enquiry is finished).
  let current = final ? -1 : steps.findIndex((s) => !s.at);
  // Work can start without an estimate (a free answer): earlier steps then count as skipped.
  if (!final && steps[4].at) current = 5;
  return {
    cancelled: status === "cancelled",
    steps: steps.map((s, i) => ({
      key: s.key,
      state: s.at ? "done" : i === current ? "current" : (final || (current >= 0 && i < current)) ? "skipped" : "upcoming",
      at: s.at || null,
      expected: s.at ? null : s.expected || null,
    })),
  };
}
