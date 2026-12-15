// Admin phone + SMS codes: verifying a Bangladesh mobile number, and the SMS code that an admin
// email change needs. Uses MOCK SMS (the in-memory test outbox): nothing is really sent.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, User, AuditLog, sms;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  sms = await import("../src/utils/sms.js");
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  sms.clearMockSmsOutbox();
});

const post = (path, auth, body = {}) => request(app).post(`/api/auth${path}`).set("Authorization", auth).send(body);
const lastSms = () => sms.getMockSmsOutbox()[0];
const lastCode = () => lastSms().text.match(/\b(\d{6})\b/)[1];
const wrong = (code) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");

async function verifiedAdmin(phone = "01712345678") {
  const admin = await createUser({ role: "admin" });
  assert.equal((await post("/phone", admin.auth, { phone, currentPassword: admin.password })).status, 200);
  assert.equal((await post("/phone/verify", admin.auth, { code: lastCode() })).status, 200);
  return admin;
}

test("Bangladesh mobile numbers are recognised in the usual ways", () => {
  for (const ok of ["01712345678", "+8801712345678", "8801712345678", "+880 1712-345678", "019 1234 5678"]) {
    assert.match(sms.normaliseBdMobile(ok) || "", /^\+8801[3-9]\d{8}$/, ok);
  }
  for (const bad of ["", "0171234567", "01212345678", "+441712345678", "017123456789", "abc"]) {
    assert.equal(sms.normaliseBdMobile(bad), null, bad);
  }
  assert.equal(sms.maskPhone("+8801712345678"), "+880 1••• •••678");
});

test("verifying the phone: password, a texted code, then the masked number shows", async () => {
  const admin = await createUser({ role: "admin" });
  assert.equal((await post("/phone", admin.auth, { phone: "01712345678", currentPassword: "nope" })).status, 400);
  assert.equal((await post("/phone", admin.auth, { phone: "12345", currentPassword: admin.password })).status, 400);
  assert.equal(sms.getMockSmsOutbox().length, 0);

  const start = await post("/phone", admin.auth, { phone: "01712 345678", currentPassword: admin.password });
  assert.equal(start.status, 200, JSON.stringify(start.body));
  assert.equal(lastSms().to, "+8801712345678");
  assert.doesNotMatch(start.body.message, /345678/); // the reply shows only the last digits

  // The code is stored only as a fingerprint.
  const stored = await User.findById(admin.user._id).select("+smsCode.hash");
  assert.notEqual(stored.smsCode.hash, lastCode());

  assert.equal((await post("/phone/verify", admin.auth, { code: wrong(lastCode()) })).status, 400);
  const ok = await post("/phone/verify", admin.auth, { code: lastCode() });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.user.phone, "+880 1••• •••678");
  assert.ok(await AuditLog.findOne({ action: "user.phone-verify" }));
  // Used once.
  assert.equal((await post("/phone/verify", admin.auth, { code: lastCode() })).status, 400);
});

test("a code allows only 5 tries, and expires", async () => {
  const admin = await createUser({ role: "admin" });
  await post("/phone", admin.auth, { phone: "01812345678", currentPassword: admin.password });
  const code = lastCode();
  for (let i = 0; i < 5; i += 1) assert.equal((await post("/phone/verify", admin.auth, { code: wrong(code) })).status, 400);
  const blocked = await post("/phone/verify", admin.auth, { code });
  assert.equal(blocked.status, 400);
  assert.match(blocked.body.message, /Too many/);

  await post("/phone", admin.auth, { phone: "01812345678", currentPassword: admin.password });
  await User.updateOne({ _id: admin.user._id }, { $set: { "smsCode.expiresAt": new Date(Date.now() - 1000) } });
  assert.equal((await post("/phone/verify", admin.auth, { code: lastCode() })).status, 400);
});

test("replacing a verified number also needs the authenticator code", async () => {
  const admin = await verifiedAdmin();
  const noCode = await post("/phone", admin.auth, { phone: "01912345678", currentPassword: admin.password });
  assert.equal(noCode.status, 400);
  assert.equal(noCode.body.code, "AUTH_CODE_REQUIRED");
  assert.equal((await post("/phone", admin.auth, { phone: "01912345678", currentPassword: admin.password, authCode: "000000" })).status, 401);
  const ok = await post("/phone", admin.auth, { phone: "01912345678", currentPassword: admin.password, authCode: admin.twoFactorCode() });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(lastSms().to, "+8801912345678");
});

test("an admin email change needs a verified phone and the texted code", async () => {
  const admin = await createUser({ role: "admin" });
  const body = { newEmail: "new.admin@example.org", currentPassword: admin.password };
  const noPhone = await post("/email-change", admin.auth, body);
  assert.equal(noPhone.status, 409);
  assert.equal(noPhone.body.code, "PHONE_REQUIRED");
  assert.equal((await post("/email-change/sms-code", admin.auth)).status, 409);

  await post("/phone", admin.auth, { phone: "01712345678", currentPassword: admin.password });
  await post("/phone/verify", admin.auth, { code: lastCode() });

  const noCode = await post("/email-change", admin.auth, body);
  assert.equal(noCode.status, 400);
  assert.equal(noCode.body.code, "SMS_CODE_REQUIRED");

  assert.equal((await post("/email-change/sms-code", admin.auth)).status, 200);
  assert.match(lastSms().text, /change the admin email/);
  assert.equal((await post("/email-change", admin.auth, { ...body, smsCode: wrong(lastCode()) })).status, 400);
  const ok = await post("/email-change", admin.auth, { ...body, smsCode: lastCode() });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.user.pendingEmail, "new.admin@example.org");
});

test("a phone-verify code cannot approve an email change", async () => {
  const admin = await createUser({ role: "admin" });
  await post("/phone", admin.auth, { phone: "01712345678", currentPassword: admin.password });
  const verifyCode = lastCode();
  await User.updateOne({ _id: admin.user._id }, { $set: { "phone.number": "+8801712345678", "phone.verifiedAt": new Date() } });
  const res = await post("/email-change", admin.auth, { newEmail: "x@example.org", currentPassword: admin.password, smsCode: verifyCode });
  assert.equal(res.status, 400);
});

test("students cannot use the phone endpoints, and their email change needs no SMS", async () => {
  const student = await createUser();
  assert.equal((await post("/phone", student.auth, { phone: "01712345678", currentPassword: student.password })).status, 403);
  assert.equal((await post("/email-change/sms-code", student.auth)).status, 403);
  assert.equal((await post("/email-change", student.auth, { newEmail: "s.new@example.org", currentPassword: student.password })).status, 200);
});

test("the SMS test inbox is admin-only and off in production", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();
  assert.equal((await request(app).get("/api/admin/dev/sms").set("Authorization", student.auth)).status, 403);
  assert.equal((await request(app).get("/api/admin/dev/sms").set("Authorization", admin.auth)).status, 200);
  const old = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    assert.equal((await request(app).get("/api/admin/dev/sms").set("Authorization", admin.auth)).status, 404);
    // And no code is "sent" where nobody could read it.
    assert.equal((await post("/phone", admin.auth, { phone: "01712345678", currentPassword: admin.password })).status, 503);
  } finally {
    process.env.NODE_ENV = old;
  }
});
