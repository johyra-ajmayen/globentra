// Changing the account email: password check, a link to the NEW address, the switch only after
// that link is opened, and a notice to the OLD address. Uses MOCK email (the test outbox).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, User, AuditLog, ServiceInterest, getMockOutbox, clearMockOutbox;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ getMockOutbox, clearMockOutbox } = await import("../src/utils/email.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  clearMockOutbox();
});

const ask = (auth, body) => request(app).post("/api/auth/email-change").set("Authorization", auth).send(body);
const confirm = (token) => request(app).post("/api/auth/email-change/confirm").send({ token });
const tokenFromEmail = (to) => {
  const mail = getMockOutbox().find((e) => e.to === to);
  assert.ok(mail, `no email to ${to}`);
  return mail.text.match(/confirm-email-change\?token=([a-f0-9]{64})/)[1];
};

test("the full change: link to the new address, switch on confirm, notice to the old address", async () => {
  const { user, auth, password } = await createUser();
  const res = await ask(auth, { newEmail: "  New.Address@Example.org ", currentPassword: password });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.user.email, user.email); // nothing changed yet
  assert.equal(res.body.user.pendingEmail, "new.address@example.org");

  // Until confirmed, the old email still signs in and the new one does not.
  assert.equal((await request(app).post("/api/auth/login").send({ email: user.email, password })).status, 200);
  assert.equal((await request(app).post("/api/auth/login").send({ email: "new.address@example.org", password })).status, 401);

  // Only the hash of the token is stored.
  const stored = await User.findById(user._id).select("+emailChangeTokenHash");
  const token = tokenFromEmail("new.address@example.org");
  assert.notEqual(stored.emailChangeTokenHash, token);

  clearMockOutbox();
  const done = await confirm(token);
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(done.body.user.email, "new.address@example.org");
  assert.equal(done.body.user.pendingEmail, null);
  assert.equal(done.body.user.emailVerified, true);

  // The old address is told about the change.
  const notice = getMockOutbox().find((e) => e.to === user.email);
  assert.ok(notice);
  assert.match(notice.text, /changed to new\.address@example\.org/);

  // Sign-in now uses the new address; the existing session keeps working.
  assert.equal((await request(app).post("/api/auth/login").send({ email: "new.address@example.org", password })).status, 200);
  assert.equal((await request(app).post("/api/auth/login").send({ email: user.email, password })).status, 401);
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", auth)).body.user.email, "new.address@example.org");

  // The link works only once.
  assert.equal((await confirm(token)).status, 400);
});

test("refuses a wrong password, the same address, a taken address, and bad input", async () => {
  const { user, auth, password } = await createUser();
  const other = await createUser();
  assert.equal((await ask(auth, { newEmail: "x@example.org", currentPassword: "wrong-password" })).body.message, "Current password is incorrect");
  assert.equal((await ask(auth, { newEmail: user.email.toUpperCase(), currentPassword: password })).status, 400);
  const taken = await ask(auth, { newEmail: other.user.email, currentPassword: password });
  assert.equal(taken.status, 409);
  assert.equal((await ask(auth, { newEmail: "not-an-email", currentPassword: password })).status, 400);
  assert.equal(getMockOutbox().length, 0); // no email for any of these
  assert.equal((await request(app).post("/api/auth/email-change").send({ newEmail: "x@example.org", currentPassword: password })).status, 401);
});

test("cancel removes the waiting change, and its link stops working", async () => {
  const { auth, password } = await createUser();
  await ask(auth, { newEmail: "later@example.org", currentPassword: password });
  const token = tokenFromEmail("later@example.org");
  const res = await request(app).delete("/api/auth/email-change").set("Authorization", auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.user.pendingEmail, null);
  assert.equal((await confirm(token)).status, 400);
});

test("expired links, and an address someone else took in the meantime, are refused", async () => {
  const a = await createUser();
  await ask(a.auth, { newEmail: "wanted@example.org", currentPassword: a.password });
  const token = tokenFromEmail("wanted@example.org");
  await User.create({ fullName: "Someone Else", email: "wanted@example.org", password: "password123" });
  assert.equal((await confirm(token)).status, 409);
  assert.equal((await User.findById(a.user._id)).email, a.user.email); // unchanged

  const b = await createUser();
  await ask(b.auth, { newEmail: "slow@example.org", currentPassword: b.password });
  const late = tokenFromEmail("slow@example.org");
  await User.updateOne({ _id: b.user._id }, { $set: { emailChangeExpires: new Date(Date.now() - 1000) } });
  assert.equal((await confirm(late)).status, 400);
  assert.equal((await confirm("abc")).status, 400);
});

test("an admin's change is audited, and waitlist sign-ups move to the new address", async () => {
  const { user, auth, password } = await createUser({ role: "admin" });
  await ServiceInterest.create({ service: "medical", name: "Admin", email: user.email });
  // Admins also need the code texted to their verified phone (tests/phoneSms.test.js has the details).
  const sms = await import("../src/utils/sms.js");
  const lastCode = () => sms.getMockSmsOutbox()[0].text.match(/\b(\d{6})\b/)[1];
  await request(app).post("/api/auth/phone").set("Authorization", auth).send({ phone: "01712345678", currentPassword: password });
  assert.equal((await request(app).post("/api/auth/phone/verify").set("Authorization", auth).send({ code: lastCode() })).status, 200);
  await request(app).post("/api/auth/email-change/sms-code").set("Authorization", auth);
  const started = await ask(auth, { newEmail: "real.admin@example.org", currentPassword: password, smsCode: lastCode() });
  assert.equal(started.status, 200, JSON.stringify(started.body));
  assert.equal((await confirm(tokenFromEmail("real.admin@example.org"))).status, 200);
  const log = await AuditLog.findOne({ action: "user.email-change" });
  assert.ok(log);
  assert.match(log.summary, /to real\.admin@example\.org/);
  assert.equal(await ServiceInterest.countDocuments({ email: "real.admin@example.org" }), 1);
});

test("if the email cannot be sent, nothing is left waiting", async () => {
  const { user, auth, password } = await createUser();
  const email = await import("../src/utils/email.js");
  process.env.EMAIL_PROVIDER = "brevo";
  const realSend = email.brevo.send;
  email.brevo.send = async () => { throw new Error("Brevo refused the email (401 unauthorized): Key not found"); };
  try {
    const res = await ask(auth, { newEmail: "fails@example.org", currentPassword: password });
    assert.equal(res.status, 503);
  } finally {
    email.brevo.send = realSend;
    delete process.env.EMAIL_PROVIDER;
  }
  assert.equal((await User.findById(user._id)).pendingEmail, undefined);
});
