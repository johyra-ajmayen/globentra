import ServiceInterest, { FINAL_STATUSES } from "../models/serviceInterest.js";
import { notify, notifyAdmins } from "./notify.js";
import { loadHolidays, overdueCutoff, workingDaysBetween } from "./workingDays.js";

// Keeps open enquiries moving without anyone having to remember them (run by the scheduled jobs):
//  - the CUSTOMER is reminded when the team has asked a question or sent an estimate and nothing
//    has happened for 3 working days (once for each wait: a new message or decision starts a new
//    one);
//  - the TEAM (admins and the staff of that service) is told once when an enquiry passes the
//    2-working-day reply target without a first reply.
// Each reminder is created once (dedupeKey), so running this as often as you like is safe.
// Returns how many customer reminders were sent.
export const CUSTOMER_REMINDER_WORKING_DAYS = 3;

const SERVICE_NAMES = { medical: "medical treatment", travel: "travel", jobs: "overseas jobs", academic: "academic careers", relocation: "relocation", study: "study abroad" };

export async function sendEnquiryReminders(now = new Date()) {
  const holidays = await loadHolidays();
  let sent = 0;

  // 1. Customers the team is waiting for.
  const waiting = await ServiceInterest.find({
    status: { $nin: FINAL_STATUSES }, user: { $ne: null },
    $or: [{ status: "waiting-customer" }, { "quote.status": "proposed" }],
  }).select("reference user lastActivityAt status quote").lean();
  for (const e of waiting) {
    if (workingDaysBetween(e.lastActivityAt, now, holidays) < CUSTOMER_REMINDER_WORKING_DAYS) continue;
    const quote = e.quote?.status === "proposed";
    const created = await notify(e.user, {
      type: "service-enquiry",
      title: (t) => t("enquiry.remind.title", { reference: e.reference }),
      message: (t) => t(quote ? "enquiry.remind.quote" : "enquiry.remind.question"),
      link: `/enquiries/${e.reference}`,
      dedupeKey: `enquiry-remind-${e._id}-${new Date(e.lastActivityAt).getTime()}`,
      email: true,
    });
    if (created !== false) sent += 1;
  }

  // 2. Enquiries past the reply target.
  const overdue = await ServiceInterest.find({
    status: { $nin: FINAL_STATUSES }, firstReplyAt: null, createdAt: { $lt: overdueCutoff(now, holidays) },
  }).select("reference name service").lean();
  for (const e of overdue) {
    await notifyAdmins({
      type: "service-interest",
      title: (t) => t("admin.enquiry.overdue.title", { reference: e.reference }),
      message: (t) => t("admin.enquiry.overdue.message", { name: e.name, service: SERVICE_NAMES[e.service] || e.service }),
      link: `/admin/service-waitlist?case=${e._id}`,
      dedupeKey: `enquiry-overdue-${e._id}`,
    }, { service: e.service });
  }
  return sent;
}
