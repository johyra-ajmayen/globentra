// Module 31: the business's contact details (admin-edited, shown publicly) and the
// Contact page's messages (stored, admins alerted, handled in Admin -> Messages).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, ContactMessage, Notification, AuditLog;
before(async () => {
  app = await startTestApp();
  ({ default: ContactMessage } = await import("../src/models/contactMessage.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const DETAILS = {
  operatorName: "GLOBENTRA Education Services", email: "Hello@Globentra.example", phone: "+880 1700-000000",
  address: "House 1, Road 2, Dhanmondi, Dhaka 1205, Bangladesh", officeHours: "Sun–Thu, 10am–6pm",
  facebookUrl: "https://facebook.com/globentra",
};
const MESSAGE = { name: "Amina Rahman", email: "amina@example.org", subject: "Question about SOP review", message: "How long does a review usually take?" };
const send = (body) => request(app).post("/api/contact").send(body);

test("contact details: empty until an admin saves them; then public, without who edited them", async () => {
  const empty = await request(app).get("/api/site-info");
  assert.equal(empty.status, 200);
  assert.equal(empty.body.complete, false);
  assert.equal(empty.body.info.email, "");

  const admin = await createUser({ role: "admin" });
  const saved = await request(app).put("/api/admin/site-info").set("Authorization", admin.auth).send(DETAILS);
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.complete, true);

  const pub = await request(app).get("/api/site-info");
  assert.equal(pub.body.info.email, "hello@globentra.example"); // stored in lower case
  assert.equal(pub.body.info.operatorName, DETAILS.operatorName);
  assert.equal(pub.body.complete, true);
  assert.equal(JSON.stringify(pub.body).includes("updatedBy"), false);
  assert.ok(await AuditLog.exists({ action: "site.update" }));
});

test("contact details: only admins can change them, and bad values are refused", async () => {
  const student = await createUser();
  const admin = await createUser({ role: "admin" });
  assert.equal((await request(app).put("/api/admin/site-info").set("Authorization", student.auth).send(DETAILS)).status, 403);
  assert.equal((await request(app).put("/api/admin/site-info").send(DETAILS)).status, 401);
  const put = (body) => request(app).put("/api/admin/site-info").set("Authorization", admin.auth).send({ ...DETAILS, ...body });
  assert.equal((await put({ email: "not-an-email" })).status, 400);
  assert.equal((await put({ phone: "call me" })).status, 400);
  assert.equal((await put({ facebookUrl: "javascript:alert(1)" })).status, 400);
  assert.equal((await put({ facebookUrl: "http://facebook.com/x" })).status, 400); // https only
  assert.equal((await put({ isAdmin: true })).status, 400); // unknown fields are refused
  assert.equal((await put({ email: "", phone: "" })).status, 200); // fields may be cleared
});

test("contact form: saves the message and alerts every admin, in their language", async () => {
  const admin = await createUser({ role: "admin" });
  const res = await send({ ...MESSAGE, language: "bn" });
  assert.equal(res.status, 201);
  assert.match(res.body.message, /reached our team/);
  const saved = await ContactMessage.findOne().lean();
  assert.equal(saved.subject, MESSAGE.subject);
  assert.equal(saved.status, "new");
  assert.equal(saved.language, "bn");
  const alert = await Notification.findOne({ user: admin.user._id, type: "contact-message" }).lean();
  assert.match(alert.title, /Amina Rahman/);
  assert.equal(alert.link, "/admin/messages");
});

test("contact form: checks the input, ignores bots, and limits repeat senders", async () => {
  assert.equal((await send({ ...MESSAGE, email: "nope" })).status, 400);
  assert.equal((await send({ ...MESSAGE, message: "hi" })).status, 400);
  assert.equal((await send({ ...MESSAGE, name: "" })).status, 400);
  // A bot fills the hidden "website" field: it is told "thank you", but nothing is kept.
  assert.equal((await send({ ...MESSAGE, website: "https://spam.example" })).status, 201);
  assert.equal(await ContactMessage.countDocuments(), 0);
  // 5 per hour per address (the failed and bot attempts above already count).
  let last;
  for (let i = 0; i < 3; i += 1) last = await send(MESSAGE);
  assert.equal(last.status, 429);
});

test("admin inbox: list with counts, mark handled / reopen, delete; students cannot see it", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();
  const one = await ContactMessage.create(MESSAGE);
  await ContactMessage.create({ ...MESSAGE, subject: "Second question" });

  assert.equal((await request(app).get("/api/admin/messages").set("Authorization", student.auth)).status, 403);
  const list = await request(app).get("/api/admin/messages").set("Authorization", admin.auth);
  assert.equal(list.body.total, 2);
  assert.deepEqual(list.body.counts, { new: 2, handled: 0 });

  const handled = await request(app).patch(`/api/admin/messages/${one._id}`).set("Authorization", admin.auth).send({ status: "handled" });
  assert.equal(handled.status, 200);
  assert.equal(handled.body.message.status, "handled");
  assert.equal(handled.body.message.handledBy.fullName, admin.user.fullName);
  const onlyNew = await request(app).get("/api/admin/messages?status=new").set("Authorization", admin.auth);
  assert.deepEqual(onlyNew.body.messages.map((m) => m.subject), ["Second question"]);
  assert.equal((await request(app).patch(`/api/admin/messages/${one._id}`).set("Authorization", admin.auth).send({ status: "weird" })).status, 400);

  const del = await request(app).delete(`/api/admin/messages/${one._id}`).set("Authorization", admin.auth);
  assert.equal(del.status, 200);
  assert.equal(await ContactMessage.countDocuments(), 1);
  assert.equal((await request(app).delete(`/api/admin/messages/${one._id}`).set("Authorization", admin.auth)).status, 404);
  assert.ok(await AuditLog.exists({ action: "contact.delete" }));
});
