// "Sign in with Google": the ID token check is replaced with a fake (no calls to Google in tests).
// What is tested here is what OUR server does with a checked token.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, User, google, realVerify;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  google = await import("../src/controllers/googleAuthController.js");
  realVerify = google.googleVerifier.verify;
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  process.env.GOOGLE_CLIENT_ID = "test-client.apps.googleusercontent.com";
});
afterEach(() => {
  google.googleVerifier.verify = realVerify;
  delete process.env.GOOGLE_CLIENT_ID;
});

// The fake accepts "good-<sub>" tokens for the configured client id only.
function fakeGoogle(profile) {
  google.googleVerifier.verify = async (token, audience) => {
    if (audience !== process.env.GOOGLE_CLIENT_ID || !token.startsWith("good-")) throw new Error("bad token");
    return { sub: token.slice(5).replace(/x+$/, ""), email_verified: true, ...profile };
  };
}
const signIn = (credential, extra = {}) => request(app).post("/api/auth/google").send({ credential, ...extra });
const TOKEN = (sub) => `good-${sub}`.padEnd(24, "x");

test("off until GOOGLE_CLIENT_ID is set", async () => {
  delete process.env.GOOGLE_CLIENT_ID;
  assert.deepEqual((await request(app).get("/api/auth/google/config")).body, { clientId: null });
  assert.equal((await signIn(TOKEN("1"))).status, 503);
  process.env.GOOGLE_CLIENT_ID = "abc.apps.googleusercontent.com";
  assert.equal((await request(app).get("/api/auth/google/config")).body.clientId, "abc.apps.googleusercontent.com");
});

test("a new person gets a verified applicant account in their language", async () => {
  fakeGoogle({ email: "Rahim.Uddin@Example.com", name: "Rahim Uddin" });
  const res = await signIn(TOKEN("111"), { language: "bn" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.ok(res.body.token);
  assert.equal(res.body.user.email, "rahim.uddin@example.com");
  assert.equal(res.body.user.role, "applicant");
  assert.equal(res.body.user.emailVerified, true);
  assert.equal(res.body.user.language, "bn");
  // The next time, the same account (found by Google's id).
  const again = await signIn(TOKEN("111"));
  assert.equal(again.status, 200);
  assert.equal(again.body.user.id, res.body.user.id);
  assert.equal(await User.countDocuments(), 1);
});

test("a bad token, another app's token or an unverified Google email is refused", async () => {
  fakeGoogle({ email: "x@example.com", name: "X Y" });
  assert.equal((await signIn("bad-token-xxxxxxxxxxxxxxxx")).status, 401);
  assert.equal((await signIn("short")).status, 400);
  google.googleVerifier.verify = async () => ({ sub: "9", email: "x@example.com", email_verified: false });
  assert.equal((await signIn(TOKEN("9"))).status, 401);
  assert.equal(await User.countDocuments(), 0);
});

test("an existing verified account is linked and keeps its password", async () => {
  const existing = await createUser();
  await User.updateOne({ _id: existing.user._id }, { $set: { emailVerified: true } });
  fakeGoogle({ email: existing.user.email, name: "Someone" });
  const res = await signIn(TOKEN("222"));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.user.id, String(existing.user._id));
  assert.equal((await request(app).post("/api/auth/login").send({ email: existing.user.email, password: existing.password })).status, 200);
  assert.equal((await User.findById(existing.user._id).select("+googleId")).googleId, "222");
});

test("linking an UNverified account ends the password someone else may have set", async () => {
  const squatter = await createUser(); // emailVerified is false
  fakeGoogle({ email: squatter.user.email, name: "Real Owner" });
  const res = await signIn(TOKEN("333"));
  assert.equal(res.status, 200);
  assert.equal(res.body.user.emailVerified, true);
  assert.equal((await request(app).post("/api/auth/login").send({ email: squatter.user.email, password: squatter.password })).status, 401);
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", squatter.auth)).status, 401); // old sessions end
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", `Bearer ${res.body.token}`)).status, 200);
});

test("an email linked to another Google account is refused", async () => {
  const existing = await createUser();
  await User.updateOne({ _id: existing.user._id }, { $set: { googleId: "first", emailVerified: true } });
  fakeGoogle({ email: existing.user.email });
  assert.equal((await signIn(TOKEN("second"))).status, 409);
});

test("admins still need their two-step code; deactivated accounts are refused", async () => {
  const admin = await createUser({ role: "admin" });
  fakeGoogle({ email: admin.user.email });
  const res = await signIn(TOKEN("444"));
  assert.equal(res.status, 200);
  assert.equal(res.body.twoFactorRequired, true);
  assert.ok(res.body.challenge);
  assert.equal(res.body.token, undefined);

  const blocked = await createUser({ isActive: false });
  fakeGoogle({ email: blocked.user.email });
  assert.equal((await signIn(TOKEN("555"))).status, 403);
});
