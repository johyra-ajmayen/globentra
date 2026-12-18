// Service enquiries as cases: references, the customer's "My enquiries", messages and private
// notes, statuses with history, estimates the customer accepts or declines, privacy between
// customers, and the migration of older requests.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { clearMockOutbox, getMockOutbox } from "../src/utils/email.js";

let app, ServiceInterest, Notification, AuditLog, User;
let admin, amina;

before(async () => {
  app = await startTestApp();
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  ({ default: User } = await import("../src/models/user.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  amina = await createUser();
  clearMockOutbox();
});

const asAdmin = (req) => req.set("Authorization", admin.auth);
const ask = (body, auth) => {
  const req = request(app).post("/api/services/interest");
  if (auth) req.set("Authorization", auth);
  return req.send({ language: "en", name: "Amina Rahman", email: amina.user.email, message: "We need a family trip plan for December.", ...body });
};

test("a signed-in customer's enquiry is on their account, with its reference, details and timeline", async () => {
  const res = await ask({ service: "travel", details: { dates: "20-27 Dec", travellers: "2 adults, 1 child", budget: "৳3 lakh", moving: "not for travel" } }, amina.auth);
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.reference, "TRV-1001");
  assert.equal(res.body.signedIn, true);

  const list = await request(app).get("/api/services/enquiries").set("Authorization", amina.auth);
  assert.equal(list.status, 200);
  assert.equal(list.body.enquiries.length, 1);
  assert.equal(list.body.enquiries[0].status, "new");

  const one = await request(app).get("/api/services/enquiries/trv-1001").set("Authorization", amina.auth); // any letter case
  assert.equal(one.status, 200);
  const e = one.body.enquiry;
  // Only the travel questions are kept ("moving" belongs to relocation).
  assert.deepEqual(e.details, { dates: "20-27 Dec", travellers: "2 adults, 1 child", budget: "৳3 lakh" });
  assert.deepEqual(e.timeline.map((h) => h.status), ["new"]);
  assert.ok(new Date(e.replyDueAt) > new Date());
  for (const hidden of ["notes", "history", "assignedTo", "user"]) assert.equal(hidden in e, false, hidden);
});

test("a visitor's enquiry joins their account once the same email is verified", async () => {
  await ask({ service: "medical", message: "Knee surgery for my mother, which hospitals?" });
  // Not verified yet: it stays hidden, and the page says one is waiting for verification.
  let list = await request(app).get("/api/services/enquiries").set("Authorization", amina.auth);
  assert.equal(list.body.enquiries.length, 0);
  assert.equal(list.body.waitingForVerification, 1);
  await User.updateOne({ _id: amina.user._id }, { emailVerified: true });
  list = await request(app).get("/api/services/enquiries").set("Authorization", amina.auth);
  assert.equal(list.body.enquiries.length, 1);
  assert.equal(String((await ServiceInterest.findOne()).user), String(amina.user._id));
});

test("customers only ever reach their own enquiries", async () => {
  await ask({ service: "jobs" }, amina.auth);
  const other = await createUser();
  for (const [method, path, body] of [
    ["get", "/api/services/enquiries/JOB-1001"],
    ["post", "/api/services/enquiries/JOB-1001/messages", { body: "Hello there" }],
    ["post", "/api/services/enquiries/JOB-1001/quote", { decision: "accept" }],
    ["post", "/api/services/enquiries/JOB-1001/cancel"],
  ]) {
    const res = await request(app)[method](path).set("Authorization", other.auth).send(body);
    assert.equal(res.status, 404, `${method} ${path}`);
  }
  assert.equal((await request(app).get("/api/services/enquiries/JOB-1001")).status, 401);
  assert.equal((await request(app).get("/api/services/enquiries").set("Authorization", other.auth)).body.enquiries.length, 0);
  // Students can't use the admin case pages.
  const id = (await ServiceInterest.findOne())._id;
  assert.equal((await request(app).get(`/api/admin/service-waitlist/${id}`).set("Authorization", amina.auth)).status, 403);
  assert.equal((await request(app).post(`/api/admin/service-waitlist/${id}/notes`).set("Authorization", amina.auth).send({ body: "x note" })).status, 403);
});

test("the full case: question, reply, private note, estimate, decision, completion; the customer hears about each step", async () => {
  await ask({ service: "medical", message: "My father needs a knee replacement. What are the options?" }, amina.auth);
  const id = String((await ServiceInterest.findOne())._id);
  const url = `/api/admin/service-waitlist/${id}`;

  // 1. The team asks a question: "waiting for your reply"; the customer gets a notification and an email.
  clearMockOutbox();
  let res = await asAdmin(request(app).post(`${url}/messages`)).send({ body: "Could you share his recent X-ray report summary and age?", askCustomer: true });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.enquiry.status, "waiting-customer");
  assert.ok(res.body.enquiry.firstReplyAt);
  const note = await Notification.findOne({ user: amina.user._id, type: "service-enquiry" }).lean();
  assert.match(note.title, /New message about your enquiry MED-1001/);
  assert.equal(note.link, "/enquiries/MED-1001");
  assert.ok(getMockOutbox().some((m) => m.to === amina.user.email));

  // 2. A private note: admins see it, the customer never does.
  res = await asAdmin(request(app).post(`${url}/notes`)).send({ body: "Prefers Chennai. Budget around 8 lakh." });
  assert.equal(res.body.enquiry.notes.length, 1);

  // 3. The customer replies: back to "under review", admins told.
  res = await request(app).post("/api/services/enquiries/MED-1001/messages").set("Authorization", amina.auth).send({ body: "He is 67. The report says severe osteoarthritis." });
  assert.equal(res.status, 201);
  assert.equal(res.body.enquiry.status, "under-review");
  assert.equal(JSON.stringify(res.body).includes("Prefers Chennai"), false);
  assert.ok(await Notification.exists({ user: admin.user._id, title: /replied on MED-1001/ }));

  // 4. An estimate in taka: "waiting for your decision".
  res = await asAdmin(request(app).put(`${url}/quote`)).send({
    title: "Coordination for knee replacement in Chennai", amount: 25000, includes: ["Hospital shortlist", "Visa letter"],
    excludes: ["Hospital bill", "Flights"], validUntil: "2099-01-31",
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.enquiry.status, "awaiting-decision");
  assert.ok(await Notification.exists({ user: amina.user._id, title: /An estimate for your enquiry MED-1001/ }));
  let mine = (await request(app).get("/api/services/enquiries/MED-1001").set("Authorization", amina.auth)).body.enquiry;
  assert.equal(mine.needsAction, true);
  assert.deepEqual(mine.quote.excludes, ["Hospital bill", "Flights"]);

  // 5. The customer accepts: "in progress".
  res = await request(app).post("/api/services/enquiries/MED-1001/quote").set("Authorization", amina.auth).send({ decision: "accept" });
  assert.equal(res.status, 200);
  assert.equal(res.body.enquiry.status, "in-progress");
  assert.equal(res.body.enquiry.quote.status, "accepted");
  assert.equal((await request(app).post("/api/services/enquiries/MED-1001/quote").set("Authorization", amina.auth).send({ decision: "decline" })).status, 400);
  assert.equal((await asAdmin(request(app).put(`${url}/quote`)).send({ title: "New price", amount: 1 })).status, 400); // accepted: can't be replaced

  // 6. The team completes it with a next step and a reason; the customer sees the step, not the reason.
  res = await asAdmin(request(app).patch(url)).send({ status: "completed", reason: "Appointment confirmed by the hospital", nextStep: "Your appointment letter is in your email. Bring all reports." });
  assert.equal(res.body.enquiry.status, "completed");
  mine = (await request(app).get("/api/services/enquiries/MED-1001").set("Authorization", amina.auth)).body.enquiry;
  assert.deepEqual(mine.timeline.map((h) => h.status), ["new", "waiting-customer", "under-review", "awaiting-decision", "in-progress", "completed"]);
  assert.equal(mine.nextStep, "Your appointment letter is in your email. Bring all reports.");
  assert.equal(JSON.stringify(mine).includes("Appointment confirmed by the hospital"), false);
  assert.equal(mine.messages.length, 3); // the automatic acknowledgement, the question, the reply
  assert.equal(mine.messages.filter((m) => m.auto).length, 1);

  // Closed: no more replies; a new request for the same service is a NEW enquiry.
  assert.equal((await request(app).post("/api/services/enquiries/MED-1001/messages").set("Authorization", amina.auth).send({ body: "One more thing" })).status, 400);
  res = await ask({ service: "medical", message: "Now a heart check-up for my mother, please." }, amina.auth);
  assert.equal(res.body.reference, "MED-1002");

  // Every admin step is in the activity log, without the message texts.
  const logs = await AuditLog.find({ targetType: "service-interest" }).lean();
  assert.deepEqual(logs.map((l) => l.action).sort(), ["service-enquiry.message", "service-enquiry.note", "service-enquiry.quote", "service-enquiry.updated"]);
  assert.equal(JSON.stringify(logs).includes("X-ray"), false);
});

test("declining, withdrawing, expired estimates and cancelling", async () => {
  await ask({ service: "relocation", message: "We want to move to Canada as a family of four." }, amina.auth);
  const id = String((await ServiceInterest.findOne())._id);
  const url = `/api/admin/service-waitlist/${id}`;
  const quote = { title: "Family sponsorship file review", amount: 12000, validUntil: "2099-01-01" };

  await asAdmin(request(app).put(`${url}/quote`)).send(quote);
  let res = await request(app).post("/api/services/enquiries/REL-1001/quote").set("Authorization", amina.auth).send({ decision: "decline", reason: "Too expensive for us now" });
  assert.equal(res.body.enquiry.status, "under-review");
  assert.equal(res.body.enquiry.quote.declineReason, "Too expensive for us now");

  // A withdrawn estimate disappears for the customer.
  await asAdmin(request(app).put(`${url}/quote`)).send({ ...quote, amount: 9000 });
  res = await asAdmin(request(app).delete(`${url}/quote`));
  assert.equal(res.body.enquiry.quote.status, "withdrawn");
  assert.equal((await request(app).get("/api/services/enquiries/REL-1001").set("Authorization", amina.auth)).body.enquiry.quote, null);

  // An expired estimate can't be accepted.
  await asAdmin(request(app).put(`${url}/quote`)).send({ ...quote, validUntil: "2020-01-01" });
  res = await request(app).post("/api/services/enquiries/REL-1001/quote").set("Authorization", amina.auth).send({ decision: "accept" });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /expired/);

  // Bad estimates are refused.
  assert.equal((await asAdmin(request(app).put(`${url}/quote`)).send({ title: "x", amount: 10 })).status, 400);
  assert.equal((await asAdmin(request(app).put(`${url}/quote`)).send({ title: "Fine title", amount: -5 })).status, 400);

  // The customer cancels: the open estimate goes too.
  res = await request(app).post("/api/services/enquiries/REL-1001/cancel").set("Authorization", amina.auth);
  assert.equal(res.body.enquiry.status, "cancelled");
  assert.ok(await Notification.exists({ user: admin.user._id, title: /cancelled enquiry REL-1001/ }));
  assert.equal((await request(app).post("/api/services/enquiries/REL-1001/cancel").set("Authorization", amina.auth)).status, 400);
});

