// Phase 5: free video consultations. The admin opens times, students book one (never two
// students on one time), the admin adds the video link, reminders go out once, and everyone
// only sees what is theirs.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Consultation, Notification, AuditLog, getMockOutbox, clearMockOutbox, sendConsultationReminders, slotTimes, removeUserAndData;
before(async () => {
  app = await startTestApp();
  ({ default: Consultation } = await import("../src/models/consultation.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  ({ getMockOutbox, clearMockOutbox } = await import("../src/utils/email.js"));
  ({ sendConsultationReminders } = await import("../src/utils/consultationNotices.js"));
  ({ slotTimes } = await import("../src/controllers/consultationController.js"));
  ({ removeUserAndData } = await import("../src/utils/accountDeletion.js"));
});
after(stopTestApp);
beforeEach(async () => { await clearDatabase(); clearMockOutbox(); });

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// A date in Bangladesh, N days from now, as "YYYY-MM-DD".
const dhakaDate = (days) => new Date(Date.now() + days * DAY).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
const slot = (hoursAhead, extra = {}) => Consultation.create({ startsAt: new Date(Date.now() + hoursAhead * HOUR), durationMinutes: 30, ...extra });
const as = (who) => ({
  get: (path) => request(app).get(path).set("Authorization", who.auth),
  post: (path, body = {}) => request(app).post(path).set("Authorization", who.auth).send(body),
  patch: (path, body = {}) => request(app).patch(path).set("Authorization", who.auth).send(body),
  delete: (path) => request(app).delete(path).set("Authorization", who.auth),
});
const mailTo = (who) => getMockOutbox().filter((e) => e.to === who.user.email);

test("slot times: 16:00-18:00 in 30-minute slots are four times in Bangladesh time", () => {
  const starts = slotTimes({ date: "2027-01-09", from: "16:00", to: "18:00", minutes: 30 });
  assert.deepEqual(starts.map((d) => d.toISOString()), [
    "2027-01-09T10:00:00.000Z", "2027-01-09T10:30:00.000Z", "2027-01-09T11:00:00.000Z", "2027-01-09T11:30:00.000Z",
  ]);
  assert.equal(slotTimes({ date: "2027-01-09", from: "16:00", to: "16:20", minutes: 30 }).length, 0);
});

test("the admin opens times: no doubles, no past times, at most 20 at once, clear errors", async () => {
  const admin = await createUser({ role: "admin" });
  const date = dhakaDate(3);
  const add = (body) => as(admin).post("/api/admin/consultations", body);

  const first = await add({ date, from: "16:00", to: "18:00", minutes: 30 });
  assert.equal(first.status, 201);
  assert.deepEqual(first.body, { created: 4, skipped: 0 });
  assert.deepEqual((await add({ date, from: "17:00", to: "19:00", minutes: 30 })).body, { created: 2, skipped: 2 }); // 17:00 and 17:30 exist

  assert.match((await add({ date: dhakaDate(-1), from: "10:00", to: "11:00", minutes: 30 })).body.message, /in the past/);
  assert.match((await add({ date, from: "08:00", to: "20:00", minutes: 15 })).body.message, /at most 20/);
  assert.match((await add({ date, from: "18:00", to: "16:00", minutes: 30 })).body.message, /end time must be after/);
  assert.match((await add({ date, from: "4pm", to: "18:00", minutes: 30 })).body.message, /16:30/);
  assert.match((await add({ date, from: "16:00", to: "18:00", minutes: 5 })).body.message, /at least 15/);
  assert.equal(await Consultation.countDocuments(), 6);
  assert.ok(await AuditLog.exists({ action: "consultation.slots" }));
});

test("students see only free future times (2+ hours ahead); the admin area is closed to them", async () => {
  const student = await createUser();
  await slot(1); // too soon to book
  const free = await slot(26);
  await slot(30, { status: "booked", student: (await createUser()).user._id, topic: "visa" });
  await slot(-5); // past

  const res = await as(student).get("/api/consultations/slots");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.slots.map((s) => s._id), [String(free._id)]);
  assert.deepEqual(Object.keys(res.body.slots[0]).sort(), ["_id", "durationMinutes", "forService", "startsAt"]); // nothing about others

  assert.equal((await request(app).get("/api/consultations/slots")).status, 401);
  assert.equal((await as(student).get("/api/admin/consultations")).status, 403);
  assert.equal((await as(student).post("/api/admin/consultations", { date: dhakaDate(3), from: "16:00", to: "17:00", minutes: 30 })).status, 403);
});

test("booking: confirmation email + admin notice, one upcoming booking per student, topic required", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();
  const a = await slot(26);
  const b = await slot(50);

  assert.match((await as(student).post(`/api/consultations/${a._id}/book`, {})).body.message, /topic/i);
  const booked = await as(student).post(`/api/consultations/${a._id}/book`, { topic: "funding", question: "Which scholarships fit a 3.4 CGPA?" });
  assert.equal(booked.status, 201);
  assert.equal(booked.body.consultation.status, "booked");
  assert.equal(booked.body.consultation.student, undefined); // the student's own view

  const mail = mailTo(student);
  assert.equal(mail.length, 1);
  assert.match(mail[0].text, /free video consultation is booked for .*\(Bangladesh time\) \(30 minutes\)/);
  const adminNote = await Notification.findOne({ user: admin.user._id, type: "consultation" }).lean();
  assert.match(adminNote.message, /wants to talk about scholarships and funding/);
  assert.equal(mailTo(admin).length, 0); // admins: in the dashboard only

  const second = await as(student).post(`/api/consultations/${b._id}/book`, { topic: "visa" });
  assert.equal(second.status, 409);
  assert.equal(second.body.code, "ALREADY_BOOKED");

  const mine = await as(student).get("/api/consultations/mine");
  assert.equal(mine.body.upcoming._id, String(a._id));
  assert.equal(mine.body.upcoming.question, "Which scholarships fit a 3.4 CGPA?");
});

