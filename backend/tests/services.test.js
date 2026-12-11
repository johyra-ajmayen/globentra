// Upcoming services (Phase 6): the public waitlist form and Admin -> Service waitlist.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, ServiceInterest, Notification, AuditLog;
let admin;

before(async () => {
  app = await startTestApp();
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
});

const join = (body) => request(app).post("/api/services/interest").send({ language: "en", ...body });
const asAdmin = (req) => req.set("Authorization", admin.auth);

test("anyone can join a waitlist; admins are told once; joining again updates the details", async () => {
  let res = await join({ service: "medical", name: "Rahim Uddin", email: "Rahim@Test.local", phone: "+880 1700-000000", country: "India", message: "Knee surgery for my father" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.match(res.body.message, /on the list/);
  const saved = await ServiceInterest.findOne({ email: "rahim@test.local" }).lean();
  assert.equal(saved.service, "medical");
  assert.equal(saved.country, "India");
  assert.equal(saved.status, "new");
  const notes = await Notification.find({ user: admin.user._id, type: "service-interest" }).lean();
  assert.equal(notes.length, 1);
  assert.match(notes[0].title, /Rahim Uddin joined the medical treatment waitlist/);
  assert.equal(notes[0].link, "/admin/service-waitlist?service=medical");

  res = await join({ service: "medical", name: "Rahim Uddin", email: "rahim@test.local", country: "Thailand" });
  assert.equal(res.status, 201);
  assert.equal(await ServiceInterest.countDocuments(), 1);
  assert.equal((await ServiceInterest.findOne().lean()).country, "Thailand");
  assert.equal(await Notification.countDocuments({ type: "service-interest" }), 1); // no second alert

  // Another service is a separate entry.
  res = await join({ service: "travel", name: "Rahim Uddin", email: "rahim@test.local" });
  assert.equal(await ServiceInterest.countDocuments(), 2);
});

test("bad input is refused; a bot filling the hidden field is thanked but nothing is kept", async () => {
  assert.equal((await join({ service: "spaceflight", name: "A B", email: "a@test.local" })).status, 400);
  assert.equal((await join({ service: "jobs", name: "A", email: "a@test.local" })).status, 400);
  assert.equal((await join({ service: "jobs", name: "Anika", email: "not-an-email" })).status, 400);
  assert.equal((await join({ service: "jobs", name: "Anika", email: "a@test.local", phone: "call me <script>" })).status, 400);
  const bot = await join({ service: "jobs", name: "Bot Bot", email: "bot@test.local", website: "https://spam.example" });
  assert.equal(bot.status, 201);
  assert.equal(await ServiceInterest.countDocuments(), 0);
});

test("admin lists by service with counts, marks contacted, deletes; audited without personal details", async () => {
  // (Made directly: the form allows 10 sign-ups per hour from one address.)
  await ServiceInterest.create({ service: "jobs", name: "Anika Islam", email: "anika@test.local", country: "Japan" });
  await ServiceInterest.create({ service: "jobs", name: "Tanvir Ahmed", email: "tanvir@test.local" });
  await ServiceInterest.create({ service: "academic", name: "Dr Nusrat", email: "nusrat@test.local" });

  let res = await asAdmin(request(app).get("/api/admin/service-waitlist?service=jobs"));
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 2);
  assert.deepEqual(res.body.counts.jobs, { total: 2, new: 2 });
  assert.deepEqual(res.body.counts.academic, { total: 1, new: 1 });
  assert.deepEqual(res.body.counts.medical, { total: 0, new: 0 });

  const id = res.body.entries.find((e) => e.email === "anika@test.local")._id;
  res = await asAdmin(request(app).patch(`/api/admin/service-waitlist/${id}`)).send({ status: "contacted" });
  assert.equal(res.status, 200);
  assert.equal(res.body.entry.status, "contacted");
  assert.ok(res.body.entry.contactedAt);
  res = await asAdmin(request(app).get("/api/admin/service-waitlist?service=jobs&status=new"));
  assert.equal(res.body.total, 1);

  assert.equal((await asAdmin(request(app).patch(`/api/admin/service-waitlist/${id}`)).send({ status: "maybe" })).status, 400);
  assert.equal((await asAdmin(request(app).delete(`/api/admin/service-waitlist/${id}`))).status, 200);
  assert.equal((await asAdmin(request(app).delete(`/api/admin/service-waitlist/${id}`))).status, 404);
  assert.equal((await asAdmin(request(app).delete("/api/admin/service-waitlist/not-an-id"))).status, 404);

  const logs = await AuditLog.find({ targetType: "service-interest" }).lean();
  assert.equal(logs.length, 2);
  assert.equal(JSON.stringify(logs).includes("anika"), false);
});

test("students cannot open the admin waitlist", async () => {
  const student = await createUser();
  assert.equal((await request(app).get("/api/admin/service-waitlist").set("Authorization", student.auth)).status, 403);
  assert.equal((await request(app).get("/api/admin/service-waitlist")).status, 401);
});

test("my data: the export lists my waitlists; deleting my account removes them", async () => {
  const student = await createUser({ password: "password123" });
  await ServiceInterest.create({ service: "relocation", name: "Me Myself", email: student.user.email, country: "Canada" });
  await ServiceInterest.create({ service: "travel", name: "Someone Else", email: "other@test.local" });

  const exported = await request(app).get("/api/account/export").set("Authorization", student.auth);
  assert.equal(exported.status, 200);
  const data = JSON.parse(exported.text);
  assert.equal(data.serviceWaitlists.length, 1);
  assert.equal(data.serviceWaitlists[0].service, "relocation");

  const { removeUserAndData } = await import("../src/utils/accountDeletion.js");
  await removeUserAndData(student.user._id);
  assert.equal(await ServiceInterest.countDocuments({ email: student.user.email }), 0);
  assert.equal(await ServiceInterest.countDocuments(), 1); // other people's entries stay
});

test("the sitemap lists the services pages", async () => {
  const res = await request(app).get("/api/sitemap.xml");
  assert.match(res.text, /\/services<\/loc>/);
  assert.match(res.text, /\/services\/medical<\/loc>/);
  assert.match(res.text, /\/services\/relocation<\/loc>/);
});

test("the form is limited to 10 sign-ups per hour from one address", async () => {
  // Earlier tests in this file already used 8 of the 10.
  let last;
  for (let i = 0; i < 4; i += 1) last = await join({ service: "travel", name: "Visitor Name", email: `v${i}@test.local` });
  assert.equal(last.status, 429);
  assert.match(last.body.message, /Too many sign-ups/);
});
