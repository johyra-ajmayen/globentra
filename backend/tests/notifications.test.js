// Notifications: in-app alerts (+ mock emails) for reviews, payments and deadlines.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf } from "./helpers.js";

let app, Notification, Application, User, getMockOutbox, clearMockOutbox, sendDeadlineReminders;
before(async () => {
  app = await startTestApp();
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: User } = await import("../src/models/user.js"));
  ({ getMockOutbox, clearMockOutbox } = await import("../src/utils/email.js"));
  ({ sendDeadlineReminders } = await import("../src/utils/notify.js"));
  await Notification.init(); // the "remind only once" unique index must exist
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  clearMockOutbox();
});

const DAY = 24 * 60 * 60 * 1000;
const list = (who) => request(app).get("/api/notifications").set("Authorization", who.auth);
const submit = (who, body = {}) =>
  request(app).post("/api/document-requests").set("Authorization", who.auth)
    .send({ serviceType: "make", title: "My SOP", userNotes: "Please draft it", ...body });
const review = (admin, id, body) =>
  request(app).put(`/api/admin/document-requests/${id}`).set("Authorization", admin.auth).send(body);

test("notifications need a login", async () => {
  assert.equal((await request(app).get("/api/notifications")).status, 401);
  assert.equal((await request(app).get("/api/notifications/unread-count")).status, 401);
});

test("admins are told about new requests and replies (in-app only)", async () => {
  const a = await createUser();
  const admin1 = await createUser({ role: "admin" });
  const admin2 = await createUser({ role: "admin" });
  const { body } = await submit(a);

  for (const admin of [admin1, admin2]) {
    const res = await list(admin);
    assert.equal(res.body.unreadCount, 1);
    assert.equal(res.body.notifications[0].type, "request-new");
    assert.match(res.body.notifications[0].message, /My SOP/);
    assert.equal(res.body.notifications[0].link, "/admin/documents?tab=requests");
  }
  assert.equal((await list(a)).body.unreadCount, 0); // the applicant gets nothing for their own submission

  await review(admin1, body.request._id, { status: "needs-info" }).expect(200);
  await request(app).post(`/api/document-requests/${body.request._id}/reply`).set("Authorization", a.auth)
    .send({ message: "Here is more detail" }).expect(200);
  const types = (await list(admin2)).body.notifications.map((n) => n.type);
  assert.deepEqual(types, ["request-reply", "request-new"]);
  assert.equal(getMockOutbox().filter((e) => e.to.startsWith("admin")).length, 0); // admins get no emails
});

test("the applicant hears about each review step; important ones also by email", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const { body } = await submit(a);
  const id = body.request._id;

  await review(admin, id, { status: "in-review" }).expect(200);
  await review(admin, id, { status: "needs-info" }).expect(200);
  await review(admin, id, { adminFeedback: "Looks good so far" }).expect(200); // no status change: no notification
  const upload = await attachPdf(request(app).post("/api/admin/document-requests/upload").set("Authorization", admin.auth), "sop.pdf");
  await review(admin, id, { status: "completed", correctedFile: { fileUrl: upload.body.fileUrl, fileName: "sop.pdf" } }).expect(200);

  const res = await list(a);
  assert.deepEqual(res.body.notifications.map((n) => n.title), [
    "Review completed: My SOP",
    "We need more information: My SOP",
    "In review: My SOP",
  ]);
  assert.match(res.body.notifications[0].message, /ready to download/);
  assert.equal(res.body.notifications[0].link, "/document-studio?tab=requests");

  // Emails: "needs info" and "completed" only (not "in review").
  const subjects = getMockOutbox().filter((e) => e.to === a.user.email).map((e) => e.subject);
  assert.deepEqual(subjects.sort(), ["GLOBENTRA: Review completed: My SOP", "GLOBENTRA: We need more information: My SOP"]);
});

test("a returned file without a status change still notifies the applicant", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const { body } = await submit(a);
  const upload = await attachPdf(request(app).post("/api/admin/document-requests/upload").set("Authorization", admin.auth), "sop.pdf");
  await review(admin, body.request._id, { correctedFile: { fileUrl: upload.body.fileUrl, fileName: "sop.pdf" } }).expect(200);
  const [note] = (await list(a)).body.notifications;
  assert.equal(note.type, "request-file");
  assert.equal(note.title, "Your document is ready: My SOP");
});

test("payments and refunds notify the customer", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  await request(app).put("/api/admin/pricing/make").set("Authorization", admin.auth).send({ amount: 1500 }).expect(200);
  const { body } = await submit(a);
  await request(app).post(`/api/orders/${body.order._id}/pay`).set("Authorization", a.auth).send({ outcome: "success" }).expect(200);
  await request(app).post(`/api/admin/orders/${body.order._id}/refund`).set("Authorization", admin.auth).send({ reason: "Test" }).expect(200);

  const titles = (await list(a)).body.notifications.map((n) => n.title);
  assert.deepEqual(titles, ["Refund: BDT 1,500", "Payment received: BDT 1,500"]);
  assert.equal(getMockOutbox().filter((e) => e.to === a.user.email && /Payment received|Refund/.test(e.subject)).length, 2);
});