test("services: times kept for one service, topics that fit the service, admin filters and counts", async () => {
  const admin = await createUser({ role: "admin" });
  const [first, second] = [await createUser(), await createUser()];
  const date = dhakaDate(3);
  assert.equal((await as(admin).post("/api/admin/consultations", { date, from: "16:00", to: "17:00", minutes: 30, service: "medical" })).status, 201);
  assert.equal((await as(admin).post("/api/admin/consultations", { date, from: "18:00", to: "18:30", minutes: 30 })).status, 201);
  assert.equal((await as(admin).post("/api/admin/consultations", { date, from: "19:00", to: "19:30", minutes: 30, service: "spa" })).status, 400);

  // A student looking for study help sees only the "any service" time.
  const forStudy = await as(first).get("/api/consultations/slots?service=study");
  assert.equal(forStudy.body.slots.length, 1);
  assert.equal(forStudy.body.slots[0].forService, "");
  const forMedical = (await as(first).get("/api/consultations/slots?service=medical")).body.slots;
  assert.equal(forMedical.length, 3);
  const medicalOnly = forMedical.find((s) => s.forService === "medical");

  // A medical time cannot be booked for studying; a study topic does not fit a medical booking.
  const wrong = await as(first).post(`/api/consultations/${medicalOnly._id}/book`, { service: "study", topic: "visa" });
  assert.equal(wrong.status, 409);
  assert.equal(wrong.body.code, "WRONG_SERVICE");
  assert.match((await as(first).post(`/api/consultations/${medicalOnly._id}/book`, { service: "medical", topic: "funding" })).body.message, /topic for this service/);

  const ok = await as(first).post(`/api/consultations/${medicalOnly._id}/book`, { service: "medical", topic: "hospital", question: "Knee surgery in Chennai" });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.consultation.service, "medical");
  const note = await Notification.findOne({ user: admin.user._id, type: "consultation" }).lean();
  assert.match(note.message, /choosing a hospital or doctor \(medical treatment\)/);

  // No service sent (older app): it counts as study.
  const anyTime = forStudy.body.slots[0];
  const old = await as(second).post(`/api/consultations/${anyTime._id}/book`, { topic: "funding" });
  assert.equal(old.body.consultation.service, "study");

  const all = await as(admin).get("/api/admin/consultations?view=upcoming");
  assert.equal(all.body.counts.upcoming, 2);
  assert.equal(all.body.byService.medical, 1);
  assert.equal(all.body.byService.study, 1);
  const medical = await as(admin).get("/api/admin/consultations?view=upcoming&service=medical");
  assert.equal(medical.body.consultations.length, 1);
  assert.equal(medical.body.counts.upcoming, 1);
  assert.equal((await as(admin).get("/api/admin/consultations?view=open&service=travel")).body.consultations.length, 0);
  assert.equal((await as(admin).get("/api/admin/consultations?view=open&service=medical")).body.consultations.length, 1);

  // Cancelling gives the time back to its service, with the booking's service cleared.
  await as(first).post(`/api/consultations/${medicalOnly._id}/cancel`);
  const back = await Consultation.findById(medicalOnly._id).lean();
  assert.equal(back.forService, "medical");
  assert.equal(back.service, "");
});

test("two students clicking the same time at once: exactly one gets it", async () => {
  const [s1, s2] = [await createUser(), await createUser()];
  const a = await slot(26);
  const results = await Promise.all([s1, s2].map((s) => as(s).post(`/api/consultations/${a._id}/book`, { topic: "visa" })));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(results.find((r) => r.status === 409).body.code, "SLOT_TAKEN");
  assert.equal(await Consultation.countDocuments({ status: "booked" }), 1);
});

