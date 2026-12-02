import Notification from "../models/notification.js";
import User from "../models/user.js";
import Application, { ACTIVE_STATUSES } from "../models/application.js";
import { sendEmail } from "./email.js";
import { primaryClientUrl } from "../config/env.js";

const appBase = () => primaryClientUrl();

// Creates an in-app notification for one user and, when asked and allowed, an email too.
// A notification must NEVER break the action that caused it (saving a review, a payment...),
// so every error is caught and logged here.
//
// userId: who receives it
// note:   { type, title, message, link (internal path), dedupeKey?, email? (true = also email) }
export async function notify(userId, { type, title, message = "", link = "", dedupeKey, email = false }) {
  try {
    await Notification.create({ user: userId, type, title, message, link, dedupeKey });
  } catch (error) {
    if (error.code === 11000) return false; // this reminder was already created: nothing to do
    console.error("Notification error:", error.message);
    return false;
  }

  if (email) {
    try {
      const user = await User.findById(userId).select("email fullName emailNotifications isActive").lean();
      if (user?.isActive && user.emailNotifications !== false) {
        await sendEmail({
          to: user.email,
          subject: `GLOBENTRA: ${title}`,
          text:
            `Hi ${user.fullName},\n\n${message}\n\n` +
            (link ? `Open GLOBENTRA: ${appBase()}${link}\n\n` : "") +
            "You can turn off these emails in Profile & settings.",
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
const formatDay = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// Reminds students about applications they are still preparing whose deadline is 7 days or
// 1 day away. Safe to run as often as you like: each reminder is created only once (dedupeKey).
export async function sendDeadlineReminders(now = new Date()) {
  let created = 0;
  const windows = [
    { label: "7", min: 1 * DAY, max: 7 * DAY, text: "in about a week" },
    { label: "1", min: -1 * DAY, max: 1 * DAY, text: "tomorrow or today" },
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
        title: `Deadline ${w.text}: ${app.title}`,
        message:
          `The deadline for "${app.title}" is ${formatDay(app.deadline)}.` +
          (missing ? ` ${missing} item${missing === 1 ? "" : "s"} on your checklist ${missing === 1 ? "is" : "are"} not ready yet.` : "") +
          " Always confirm the deadline on the official page.",
        link: "/applications",
        dedupeKey: `deadline-${app._id}-${w.label}`,
        email: true,
      });
      if (ok) created += 1;
    }
  }
  return created;
}