test("people only ever see and change their own notifications", async () => {
  const a = await createUser();
  const b = await createUser();
  const admin = await createUser({ role: "admin" });
  const { body } = await submit(a);
  await review(admin, body.request._id, { status: "in-review" }).expect(200);
  const [note] = (await list(a)).body.notifications;

  assert.equal((await list(b)).body.notifications.length, 0);
  assert.equal((await request(app).patch(`/api/notifications/${note._id}/read`).set("Authorization", b.auth)).status, 404);
  await request(app).post("/api/notifications/read-all").set("Authorization", b.auth).expect(200);
  assert.equal((await list(a)).body.unreadCount, 1); // b's "read all" did not touch a's
});

test("marking one or all as read", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const { body } = await submit(a);
  await review(admin, body.request._id, { status: "in-review" }).expect(200);
  await review(admin, body.request._id, { status: "needs-info" }).expect(200);

  const res = await list(a);
  assert.equal(res.body.unreadCount, 2);
  const one = await request(app).patch(`/api/notifications/${res.body.notifications[0]._id}/read`).set("Authorization", a.auth);
  assert.ok(one.body.notification.readAt);
  const count = await request(app).get("/api/notifications/unread-count").set("Authorization", a.auth);
  assert.equal(count.body.unreadCount, 1);

  await request(app).post("/api/notifications/read-all").set("Authorization", a.auth).expect(200);
  assert.equal((await list(a)).body.unreadCount, 0);
});

test("turning off notification emails keeps the in-app notifications", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  assert.equal((await request(app).get("/api/notifications/preferences").set("Authorization", a.auth)).body.emailNotifications, true);
  assert.equal((await request(app).patch("/api/notifications/preferences").set("Authorization", a.auth).send({ emailNotifications: "no" })).status, 400);
  await request(app).patch("/api/notifications/preferences").set("Authorization", a.auth).send({ emailNotifications: false }).expect(200);

  const { body } = await submit(a);
  await review(admin, body.request._id, { status: "needs-info" }).expect(200);
  assert.equal((await list(a)).body.unreadCount, 1);
  assert.equal(getMockOutbox().filter((e) => e.to === a.user.email).length, 0);
  assert.equal((await User.findById(a.user._id)).emailNotifications, false);
});

test("deadline reminders: 2 weeks, a week, 3 days, tomorrow and today; each once, emailed, only while in progress", async () => {
  const a = await createUser();
  const now = new Date();
  const make = (title, days, status = "preparing") =>
    Application.create({ user: a.user._id, title, status, deadline: new Date(now.getTime() + days * DAY), checklist: [{ label: "CV", done: true }, { label: "SOP" }] });
  await make("In twelve days", 12);
  await make("In five days", 5);
  await make("In three days", 3);
  await make("Tomorrow", 1.2);
  await make("In a few hours", 0.3);
  await make("In a month", 30);
  await make("Already submitted", 3, "submitted");
  await make("Closed last week", -7);

  assert.equal(await sendDeadlineReminders(now), 5);
  assert.equal(await sendDeadlineReminders(now), 0); // running again creates nothing new

  const notes = (await list(a)).body.notifications;
  const titles = notes.map((n) => n.title).sort();
  assert.deepEqual(titles, [
    "Deadline in about 3 days: In three days",
    "Deadline in about a week: In five days",
    "Deadline in about two weeks: In twelve days",
    "Deadline today, in a few hours: In a few hours",
    "Deadline tomorrow: Tomorrow",
  ]);
  assert.match(notes[0].message, /1 item on your checklist is not ready yet/);
  assert.equal(getMockOutbox().filter((e) => /Deadline/.test(e.subject)).length, 5); // every step is emailed

  // Half a day later every deadline is still in the window it was reminded for: no repeats.
  assert.equal(await sendDeadlineReminders(new Date(now.getTime() + 0.5 * DAY)), 0);
  // Two days later "In five days" is 3 days away and "In three days" is a day away: one new step each.
  assert.equal(await sendDeadlineReminders(new Date(now.getTime() + 2 * DAY)), 2);
});

test("a failing notification never breaks the action that caused it", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const { body } = await submit(a);
  process.env.EMAIL_PROVIDER = "smtp"; // emails now fail
  try {
    const res = await review(admin, body.request._id, { status: "needs-info" });
    assert.equal(res.status, 200); // the review is still saved
    assert.equal((await list(a)).body.unreadCount, 1); // and the in-app notification still exists
  } finally {
    delete process.env.EMAIL_PROVIDER;
  }
});