test("a student cancels: the time opens again; within 2 hours they must contact us instead", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();
  const other = await createUser();
  const a = await slot(26);
  await as(student).post(`/api/consultations/${a._id}/book`, { topic: "visa", question: "Interview tips?" });

  assert.equal((await as(other).post(`/api/consultations/${a._id}/cancel`)).status, 404); // not theirs
  const cancelled = await as(student).post(`/api/consultations/${a._id}/cancel`);
  assert.equal(cancelled.status, 200);
  const after = await Consultation.findById(a._id).lean();
  assert.equal(after.status, "open");
  assert.equal(after.student, null);
  assert.equal(after.question, "");
  assert.ok(await Notification.exists({ user: admin.user._id, title: /cancelled by the student/ }));

  const soon = await slot(1.5, { status: "booked", student: student.user._id, topic: "visa", bookedAt: new Date() });
  assert.match((await as(student).post(`/api/consultations/${soon._id}/cancel`)).body.message, /less than 2 hours/);
});

test("the admin adds the video link (https only), cancels with a reason, marks done; open times can be deleted", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();
  const a = await slot(26);
  const b = await slot(50);
  const open = await slot(70);
  await as(student).post(`/api/consultations/${a._id}/book`, { topic: "documents" });
  clearMockOutbox();

  const upcoming = await as(admin).get("/api/admin/consultations?view=upcoming");
  assert.equal(upcoming.body.consultations.length, 1);
  assert.equal(upcoming.body.consultations[0].student.email, student.user.email);
  assert.deepEqual(upcoming.body.counts, { upcoming: 1, open: 2, needsLink: 1 });

  const patch = (id, body) => as(admin).patch(`/api/admin/consultations/${id}`, body);
  assert.match((await patch(a._id, { meetingLink: "javascript:alert(1)" })).body.message, /https:\/\//);
  assert.match((await patch(a._id, { meetingLink: "http://meet.example.com/x" })).body.message, /https:\/\//);
  const linked = await patch(a._id, { meetingLink: "https://meet.google.com/abc-defg-hij" });
  assert.equal(linked.status, 200);
  assert.match(mailTo(student)[0].text, /takes place here: https:\/\/meet\.google\.com\/abc-defg-hij/);
  await patch(a._id, { meetingLink: "https://meet.google.com/abc-defg-hij" }); // unchanged: no second email
  assert.equal(mailTo(student).length, 1);

  assert.match((await patch(open._id, { meetingLink: "https://meet.google.com/x" })).body.message, /Nobody has booked this time/);
  assert.equal((await as(admin).delete(`/api/admin/consultations/${a._id}`)).status, 409); // booked: cancel instead
  assert.equal((await as(admin).delete(`/api/admin/consultations/${open._id}`)).status, 200);

  // Cancel a second booking with a reason: the student is told why.
  await Consultation.updateOne({ _id: b._id }, { $set: { status: "booked", student: (await createUser()).user._id, topic: "visa", bookedAt: new Date() } });
  const other = await Consultation.findById(b._id).populate("student", "email").lean();
  const cancel = await patch(b._id, { status: "cancelled", cancelReason: "The advisor is ill" });
  assert.equal(cancel.body.consultation.status, "cancelled");
  const cancelMail = getMockOutbox().find((e) => e.to === other.student.email);
  assert.match(cancelMail.text, /had to cancel .* Reason: The advisor is ill You can book another time/);

  assert.equal((await patch(a._id, { status: "done" })).body.consultation.status, "done");
  assert.match((await patch(a._id, { status: "missed" })).body.message, /already closed/);
  assert.equal((await as(admin).get("/api/admin/consultations?view=past")).body.consultations.length, 2);
  for (const action of ["consultation.link", "consultation.cancel", "consultation.done", "consultation.delete"]) {
    const entry = await AuditLog.findOne({ action }).lean();
    assert.ok(entry, action);
    assert.doesNotMatch(JSON.stringify(entry), /ill|meet\.google/); // no personal content in the log
  }
});

test("reminders: about a day before, once, with the link; not straight after booking", async () => {
  const student = await createUser();
  const now = new Date();
  const longAgo = new Date(now.getTime() - 2 * DAY);
  await slot(20, { status: "booked", student: student.user._id, topic: "visa", bookedAt: longAgo, meetingLink: "https://zoom.us/j/123" });
  await slot(20, { status: "booked", student: (await createUser()).user._id, topic: "visa", bookedAt: new Date() }); // just booked
  await slot(60, { status: "booked", student: (await createUser()).user._id, topic: "visa", bookedAt: longAgo }); // too far ahead

  assert.equal(await sendConsultationReminders(now), 1);
  assert.equal(await sendConsultationReminders(now), 0); // once only
  const [mail] = mailTo(student);
  assert.match(mail.text, /Join here: https:\/\/zoom\.us\/j\/123/);
});

test("deleting an account gives a booked time back and keeps no personal text", async () => {
  const student = await createUser();
  const upcoming = await slot(26, { status: "booked", student: student.user._id, topic: "visa", question: "Private question", bookedAt: new Date() });
  const past = await slot(-48, { status: "done", student: student.user._id, topic: "visa", question: "Old question" });
  await removeUserAndData(student.user._id);
  const [u, p] = await Promise.all([Consultation.findById(upcoming._id).lean(), Consultation.findById(past._id).lean()]);
  assert.equal(u.status, "open");
  assert.equal(u.student, null);
  assert.equal(p.status, "done");
  assert.equal(p.student, null);
  assert.equal(p.question, "");
});
