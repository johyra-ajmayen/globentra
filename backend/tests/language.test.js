// Module 25: each account has a language; notifications and emails the server writes use it.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf } from "./helpers.js";

let app, Notification, User, Application, getMockOutbox, clearMockOutbox, sendDeadlineReminders, translator, DICTIONARIES;
before(async () => {
  app = await startTestApp();
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: User } = await import("../src/models/user.js"));
  ({ default: Application } = await import("../src/models/application.js"));
  ({ getMockOutbox, clearMockOutbox } = await import("../src/utils/email.js"));
  ({ sendDeadlineReminders } = await import("../src/utils/notify.js"));
  ({ translator, DICTIONARIES } = await import("../src/utils/messages.js"));
  await Notification.init();
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  clearMockOutbox();
});

const DAY = 24 * 60 * 60 * 1000;
const bangla = async (extra) => {
  const who = await createUser(extra);
  await User.updateOne({ _id: who.user._id }, { language: "bn" });
  return who;
};
const notes = async (who) => (await request(app).get("/api/notifications").set("Authorization", who.auth)).body.notifications;
const mailTo = (who) => getMockOutbox().filter((e) => e.to === who.user.email);
const submit = (who, body = {}) =>
  request(app).post("/api/document-requests").set("Authorization", who.auth)
    .send({ serviceType: "make", title: "My SOP", userNotes: "Please draft it", ...body });
const review = (admin, id, body) => request(app).put(`/api/admin/document-requests/${id}`).set("Authorization", admin.auth).send(body);

test("every server text exists in Bangla with the same {placeholders}", () => {
  const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const [key, text] of Object.entries(DICTIONARIES.en)) {
    assert.ok(key in DICTIONARIES.bn, `missing in Bangla: ${key}`);
    assert.deepEqual(holes(DICTIONARIES.bn[key]), holes(text), key);
  }
  assert.equal(translator("fr")("search.all"), "All opportunities"); // unknown language -> English
});

test("the language is saved on the account: at sign-up and from the profile", async () => {
  const reg = await request(app).post("/api/auth/register")
    .send({ fullName: "Rafi Test", email: "rafi@test.local", password: "password123", language: "bn" });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.language, "bn");
  // The verification email is in Bangla too.
  const [mail] = getMockOutbox().filter((e) => e.to === "rafi@test.local");
  assert.equal(mail.subject, "আপনার GLOBENTRA ইমেইল যাচাই করুন");
  assert.match(mail.text, /^প্রিয় Rafi Test,/);
  assert.match(mail.text, /\/verify-email\?token=[a-f0-9]{64}/);

  const plain = await request(app).post("/api/auth/register")
    .send({ fullName: "Mina Test", email: "mina@test.local", password: "password123" });
  assert.equal(plain.body.user.language, "en"); // default

  const bad = await request(app).post("/api/auth/register")
    .send({ fullName: "X Test", email: "x@test.local", password: "password123", language: "fr" });
  assert.equal(bad.status, 400);

  const auth = `Bearer ${plain.body.token}`;
  const patch = (body) => request(app).patch("/api/auth/profile").set("Authorization", auth).send(body);
  assert.equal((await patch({ language: "bn" })).body.user.language, "bn");
  assert.equal((await patch({ fullName: "Mina Rahman" })).body.user.language, "bn"); // name alone keeps it
  assert.equal((await patch({ language: "fr" })).status, 400);
  assert.equal((await patch({})).status, 400);
  assert.equal((await patch({ role: "admin", language: "en" })).body.user.role, "applicant");
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", auth)).body.user.language, "en");
});

test("password reset email in the person's language", async () => {
  const a = await bangla();
  await request(app).post("/api/auth/forgot-password").send({ email: a.user.email }).expect(200);
  const [mail] = mailTo(a);
  assert.equal(mail.subject, "আপনার GLOBENTRA পাসওয়ার্ড রিসেট করুন");
  assert.match(mail.text, /\/reset-password\?token=[a-f0-9]{64}/);
});

