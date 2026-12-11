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
// note:   { type, title, message, link (internal path), dedupeKey?, email? (true = also email) }
// title and message are text, OR a function (t, lang) => text that writes them in the
// recipient's language (Module 25). The notification is saved in that language.
export async function notify(userId, { type, title, message = "", link = "", dedupeKey, email = false }) {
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
          tag: type, // e.g. "payment-success", visible in Brevo's / Mailjet's logs
          subject: t("email.subject", { title: finalTitle }),
          text:
            `${t("email.hi", { name: user.fullName })}\n\n${finalMessage}\n\n` +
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

// The same notification for every active admin (in-app only: admins work in the dashboard).
export async function notifyAdmins(note) {
  try {
    const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
    await Promise.all(admins.map((admin) => notify(admin._id, { ...note, email: false })));
  } catch (error) {
    console.error("Admin notification error:", error.message);
  }
}

// ---------- deadline reminders for tracked applications ----------
const DAY = 24 * 60 * 60 * 1000;

// Reminds students about applications they are still preparing whose deadline is 7 days or
// 1 day away. Safe to run as often as you like: each reminder is created only once (dedupeKey).
export async function sendDeadlineReminders(now = new Date()) {
  let created = 0;
  const windows = [
    // "In about a week": from 7 days down to 2 days before (a deadline 25 hours away gets only
    // the next reminder, not a misleading "in about a week"). Missed runs catch up: whichever
    // window the deadline is in when the jobs next run, that reminder is sent (once).
    { label: "7", min: 2 * DAY, max: 7 * DAY, text: "deadline.week" },
    // "Tomorrow or today": the last 48 hours before the exact deadline moment (task 11), so jobs
    // running at least every 48 hours never skip it.
    { label: "1", min: 0, max: 2 * DAY, text: "deadline.day" },
  ];
  for (const w of windows) {
    const apps = await Application.find({
      status: { $in: ACTIVE_STATUSES },
      deadline: { $gt: new Date(now.getTime() + w.min), $lte: new Date(now.getTime() + w.max) },
    })
      .select("user title deadline checklist")
      .lean();
    for (const app of apps) {
      const missing = (app.checklist || []).filter((item) => !item.done).length;
      const ok = await notify(app.user, {
        type: "application-deadline",
        title: (t) => t("deadline.title", { when: t(w.text), title: app.title }),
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
