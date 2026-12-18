import Notification from "../models/notification.js";
import User from "../models/user.js";
import Application, { ACTIVE_STATUSES } from "../models/application.js";
import { sendEmail } from "./email.js";
import { primaryClientUrl } from "../config/env.js";
import { formatNumber, normalizeLanguage, translator } from "./messages.js";
import { formatDeadline } from "./timeZones.js";

const appBase = () => primaryClientUrl();

// Creates an in-app notification for one user and, when asked and allowed, an email too.
// A notification must NEVER break the action that caused it (saving a review, a payment...),
// so every error is caught and logged here.
//
// userId: who receives it
// note:   { type, title, message, link (internal path), dedupeKey?, email? (true = also email),
//           emailMessage? (text for the email instead of message, e.g. without private details) }
// title and message are text, OR a function (t, lang) => text that writes them in the
// recipient's language (Module 25). The notification is saved in that language.
export async function notify(userId, { type, title, message = "", link = "", dedupeKey, email = false, emailMessage }) {
  let user = null;
  try {
    user = await User.findById(userId).select("email fullName emailNotifications isActive language").lean();
  } catch (error) {
    console.error("Notification user lookup error:", error.message);
  }
  const lang = normalizeLanguage(user?.language);
  const t = translator(lang);
  const write = (value) => (typeof value === "function" ? value(t, lang) : value);
  const finalTitle = write(title);
  const finalMessage = write(message);

  try {
    await Notification.create({ user: userId, type, title: finalTitle, message: finalMessage, link, dedupeKey });
  } catch (error) {
    if (error.code === 11000) return false; // this reminder was already created: nothing to do
    console.error("Notification error:", error.message);
    return false;
  }

  if (email) {
    try {
      if (user?.isActive && user.emailNotifications !== false) {
        await sendEmail({
          to: user.email,
          toName: user.fullName,
          lang,
          tag: type, // e.g. "payment-success", shown in Admin -> Email's list of sent emails
          subject: t("email.subject", { title: finalTitle }),
          text:
            `${t("email.hi", { name: user.fullName })}\n\n${emailMessage === undefined ? finalMessage : write(emailMessage)}\n\n` +
            (link ? `${t("email.open", { link: `${appBase()}${link}` })}\n\n` : "") +
            t("email.optOut"),
        });
      }
    } catch (error) {
      console.error("Notification email error:", error.message);
    }
  }
  return true;
}

// The same notification for every active admin. In the dashboard always; by email only when
// email: true (new enquiries, a customer's reply...), and only to admins who keep email
// notifications on (Settings). Admin emails should use emailMessage, so private details (a
// medical question, family plans) stay in the signed-in admin area instead of an inbox.
// With `service` (an enquiry's service), staff members who handle that service get it too.
export async function notifyAdmins(note, { email = false, service = null } = {}) {
  try {
    const who = service ? { $or: [{ role: "admin" }, { role: "staff", staffServices: service }] } : { role: "admin" };
    const admins = await User.find({ ...who, isActive: true }).select("_id").lean();
    await Promise.all(admins.map((admin) => notify(admin._id, { ...note, email })));
  } catch (error) {
    console.error("Admin notification error:", error.message);
  }
}

// ---------- deadline reminders for tracked applications ----------
const DAY = 24 * 60 * 60 * 1000;

const HOUR = 60 * 60 * 1000;

// Reminds students about applications they are still preparing (planning/preparing), in the app
// and by email, as the deadline gets closer: about two weeks, a week and three days before, then
// "tomorrow" (or "in 2 days"), and a last call in the final 12 hours.
// Safe to run as often as you like: each reminder is created only once (dedupeKey). Missed runs
// catch up: whichever window the deadline is in when the jobs next run, that reminder is sent, so
// a deadline 25 hours away gets "tomorrow", never a misleading "in about a week".
// The last two windows together cover the final 48 hours, so jobs running at least every 48 hours
// always send one of them.
export const DEADLINE_WINDOWS = [
  { label: "14", min: 8 * DAY, max: 14 * DAY, text: () => "deadline.twoWeeks" },
  { label: "7", min: 4 * DAY, max: 8 * DAY, text: () => "deadline.week" },
  { label: "3", min: 2 * DAY, max: 4 * DAY, text: () => "deadline.threeDays" },
  { label: "1", min: 12 * HOUR, max: 2 * DAY, text: (left) => (left <= 36 * HOUR ? "deadline.tomorrow" : "deadline.twoDays") },
  { label: "today", min: 0, max: 12 * HOUR, text: () => "deadline.today" },
];

export async function sendDeadlineReminders(now = new Date()) {
  let created = 0;
  const windows = DEADLINE_WINDOWS;
  for (const w of windows) {
    const apps = await Application.find({
      status: { $in: ACTIVE_STATUSES },
      deadline: { $gt: new Date(now.getTime() + w.min), $lte: new Date(now.getTime() + w.max) },
    })
      .select("user title deadline checklist")
      .lean();
    for (const app of apps) {
      const missing = (app.checklist || []).filter((item) => !item.done).length;
      const when = w.text(app.deadline.getTime() - now.getTime());
      const ok = await notify(app.user, {
        type: "application-deadline",
        title: (t) => t("deadline.title", { when: t(when), title: app.title }),
        message: (t, lang) =>
          t("deadline.message", { title: app.title, date: formatDeadline(app.deadline, lang) }) +
          (missing === 1 ? t("deadline.missingOne") : missing > 1 ? t("deadline.missingMany", { count: formatNumber(missing, lang) }) : "") +
          t("deadline.confirm"),
        link: "/applications",
        dedupeKey: `deadline-${app._id}-${w.label}`,
        email: true,
      });
      if (ok) created += 1;
    }
  }
  return created;
}
