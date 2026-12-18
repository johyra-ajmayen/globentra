// Services beyond study abroad (Phase 6): the public "ask for free help" form and Admin -> Service requests.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { clearMockOutbox, getMockOutbox } from "../src/utils/email.js";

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

test("anyone can ask for free help: saved with a reference, admins told, a confirmation email; asking again adds to the open enquiry", async () => {
  clearMockOutbox();
  let res = await join({ service: "medical", name: "Rahim Uddin", email: "Rahim@Test.local", phone: "+880 1700-000000", contactBy: "whatsapp", country: "India", message: "Knee surgery for my father" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.match(res.body.message, /received your request/);
  assert.equal(res.body.reference, "MED-1001");
  const saved = await ServiceInterest.findOne({ email: "rahim@test.local" }).lean();
  assert.equal(saved.service, "medical");
  assert.equal(saved.contactBy, "whatsapp");
  assert.equal(saved.country, "India");
  assert.equal(saved.status, "new");
  let notes = await Notification.find({ user: admin.user._id, type: "service-interest" }).lean();
  assert.equal(notes.length, 1);
  assert.match(notes[0].title, /Rahim Uddin asked for help: medical treatment/);
  assert.match(notes[0].message, /^MED-1001 · India · Knee surgery/);
  assert.equal(notes[0].link, `/admin/service-waitlist?case=${saved._id}`);

  // The confirmation: says when and how we reply, and repeats nothing the person typed.
  const mail = getMockOutbox().find((m) => m.to === "rahim@test.local");
  assert.ok(mail, "a confirmation email is sent");
  assert.match(mail.subject, /we received your request \(medical treatment\)/);
  assert.match(mail.text, /within 2 working days by WhatsApp/);
  assert.equal(/Rahim|Knee/.test(mail.text), false);
  assert.match(mail.text, /Your reference is MED-1001/);

  // The team replies, then the person asks again while it is open: one enquiry, the new text is a
  // message in it, the details are updated, and admins are told (no second confirmation email).
  await ServiceInterest.updateOne({ _id: saved._id }, { status: "acknowledged", contactedAt: new Date() });
  clearMockOutbox();
  res = await join({ service: "medical", name: "Rahim Uddin", email: "rahim@test.local", country: "Thailand", message: "Now we prefer Bangkok, please." });
  assert.equal(res.status, 201);
  assert.equal(res.body.reference, "MED-1001");
  assert.equal(res.body.added, true);
  assert.equal(await ServiceInterest.countDocuments(), 1);
  const again = await ServiceInterest.findOne().lean();
  assert.equal(again.country, "Thailand");
  assert.equal(again.status, "acknowledged");
  // The automatic acknowledgement from the first request, then the new message (no second acknowledgement).
  assert.deepEqual(again.messages.map((m) => [m.from, m.auto]), [["team", true], ["customer", false]]);
  assert.equal(again.messages[1].body, "Now we prefer Bangkok, please.");
  assert.equal(await Notification.countDocuments({ type: "service-interest" }), 2);
  // No second confirmation for the customer; the admin gets the alert email (tests/adminEmailAlerts.test.js).
  assert.equal(getMockOutbox().filter((m) => m.to === "rahim@test.local").length, 0);
  assert.deepEqual(getMockOutbox().map((m) => m.to), [admin.user.email]);

  // Another service is a separate request, in Bangla here.
  clearMockOutbox();
  res = await join({ service: "travel", name: "Rahim Uddin", email: "rahim@test.local", message: "A family trip to Malaysia", language: "bn" });
  assert.equal(res.body.reference, "TRV-1002"); // one number sequence across the services
  assert.equal(await ServiceInterest.countDocuments(), 2);
  assert.match(getMockOutbox()[0].subject, /অনুরোধ পেয়েছি \(ভ্রমণ\)/);
});

test("bad input is refused; a bot filling the hidden field is thanked but nothing is kept", async () => {
  const ok = { name: "Anika", email: "a@test.local", message: "I need help with a work visa" };
  assert.equal((await join({ ...ok, service: "spaceflight" })).status, 400);
  assert.equal((await join({ ...ok, service: "jobs", name: "A" })).status, 400);
  assert.equal((await join({ ...ok, service: "jobs", email: "not-an-email" })).status, 400);
  assert.equal((await join({ ...ok, service: "jobs", phone: "call me <script>" })).status, 400);
  // What they need is required now (the team has to know what to answer).
  let res = await join({ ...ok, service: "jobs", message: "help" });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /what you need/);
  // A call or WhatsApp needs a phone number.
  res = await join({ ...ok, service: "jobs", contactBy: "phone" });
  assert.equal(res.status, 400);
  assert.match(res.body.message, /phone number/);
  const bot = await join({ ...ok, service: "jobs", name: "Bot Bot", email: "bot@test.local", website: "https://spam.example" });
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
  assert.deepEqual(res.body.counts.jobs, { total: 2, new: 2, open: 2 });
  assert.deepEqual(res.body.counts.academic, { total: 1, new: 1, open: 1 });
  assert.deepEqual(res.body.counts.medical, { total: 0, new: 0, open: 0 });

  const id = res.body.entries.find((e) => e.email === "anika@test.local")._id;
  // "contacted" (from older pages) still works, and means "acknowledged".
  res = await asAdmin(request(app).patch(`/api/admin/service-waitlist/${id}`)).send({ status: "contacted" });
  assert.equal(res.status, 200);
  assert.equal(res.body.enquiry.status, "acknowledged");
  assert.ok(res.body.enquiry.contactedAt);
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

test("the form is limited to 10 requests per hour from one address", async () => {
  // (Earlier tests in this file used some of the 10 already; 11 more are surely over the limit.)
  let last;
  for (let i = 0; i < 11; i += 1) last = await join({ service: "travel", name: "Visitor Name", email: `v${i}@test.local`, message: "A trip to Nepal in spring" });
  assert.equal(last.status, 429);
  assert.match(last.body.message, /Too many requests/);
});
