import Consultation from "../models/consultation.js";
import { notify, notifyAdmins } from "./notify.js";
import { formatDeadline } from "./timeZones.js";
import { formatNumber } from "./messages.js";

// The messages about consultations (Phase 5), in each person's language. Students get an email
// too (if they allow emails); admins see theirs in the dashboard. A notice never breaks the
// action that caused it (notify() catches everything).

const HOUR = 60 * 60 * 1000;
const when = (c) => (t, lang) => formatDeadline(c.startsAt, lang); // "13 Dec 2026, 4:00 pm (Bangladesh time)"

export const tellBooked = (c, student) =>
  Promise.all([
    notify(c.student, {
      type: "consultation",
      title: (t, lang) => t("consult.booked.title", { date: when(c)(t, lang) }),
      message: (t, lang) => t("consult.booked.message", { date: when(c)(t, lang), minutes: formatNumber(c.durationMinutes, lang) }),
      link: "/consultations",
      email: true,
    }),
    notifyAdmins({
      type: "consultation",
      title: (t, lang) => t("admin.consult.booked.title", { date: when(c)(t, lang) }),
      message: (t) => t("admin.consult.booked.message", { name: student.fullName, topic: t(`consult.topic.${c.topic}`), service: t(`consult.service.${c.service || "study"}`) }),
      link: "/admin/consultations",
    }),
  ]);

export const tellStudentCancelled = (c, studentName) =>
  notifyAdmins({
    type: "consultation",
    title: (t, lang) => t("admin.consult.cancelled.title", { date: when(c)(t, lang) }),
    message: (t) => t("admin.consult.cancelled.message", { name: studentName }),
    link: "/admin/consultations",
  });

export const tellLinkAdded = (c) =>
  notify(c.student, {
    type: "consultation",
    title: (t) => t("consult.link.title"),
    message: (t, lang) => t("consult.link.message", { date: when(c)(t, lang), link: c.meetingLink }),
    link: "/consultations",
    email: true,
  });

export const tellAdvisorCancelled = (c, studentId) =>
  notify(studentId, {
    type: "consultation",
    title: (t, lang) => t("consult.cancelled.title", { date: when(c)(t, lang) }),
    message: (t, lang) =>
      t("consult.cancelled.message", { date: when(c)(t, lang) }) +
      (c.cancelReason ? t("consult.reason", { reason: c.cancelReason }) : "") +
      t("consult.rebook"),
    link: "/consultations",
    email: true,
  });

// About a day before (Phase 5): every booked consultation starting in the next 30 hours gets one
// reminder (dedupeKey). The free scheduler runs every 6 hours, so 30 hours means every booking
// made a day or more ahead is reminded roughly 24-30 hours before. Someone who booked in the
// last 6 hours has just had the confirmation, so they are not reminded straight away.
export async function sendConsultationReminders(now = new Date()) {
  const due = await Consultation.find({
    status: "booked",
    startsAt: { $gt: new Date(now.getTime() + HOUR), $lte: new Date(now.getTime() + 30 * HOUR) },
    bookedAt: { $lte: new Date(now.getTime() - 6 * HOUR) },
  })
    .select("student startsAt meetingLink")
    .lean();
  let sent = 0;
  for (const c of due) {
    const ok = await notify(c.student, {
      type: "consultation",
      title: (t, lang) => t("consult.reminder.title", { date: when(c)(t, lang) }),
      message: (t, lang) =>
        t("consult.reminder.message", { date: when(c)(t, lang) }) +
        (c.meetingLink ? t("consult.reminder.join", { link: c.meetingLink }) : t("consult.reminder.noLink")),
      link: "/consultations",
      dedupeKey: `consultation-${c._id}-${c.startsAt.getTime()}`,
      email: true,
    });
    if (ok) sent += 1;
  }
  return sent;
}
