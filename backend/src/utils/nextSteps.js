// "Your next steps" on My Dashboard (Phase 1, task 7): the 2-3 most urgent things the student
// can do now, worked out from their own data only. The website turns each step into words.
//
// Most urgent first:
//   1. reply   - the team asked a question on a document request (work is stopped until they answer)
//   2. finish / submit - a tracked application closes within 14 days and is not submitted yet
//      (within 7 days it beats everything except a question from the team)
//   3. start   - a SAVED opportunity closes within 14 days and is not tracked yet
//   4. pay     - a paid document service is waiting for payment (the team starts after payment)
//   5. save / track - nothing urgent: find opportunities, or start tracking one already saved
// Email verification and the study profile have their own reminders on the dashboard.

const DAY = 24 * 60 * 60 * 1000;
const SOON = 14; // days

// Days until the exact deadline moment, rounded up (the same rule as deadlineInfo on the website):
// 1 = less than a day left.
export const daysLeft = (deadline, now = new Date()) => Math.ceil((new Date(deadline).getTime() - now.getTime()) / DAY) || 0; // "|| 0": never -0

export function nextSteps({
  needsReply = [], awaitingPayment = 0, applications = [], saved = [], trackedIds = [],
  savedCount = 0, trackedCount = 0, now = new Date(),
}, limit = 3) {
  const steps = [];

  if (needsReply.length) {
    steps.push({ key: "reply", rank: 0, count: needsReply.length, title: needsReply[0].title, to: "/document-studio?tab=requests" });
  }

  for (const app of applications) {
    const days = daysLeft(app.deadline, now);
    if (!app.deadline || days < 1 || days > SOON) continue;
    const unfinished = app.checklistTotal > 0 && app.checklistDone < app.checklistTotal;
    steps.push({
      key: unfinished ? "finish" : "submit",
      rank: (days <= 7 ? 10 : 30) + days,
      title: app.title, deadline: app.deadline, deadlineTimeZone: app.deadlineTimeZone, done: app.checklistDone, total: app.checklistTotal,
      to: "/applications",
    });
  }

  const tracked = new Set(trackedIds.map(String));
  for (const o of saved) {
    const days = daysLeft(o.deadline, now);
    if (!o.deadline || days < 1 || days > SOON || tracked.has(String(o._id))) continue;
    steps.push({ key: "start", rank: (days <= 7 ? 10 : 30) + days + 0.5, title: o.title, deadline: o.deadline, deadlineTimeZone: o.deadlineTimeZone, to: `/opportunities/${o._id}` });
  }

  if (awaitingPayment > 0) steps.push({ key: "pay", rank: 20, count: awaitingPayment, to: "/orders" });

  // Nothing pressing: help them get going.
  if (savedCount === 0) steps.push({ key: "save", rank: 90, to: "/recommendations" });
  else if (trackedCount === 0) steps.push({ key: "track", rank: 91, to: "/saved" });

  return steps
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ rank: _rank, ...step }) => step);
}
