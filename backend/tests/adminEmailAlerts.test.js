// Admin email alerts: a new enquiry, a customer's reply, an estimate decision, a cancellation and a
// Contact-page message also reach the admins' inbox, so nothing waits unseen in the dashboard.
// The email says what happened and links to the case, but never copies what the customer wrote
// (a medical question, family plans): that stays in the signed-in admin area.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { clearMockOutbox, getMockOutbox } from "../src/utils/email.js";

let app, User, ServiceInterest;
let admin, quietAdmin, amina;

before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  quietAdmin = await createUser({ role: "admin" });
  await User.updateOne({ _id: quietAdmin.user._id }, { $set: { emailNotifications: false } }); // turned emails off
  amina = await createUser();
  clearMockOutbox();
});

const PRIVATE = "Knee surgery for my mother after her fall";
const emailsTo = (address) => getMockOutbox().filter((m) => m.to === address);
const ask = (body = {}, auth) => {
  const req = request(app).post("/api/services/interest");
  if (auth) req.set("Authorization", auth);
  return req.send({ language: "en", name: "Amina Rahman", email: amina.user.email, service: "medical", message: PRIVATE, ...body });
};

test("a new enquiry emails the admins (who keep emails on): who, which service, the reference and a link, not the details", async () => {
  const res = await ask();
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const entry = await ServiceInterest.findOne({ reference: res.body.reference });

  const [alert, ...more] = emailsTo(admin.user.email);
  assert.equal(more.length, 0);
  assert.match(alert.subject, /Amina Rahman asked for help: medical treatment/);
  assert.match(alert.text, new RegExp(`Enquiry ${res.body.reference} \\(medical treatment\\)`));
  assert.ok(alert.text.includes(`/admin/service-waitlist?case=${entry._id}`), alert.text);
  assert.equal(alert.text.includes(PRIVATE), false); // the customer's words stay in the admin area
  assert.equal(alert.text.includes("Knee"), false);

  assert.equal(emailsTo(quietAdmin.user.email).length, 0); // this admin turned emails off
  assert.equal(emailsTo(amina.user.email).length, 1); // the customer's own confirmation, as before
});

test("a customer's reply, estimate decision and cancellation email the admins too, without their words", async () => {
  await ask({}, amina.auth);
  const entry = await ServiceInterest.findOne({});
  // The team sends an estimate (as the admin case page does).
  entry.quote = { title: "Hospital options and estimate", amount: 25000, currency: "BDT", status: "proposed" };
  entry.markModified("quote");
  await entry.save();
  clearMockOutbox();

  let res = await request(app).post(`/api/services/enquiries/${entry.reference}/messages`).set("Authorization", amina.auth)
    .send({ body: "She is 67. The report says severe osteoarthritis." });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  let [alert] = emailsTo(admin.user.email);
  assert.match(alert.subject, new RegExp(`Amina Rahman replied on ${entry.reference}`));
  assert.equal(alert.text.includes("osteoarthritis"), false);

  clearMockOutbox();
  res = await request(app).post(`/api/services/enquiries/${entry.reference}/quote`).set("Authorization", amina.auth)
    .send({ decision: "decline", reason: "Too expensive for us now" });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  [alert] = emailsTo(admin.user.email);
  assert.match(alert.subject, /declined the estimate/);
  assert.equal(alert.text.includes("Too expensive"), false);

  clearMockOutbox();
  res = await request(app).post(`/api/services/enquiries/${entry.reference}/cancel`).set("Authorization", amina.auth);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  [alert] = emailsTo(admin.user.email);
  assert.match(alert.subject, /cancelled enquiry/);
  assert.equal(emailsTo(quietAdmin.user.email).length, 0);
});

test("a Contact-page message emails the admins without copying it; customers get no admin alerts", async () => {
  const res = await request(app).post("/api/contact").send({
    name: "Karim Hossain", email: "karim@example.org", subject: "Visa question for my son", message: "My son got an offer in Germany, what papers does he need?",
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const [alert] = emailsTo(admin.user.email);
  assert.match(alert.subject, /New message from Karim Hossain/);
  assert.match(alert.text, /contact form/);
  assert.ok(alert.text.includes("/admin/messages"));
  assert.equal(alert.text.includes("Germany"), false);
  assert.equal(alert.text.includes("Visa question"), false);
  assert.equal(emailsTo(amina.user.email).length, 0); // not an admin: no alert

  // The in-app notification is unchanged: the dashboard still shows the subject.
  const { default: Notification } = await import("../src/models/notification.js");
  const note = await Notification.findOne({ user: admin.user._id, type: "contact-message" });
  assert.equal(note.message, "Visa question for my son");
});

test("an inactive admin gets no alert email", async () => {
  await User.updateOne({ _id: admin.user._id }, { $set: { isActive: false } });
  await ask();
  assert.equal(emailsTo(admin.user.email).length, 0);
});
