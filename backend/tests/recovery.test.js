// Account recovery: password reset and email verification, with MOCK email.
// Note: "forgot password" allows 5 requests per hour per IP and all tests share one IP,
// so these tests use exactly 5, and the LAST test checks that the 6th is refused.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, User, getMockOutbox, clearMockOutbox, hashEmailToken;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  ({ getMockOutbox, clearMockOutbox, hashEmailToken } = await import("../src/utils/email.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  clearMockOutbox();
});
afterEach(() => {
  delete process.env.EMAIL_PROVIDER;
  delete process.env.NODE_ENV;
});

// Pulls the token out of the link in the newest email to this address.
function tokenFromEmail(to) {
  const email = getMockOutbox().find((e) => e.to === to);
  assert.ok(email, `no email to ${to}`);
  return email.text.match(/token=([a-f0-9]{64})/)[1];
}
const forgot = (email) => request(app).post("/api/auth/forgot-password").send({ email });
const reset = (token, password) => request(app).post("/api/auth/reset-password").send({ token, password });

test("email status is public and reports mock mode with the dev inbox", async () => {
  const res = await request(app).get("/api/auth/email-status");
  assert.deepEqual(res.body, { mode: "mock", devInbox: true });
});

test("forgot password: same answer for known and unknown emails; only real accounts get an email", async () => {
  const { user } = await createUser();
  const known = await forgot(user.email);                 // request 1 of 5
  const unknown = await forgot("nobody@test.local");     // request 2 of 5
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.equal(known.body.message, unknown.body.message);
  assert.equal(getMockOutbox().length, 1);
  assert.equal(getMockOutbox()[0].to, user.email);

  // Only a HASH of the token is stored, never the token from the link.
  const stored = await User.findById(user._id).select("+passwordResetTokenHash +passwordResetExpires");
  const raw = tokenFromEmail(user.email);
  assert.notEqual(stored.passwordResetTokenHash, raw);
  assert.equal(stored.passwordResetTokenHash, hashEmailToken(raw));
  assert.ok(stored.passwordResetExpires > new Date());
});

test("reset password: works once, signs out old sessions, and the new password works", async () => {
  const { user, auth, password } = await createUser();
  await forgot(user.email).expect(200);                  // request 3 of 5
  const token = tokenFromEmail(user.email);

  assert.equal((await reset(token, "short")).status, 400);
  const ok = await reset(token, "brand-new-password");
  assert.equal(ok.status, 200, JSON.stringify(ok.body));

  assert.equal((await reset(token, "another-password")).status, 400); // single use
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", auth)).status, 401); // old session ended

  const oldLogin = await request(app).post("/api/auth/login").send({ email: user.email, password });
  assert.equal(oldLogin.status, 401);
  const newLogin = await request(app).post("/api/auth/login").send({ email: user.email, password: "brand-new-password" });
  assert.equal(newLogin.status, 200);
  assert.equal(newLogin.body.user.emailVerified, true); // the emailed link proved the address
});

test("reset password: expired, fake or malformed tokens are refused", async () => {
  const { user } = await createUser();
  // An expired token, written straight to the database (no email request needed).
  const raw = "a".repeat(64);
  await User.updateOne({ _id: user._id }, { $set: { passwordResetTokenHash: hashEmailToken(raw), passwordResetExpires: new Date(Date.now() - 1000) } });
  assert.equal((await reset(raw, "new-password-1")).status, 400);
  assert.equal((await reset("b".repeat(64), "new-password-1")).status, 400);
  assert.equal((await reset("not-a-token", "new-password-1")).status, 400);
  assert.equal((await reset({ $ne: null }, "new-password-1")).status, 400); // no NoSQL tricks
});

test("blocked accounts get no reset email", async () => {
  const { user } = await createUser({ isActive: false });
  const res = await forgot(user.email);                  // request 4 of 5
  assert.equal(res.status, 200);
  assert.equal(getMockOutbox().length, 0);
});

test("registering sends a verification email; the link verifies once", async () => {
  const res = await request(app).post("/api/auth/register").send({ fullName: "Nadia Islam", email: "nadia@test.local", password: "password123" });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.emailVerified, false);

  const token = tokenFromEmail("nadia@test.local");
  const verified = await request(app).post("/api/auth/verify-email").send({ token });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.user.emailVerified, true);
  assert.equal((await request(app).post("/api/auth/verify-email").send({ token })).status, 400); // single use

  const me = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${res.body.token}`);
  assert.equal(me.body.user.emailVerified, true);
});

test("resending verification needs a login and is skipped when already verified", async () => {
  assert.equal((await request(app).post("/api/auth/resend-verification")).status, 401);
  const a = await createUser();
  const sent = await request(app).post("/api/auth/resend-verification").set("Authorization", a.auth);
  assert.equal(sent.status, 200);
  assert.equal(getMockOutbox()[0].to, a.user.email);

  await User.updateOne({ _id: a.user._id }, { emailVerified: true });
  clearMockOutbox();
  const again = await request(app).post("/api/auth/resend-verification").set("Authorization", a.auth);
  assert.match(again.body.message, /already verified/);
  assert.equal(getMockOutbox().length, 0);
});

test("token hashes are never sent to the browser", async () => {
  const a = await createUser();
  await request(app).post("/api/auth/resend-verification").set("Authorization", a.auth).expect(200);
  const admin = await createUser({ role: "admin" });
  const users = await request(app).get("/api/admin/users").set("Authorization", admin.auth);
  const json = JSON.stringify(users.body);
  assert.doesNotMatch(json, /TokenHash|ResetExpires|VerificationExpires|"password"/);
});

test("the dev inbox is admin-only, mock-only and never in production", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  await request(app).post("/api/auth/resend-verification").set("Authorization", a.auth).expect(200);

  assert.equal((await request(app).get("/api/admin/dev/emails").set("Authorization", a.auth)).status, 403);
  const inbox = await request(app).get("/api/admin/dev/emails").set("Authorization", admin.auth);
  assert.equal(inbox.status, 200);
  assert.equal(inbox.body.emails[0].to, a.user.email);

  process.env.NODE_ENV = "production";
  assert.equal((await request(app).get("/api/admin/dev/emails").set("Authorization", admin.auth)).status, 404);
  delete process.env.NODE_ENV;

  process.env.EMAIL_PROVIDER = "smtp";
  assert.equal((await request(app).get("/api/admin/dev/emails").set("Authorization", admin.auth)).status, 404);
});

test("with an unimplemented provider, registration still works and resending reports the problem", async () => {
  process.env.EMAIL_PROVIDER = "smtp";
  const res = await request(app).post("/api/auth/register").send({ fullName: "Rafi Ahmed", email: "rafi@test.local", password: "password123" });
  assert.equal(res.status, 201);
  const resend = await request(app).post("/api/auth/resend-verification").set("Authorization", `Bearer ${res.body.token}`);
  assert.equal(resend.status, 503);
});

test("forgot password is limited to 5 requests per hour (keep this test LAST)", async () => {
  const fifth = await forgot("someone@test.local");      // request 5 of 5
  assert.equal(fifth.status, 200);
  const sixth = await forgot("someone@test.local");
  assert.equal(sixth.status, 429);
});