test("a visitor (no account) gets the team's messages by email, with how to follow the enquiry", async () => {
  await ask({ service: "academic", email: "lecturer@test.local", name: "Dr Karim", message: "Postdoc options in Germany for chemistry?" });
  const id = String((await ServiceInterest.findOne())._id);
  clearMockOutbox();
  await asAdmin(request(app).post(`/api/admin/service-waitlist/${id}/messages`)).send({ body: "Which research area exactly?" });
  const mail = getMockOutbox().find((m) => m.to === "lecturer@test.local");
  assert.ok(mail);
  assert.match(mail.text, /Which research area exactly\?/);
  assert.match(mail.text, /My enquiries/);
  assert.equal((await ServiceInterest.findById(id)).status, "acknowledged"); // the first reply
});

test("admin lists: views, search, overdue, assignment to admins only", async () => {
  const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000); // past 2 working days, whatever today is
  await ServiceInterest.create({ reference: "JOB-1001", number: 1001, service: "jobs", name: "Rafiq", email: "rafiq@test.local", createdAt: old, lastActivityAt: old });
  await ServiceInterest.create({ reference: "JOB-1002", number: 1002, service: "jobs", name: "Mitu", email: "mitu@test.local", status: "waiting-customer", firstReplyAt: new Date() });
  await ServiceInterest.create({ reference: "JOB-1003", number: 1003, service: "jobs", name: "Sumi", email: "sumi@test.local", status: "closed" });

  const list = async (q) => (await asAdmin(request(app).get(`/api/admin/service-waitlist?service=jobs&${q}`))).body;
  assert.deepEqual((await list("view=open")).entries.map((e) => e.reference).sort(), ["JOB-1001", "JOB-1002"]);
  assert.deepEqual((await list("view=overdue")).entries.map((e) => e.reference), ["JOB-1001"]);
  assert.equal((await list("view=open")).entries.find((e) => e.reference === "JOB-1001").overdue, true);
  assert.deepEqual((await list("view=waiting")).entries.map((e) => e.reference), ["JOB-1002"]);
  assert.deepEqual((await list("view=closed")).entries.map((e) => e.reference), ["JOB-1003"]);
  assert.deepEqual((await list("q=mitu")).entries.map((e) => e.reference), ["JOB-1002"]);
  assert.equal((await list("q=.*")).entries.length, 0); // searched as text, not as a pattern

  const id = String((await ServiceInterest.findOne({ reference: "JOB-1001" }))._id);
  let res = await asAdmin(request(app).patch(`/api/admin/service-waitlist/${id}`)).send({ assignedTo: String(amina.user._id) });
  assert.equal(res.status, 400); // not an admin
  res = await asAdmin(request(app).patch(`/api/admin/service-waitlist/${id}`)).send({ assignedTo: String(admin.user._id) });
  assert.equal(res.body.enquiry.assignedTo.fullName, admin.user.fullName);
  assert.equal(res.body.admins.length, 1);
  assert.equal((await asAdmin(request(app).patch(`/api/admin/service-waitlist/${id}`)).send({})).status, 400);
  assert.equal((await asAdmin(request(app).get("/api/admin/service-waitlist/not-an-id"))).status, 404);
});