test("review updates reach a Bangla reader in Bangla; English-reading admins get English", async () => {
  const a = await bangla();
  const admin = await createUser({ role: "admin" });
  const { body } = await submit(a);

  assert.equal((await notes(admin))[0].title, "New drafting request"); // unchanged English for this admin

  await review(admin, body.request._id, { status: "needs-info" }).expect(200);
  const upload = await attachPdf(request(app).post("/api/admin/document-requests/upload").set("Authorization", admin.auth), "sop.pdf");
  await review(admin, body.request._id, { status: "completed", correctedFile: { fileUrl: upload.body.fileUrl, fileName: "sop.pdf" } }).expect(200);

  const [completed, needsInfo] = await notes(a);
  assert.equal(needsInfo.title, "আরও তথ্য প্রয়োজন: My SOP");
  assert.equal(completed.title, "রিভিউ সম্পন্ন: My SOP");
  assert.match(completed.message, /ডাউনলোডের জন্য প্রস্তুত/);

  const subjects = mailTo(a).filter((e) => !/যাচাই|Verify/.test(e.subject)).map((e) => e.subject).sort();
  assert.deepEqual(subjects, ["GLOBENTRA: আরও তথ্য প্রয়োজন: My SOP", "GLOBENTRA: রিভিউ সম্পন্ন: My SOP"]);
  const mail = mailTo(a).find((e) => e.subject.includes("রিভিউ সম্পন্ন"));
  assert.match(mail.text, /GLOBENTRA খুলুন: http.*\/document-studio\?tab=requests/);
  assert.match(mail.text, /ইমেইলগুলো বন্ধ করতে পারেন/);
});

test("a Bangla-reading admin gets admin notifications in Bangla", async () => {
  const a = await createUser();
  const admin = await bangla({ role: "admin" });
  await submit(a).expect(201);
  const [note] = await notes(admin);
  assert.equal(note.title, "নতুন অনুরোধ: নতুন করে তৈরি (ড্রাফটিং)");
});

test("payments, refunds, deadline reminders and new matches in Bangla", async () => {
  const a = await bangla();
  const admin = await createUser({ role: "admin" });
  await request(app).put("/api/admin/pricing/make").set("Authorization", admin.auth).send({ amount: 1500 }).expect(200);
  const { body } = await submit(a);
  await request(app).post(`/api/orders/${body.order._id}/pay`).set("Authorization", a.auth).send({ outcome: "success" }).expect(200);
  await request(app).post(`/api/admin/orders/${body.order._id}/refund`).set("Authorization", admin.auth).send({ reason: "Test" }).expect(200);
  const [refund, paid] = await notes(a);
  assert.equal(paid.title, "পেমেন্ট পাওয়া গেছে: BDT 1,500");
  assert.match(paid.message, /পাওয়া গেছে। রেফারেন্স/); // no "test mode" wording any more
  assert.equal(refund.title, "রিফান্ড: BDT 1,500");
  assert.match(refund.message, /কারণ: Test।/);

  // Deadline reminder (a week away), with Bangla date and count.
  await Application.create({ user: a.user._id, title: "DAAD", status: "preparing", deadline: new Date(Date.now() + 5 * DAY), checklist: [{ label: "CV", done: false }, { label: "SOP", done: false }] });
  await sendDeadlineReminders();
  const reminder = (await notes(a)).find((n) => n.type === "application-deadline");
  assert.equal(reminder.title, "ডেডলাইন প্রায় এক সপ্তাহ পর: DAAD");
  assert.match(reminder.message, /চেকলিস্টের ২টি কাজ এখনও বাকি/);
  assert.match(reminder.message, /[০-৯]/); // the date in Bangla digits

  // Saved search: its automatic name, and the alert when a match is published.
  const saved = await request(app).post("/api/saved-searches").set("Authorization", a.auth).send({ filters: { funding: "fully-funded", degree: "master", country: "Germany" } });
  assert.equal(saved.body.search.name, "সম্পূর্ণ অর্থায়িত · স্নাতকোত্তর · Germany");
  await request(app).post("/api/admin/opportunities").set("Authorization", admin.auth).send({
    title: "DAAD Master", type: "scholarship", country: "Germany", description: "A long enough description for testing.",
    officialLink: "https://example.com/daad", degreeLevels: ["master"], fundingType: "fully-funded", status: "published",
  }).expect(201);
  const match = (await notes(a)).find((n) => n.type === "opportunity-match");
  assert.equal(match.title, "নতুন মিল: DAAD Master");
  assert.match(match.message, /সংরক্ষিত সার্চ "সম্পূর্ণ অর্থায়িত · স্নাতকোত্তর · Germany"-এর সাথে মিলেছে/);
});
