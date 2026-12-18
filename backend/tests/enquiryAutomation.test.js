// What happens on its own after someone asks for help: an automatic acknowledgement with the
// expected reply date, a step-by-step journey, the "Get ready" checklist the customer ticks, and
// reminders (customer: the team is waiting for you; team: a reply is overdue).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, ServiceInterest, Notification, sendEnquiryReminders, clearHolidayCache;
let admin, amina, other;

before(async () => {
  app = await startTestApp();
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ sendEnquiryReminders } = await import("../src/utils/enquiryReminders.js"));
  ({ clearHolidayCache } = await import("../src/utils/workingDays.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  clearHolidayCache();
  admin = await createUser({ role: "admin" });
  amina = await createUser();
  other = await createUser();
});

const ask = (auth, body = {}) => {
  const req = request(app).post("/api/services/interest");
  if (auth) req.set("Authorization", auth);
  return req.send({ language: "en", name: "Amina Rahman", email: amina.user.email, service: "travel", message: "A family trip to Malaysia in March", ...body });
};
const mine = (ref, auth = amina.auth) => request(app).get(`/api/services/enquiries/${ref}`).set("Authorization", auth);

test("a new enquiry gets an automatic acknowledgement that does not count as the team's reply", async () => {
  const res = await ask(amina.auth);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const entry = await ServiceInterest.findOne({ reference: res.body.reference });
  assert.equal(entry.messages.length, 1);
  assert.equal(entry.messages[0].from, "team");
  assert.equal(entry.messages[0].auto, true);
  assert.match(entry.messages[0].body, new RegExp(res.body.reference));
  assert.equal(entry.firstReplyAt, null); // a person still has to reply: the target stays open

  const view = await mine(res.body.reference);
  assert.equal(view.status, 200);
  assert.equal(view.body.enquiry.messages[0].auto, true);
});

test("adding to an open enquiry does not send a second acknowledgement", async () => {
  await ask(amina.auth);
  await ask(amina.auth, { message: "Also hotel ideas near Kuala Lumpur" });
  const entries = await ServiceInterest.find({});
  assert.equal(entries.length, 1);
  assert.equal(entries[0].messages.filter((m) => m.auto).length, 1);
});

test("the journey shows done, current and upcoming steps with expected dates", async () => {
  const res = await ask(amina.auth);
  const { journey } = (await mine(res.body.reference)).body.enquiry;
  assert.deepEqual(journey.steps.map((s) => s.key), ["received", "reply", "options", "decision", "work", "done"]);
  assert.deepEqual(journey.steps.map((s) => s.state), ["done", "current", "upcoming", "upcoming", "upcoming", "upcoming"]);
  assert.ok(journey.steps[1].expected, "the reply has an expected date");
  assert.ok(journey.steps[2].expected, "the options have an expected date");
  assert.ok(new Date(journey.steps[2].expected) > new Date(journey.steps[1].expected));

  // The team replies and sends an estimate: those steps are done, the decision is next.
  const entry = await ServiceInterest.findOne({});
  entry.firstReplyAt = new Date();
  entry.quote = { title: "Trip plan", amount: 3000, currency: "BDT", status: "proposed", sentAt: new Date() };
  entry.markModified("quote");
  await entry.save();
  const after = (await mine(res.body.reference)).body.enquiry.journey;
  assert.deepEqual(after.steps.map((s) => s.state), ["done", "done", "done", "current", "upcoming", "upcoming"]);
});

test("the customer ticks the checklist; others cannot, and wrong items are refused", async () => {
  const { body } = await ask(amina.auth);
  const url = `/api/services/enquiries/${body.reference}/checklist`;
  let res = await request(app).patch(url).set("Authorization", amina.auth).send({ item: 3, done: true });
  assert.equal(res.status, 200);
  res = await request(app).patch(url).set("Authorization", amina.auth).send({ item: 1, done: true });
  assert.deepEqual(res.body.checklistDone, [1, 3]);
  res = await request(app).patch(url).set("Authorization", amina.auth).send({ item: 3, done: false });
  assert.deepEqual(res.body.checklistDone, [1]);

  assert.equal((await request(app).patch(url).set("Authorization", amina.auth).send({ item: 6, done: true })).status, 400);
  assert.equal((await request(app).patch(url).set("Authorization", amina.auth).send({ item: 2, done: "yes" })).status, 400);
  assert.equal((await request(app).patch(url).set("Authorization", other.auth).send({ item: 2, done: true })).status, 404);
  assert.equal((await request(app).patch(url).send({ item: 2, done: true })).status, 401);
  assert.deepEqual((await mine(body.reference)).body.enquiry.checklistDone, [1]);
});

test("customers waiting 3+ working days get one reminder; a fresh wait does not", async () => {
  const { body } = await ask(amina.auth);
  const entry = await ServiceInterest.findOne({ reference: body.reference });
  const asked = new Date("2026-12-06T06:00:00Z"); // Sunday, Dhaka
  await ServiceInterest.updateOne({ _id: entry._id }, { $set: { status: "waiting-customer", lastActivityAt: asked, firstReplyAt: asked } });

  const tooSoon = new Date("2026-12-08T06:00:00Z"); // Tuesday: 2 working days
  assert.equal(await sendEnquiryReminders(tooSoon), 0);

  const later = new Date("2026-12-10T06:00:00Z"); // Thursday: 4 working days
  assert.equal(await sendEnquiryReminders(later), 1);
  assert.equal(await sendEnquiryReminders(later), 0); // once only
  const note = await Notification.findOne({ user: amina.user._id, type: "service-enquiry", title: /Reminder|reminder|waiting|GLOBENTRA/ });
  assert.ok(note, "the customer has the reminder");
  assert.equal(note.link, `/enquiries/${body.reference}`);
});

test("an enquiry past the reply target alerts the team once", async () => {
  await ask(amina.auth);
  const old = new Date("2026-12-01T06:00:00Z");
  await ServiceInterest.collection.updateOne({}, { $set: { createdAt: old } }); // createdAt cannot change through the model
  const now = new Date("2026-12-10T06:00:00Z");
  await sendEnquiryReminders(now);
  await sendEnquiryReminders(now);
  const alerts = await Notification.find({ user: admin.user._id, dedupeKey: /^enquiry-overdue-/ });
  assert.equal(alerts.length, 1);
  assert.equal(await Notification.countDocuments({ user: amina.user._id, dedupeKey: /^enquiry-overdue-/ }), 0); // never the customer
});

test("no overdue alert once the team has replied", async () => {
  await ask(amina.auth);
  await ServiceInterest.collection.updateOne({}, { $set: { createdAt: new Date("2026-12-01T06:00:00Z"), firstReplyAt: new Date("2026-12-02T06:00:00Z") } });
  await sendEnquiryReminders(new Date("2026-12-10T06:00:00Z"));
  assert.equal(await Notification.countDocuments({ dedupeKey: /^enquiry-overdue-/ }), 0);
});