test("my data export has my enquiries and messages, without the team's notes", async () => {
  await ask({ service: "travel" }, amina.auth);
  const entry = await ServiceInterest.findOne();
  entry.notes.push({ body: "Internal: price sensitive" });
  entry.messages.push({ from: "team", body: "Here are three ideas." });
  await entry.save();
  const data = JSON.parse((await request(app).get("/api/account/export").set("Authorization", amina.auth)).text);
  assert.equal(data.serviceWaitlists[0].reference, "TRV-1001");
  assert.equal(data.serviceWaitlists[0].messages.at(-1).body, "Here are three ideas."); // after the automatic acknowledgement
  assert.equal(JSON.stringify(data).includes("price sensitive"), false);
});

test("the migration gives older requests references and history, removes the old unique index, and can be undone", async () => {
  const { planEnquiryMigration, applyEnquiryMigration, rollbackEnquiryMigration } = await import("../src/utils/migrateEnquiries.js");
  await ServiceInterest.syncIndexes();
  await ServiceInterest.collection.createIndex({ service: 1, email: 1 }, { unique: true, name: "service_1_email_1" });
  const raw = ServiceInterest.collection; // written as the old waitlist did, without the new fields
  const t0 = new Date("2026-11-01T10:00:00Z");
  await raw.insertMany([
    { service: "medical", name: "Old One", email: "one@test.local", status: "contacted", contactedAt: new Date("2026-11-02T10:00:00Z"), createdAt: t0, updatedAt: t0 },
    { service: "travel", name: "Old Two", email: "two@test.local", status: "new", createdAt: new Date("2026-11-05T10:00:00Z"), updatedAt: new Date("2026-11-05T10:00:00Z") },
  ]);
  await ServiceInterest.create({ reference: "JOB-1005", number: 1005, service: "jobs", name: "New", email: "new@test.local", history: [{ status: "new" }] });

  const plan = await planEnquiryMigration();
  assert.equal(plan.entries.length, 2);
  assert.equal(plan.dropIndex, true);
  const log = await applyEnquiryMigration(plan);
  const one = await ServiceInterest.findOne({ email: "one@test.local" }).lean();
  assert.equal(one.reference, "MED-1006"); // after the newest number in use, oldest first
  assert.equal(one.status, "acknowledged");
  assert.deepEqual(one.history.map((h) => h.status), ["new", "acknowledged"]);
  assert.equal((await ServiceInterest.findOne({ email: "two@test.local" }).lean()).reference, "TRV-1007");
  assert.equal((await ServiceInterest.collection.indexes()).some((i) => i.name === "service_1_email_1"), false);
  // Running it again changes nothing.
  const again = await planEnquiryMigration();
  assert.equal(again.entries.length, 0);
  assert.equal(again.dropIndex, false);

  assert.equal(await rollbackEnquiryMigration(log), 2);
  const back = await ServiceInterest.findOne({ email: "one@test.local" }).lean();
  assert.equal(back.status, "contacted");
  assert.equal(back.reference, null);
});
