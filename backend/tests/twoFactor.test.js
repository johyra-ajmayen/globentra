// Feature 2: two-step sign-in for admins (authenticator app codes + recovery codes).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, User, tf;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  tf = await import("../src/utils/twoFactor.js");
});
after(stopTestApp);
beforeEach(clearDatabase);

const login = (who) => request(app).post("/api/auth/login").send({ email: who.user.email, password: who.password });
const me = (token) => request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
const codeNow = (secret, offset = 0) => tf.codeAt(secret, tf.currentStep() + offset);

// Turns two-step sign-in on for `who` and returns { secret, recoveryCodes, token }.
async function turnOn(who) {
  const setup = await request(app).post("/api/auth/2fa/setup").set("Authorization", who.auth);
  assert.equal(setup.status, 200, JSON.stringify(setup.body));
  const on = await request(app).post("/api/auth/2fa/enable").set("Authorization", who.auth).send({ code: codeNow(setup.body.secret) });
  assert.equal(on.status, 200, JSON.stringify(on.body));
  return { secret: setup.body.secret, recoveryCodes: on.body.recoveryCodes, token: on.body.token };
}

test("the codes are the standard ones authenticator apps make (RFC 6238 test values)", () => {
  const secret = tf.base32Encode(Buffer.from("12345678901234567890"));
  assert.equal(secret, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  assert.equal(tf.codeAt(secret, Math.floor(59 / 30), 8), "94287082");
  assert.equal(tf.codeAt(secret, Math.floor(1111111109 / 30), 8), "07081804");
  assert.equal(tf.codeAt(secret, Math.floor(1234567890 / 30), 8), "89005924");
  assert.equal(tf.codeAt(secret, Math.floor(2000000000 / 30), 8), "69279037");
  assert.equal(tf.codeAt(secret, Math.floor(59 / 30)), "287082"); // the usual 6 digits
  // One step either side is accepted (phone clocks drift); further away is not.
  const now = 1234567890 * 1000;
  assert.ok(tf.verifyCode(secret, tf.codeAt(secret, Math.floor(1234567890 / 30) - 1), { now }));
  assert.equal(tf.verifyCode(secret, tf.codeAt(secret, Math.floor(1234567890 / 30) - 3), { now }), null);
});

test("secrets are stored encrypted, and a tampered one is refused", () => {
  const stored = tf.encryptSecret("JBSWY3DPEHPK3PXP");
  assert.doesNotMatch(stored, /JBSWY3DPEHPK3PXP/);
  assert.equal(tf.decryptSecret(stored), "JBSWY3DPEHPK3PXP");
  const parts = stored.split(":");
  parts[3] = Buffer.from("tampered!").toString("base64");
  assert.throws(() => tf.decryptSecret(parts.join(":")));
});

test("turning it on: a code from the app is needed; then sign-in needs the code too", async () => {
  const admin = await createUser({ role: "admin", twoFactor: false });
  const { secret, recoveryCodes, token } = await turnOn(admin);
  assert.equal(recoveryCodes.length, 8);
  assert.match(recoveryCodes[0], /^[A-Z2-7]{5}-[A-Z2-7]{5}$/);
  assert.equal((await me(admin.auth.slice(7))).status, 401); // other sign-ins were ended
  assert.equal((await me(token)).body.user.twoFactorEnabled, true); // this device stays signed in

  const step1 = await login(admin);
  assert.equal(step1.status, 200);
  assert.equal(step1.body.twoFactorRequired, true);
  assert.equal(step1.body.token, undefined); // no sign-in yet
  assert.equal((await me(step1.body.challenge)).status, 401); // the challenge is NOT a sign-in token

  const wrong = await request(app).post("/api/auth/2fa/verify").send({ challenge: step1.body.challenge, code: "000000" });
  assert.equal(wrong.status, 401);
  const code = codeNow(secret, 1);
  const ok = await request(app).post("/api/auth/2fa/verify").send({ challenge: step1.body.challenge, code });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal((await me(ok.body.token)).status, 200);
  // The same code cannot be used again (replay).
  const again = await request(app).post("/api/auth/2fa/verify").send({ challenge: (await login(admin)).body.challenge, code });
  assert.equal(again.status, 401);

  // Nothing secret ever leaves the server.
  const stored = await User.findById(admin.user._id).select("+twoFactor.secret +twoFactor.recoveryCodes").lean();
  assert.doesNotMatch(stored.twoFactor.secret, new RegExp(secret));
  assert.equal(stored.twoFactor.recoveryCodes.includes(recoveryCodes[0]), false); // only fingerprints
  const exported = await request(app).get("/api/account/export").set("Authorization", `Bearer ${ok.body.token}`);
  assert.equal(JSON.stringify(exported.body).includes("twoFactor"), false);
});

test("a recovery code works once, and says how many are left", async () => {
  const admin = await createUser({ role: "admin", twoFactor: false });
  const { recoveryCodes } = await turnOn(admin);
  const use = async (code) => request(app).post("/api/auth/2fa/verify").send({ challenge: (await login(admin)).body.challenge, code });
  const first = await use(recoveryCodes[0].toLowerCase()); // capitals and dashes do not matter
  assert.equal(first.status, 200);
  assert.equal(first.body.recoveryCodesLeft, 7);
  assert.equal((await use(recoveryCodes[0])).status, 401); // used up
});

test("the challenge expires, is tied to the account, and dies with a password change", async () => {
  const admin = await createUser({ role: "admin", twoFactor: false });
  const { secret } = await turnOn(admin);
  const { challenge } = (await login(admin)).body;
  const verify = (c) => request(app).post("/api/auth/2fa/verify").send({ challenge: c, code: codeNow(secret, 1) });
  assert.equal((await verify("not-a-real-challenge-token")).status, 401);
  const jwt = (await import("jsonwebtoken")).default;
  const forged = jwt.sign({ id: String(admin.user._id), v: 1, purpose: "2fa" }, process.env.JWT_SECRET, { expiresIn: "5m" }); // signed with the WRONG key
  assert.equal((await verify(forged)).status, 401);
  await User.updateOne({ _id: admin.user._id }, { $inc: { tokenVersion: 1 } }); // e.g. the password was changed
  assert.equal((await verify(challenge)).status, 401);
});

test("'trust this device': the code is skipped there for 30 days, until a password change or turning it off", async () => {
  const admin = await createUser({ role: "admin", twoFactor: false });
  const { secret, token } = await turnOn(admin);
  // Each code can be used once: let the current one be used again for the next step of this test.
  const reuse = () => User.updateOne({ _id: admin.user._id }, { $unset: { "twoFactor.lastUsedStep": "" } });
  const loginWith = (deviceKey) => request(app).post("/api/auth/login").send({ email: admin.user.email, password: admin.password, deviceKey });

  // Not ticked: no key.
  await reuse();
  const first = await request(app).post("/api/auth/2fa/verify").send({ challenge: (await loginWith()).body.challenge, code: codeNow(secret) });
  assert.equal(first.body.deviceKey, undefined);

  // Ticked: a key for this browser; the next sign-in with it needs no code.
  await reuse();
  const trusted = await request(app).post("/api/auth/2fa/verify").send({ challenge: (await loginWith()).body.challenge, code: codeNow(secret), rememberDevice: true });
  assert.equal(trusted.status, 200, JSON.stringify(trusted.body));
  assert.equal(trusted.body.trustedDays, 30);
  const key = trusted.body.deviceKey;
  assert.ok(key.length >= 40);
  const skipped = await loginWith(key);
  assert.ok(skipped.body.token, "a trusted device signs in with the password only");
  assert.equal(skipped.body.twoFactorRequired, undefined);
  assert.equal((await me(skipped.body.token)).status, 200);

  // Only a fingerprint is stored; a wrong key, the password alone, or a wrong password still fail.
  const stored = await User.findById(admin.user._id).select("+twoFactor.trustedDevices").lean();
  assert.equal(stored.twoFactor.trustedDevices.length, 1);
  assert.notEqual(stored.twoFactor.trustedDevices[0].hash, key);
  assert.equal((await loginWith(`${key.slice(0, -2)}xx`)).body.twoFactorRequired, true);
  assert.equal((await loginWith()).body.twoFactorRequired, true);
  assert.equal((await request(app).post("/api/auth/login").send({ email: admin.user.email, password: "wrong-password", deviceKey: key })).status, 401);

  // Expired after 30 days.
  await User.updateOne({ _id: admin.user._id }, { $set: { "twoFactor.trustedDevices.0.expiresAt": new Date(Date.now() - 1000) } });
  assert.equal((await loginWith(key)).body.twoFactorRequired, true);
  await User.updateOne({ _id: admin.user._id }, { $set: { "twoFactor.trustedDevices.0.expiresAt": new Date(Date.now() + 86400000) } });
  assert.ok((await loginWith(key)).body.token);

  // A password change (tokenVersion) ends the trust.
  await User.updateOne({ _id: admin.user._id }, { $inc: { tokenVersion: 1 } });
  assert.equal((await loginWith(key)).body.twoFactorRequired, true);

  // Turning two-step off removes every trusted device.
  await reuse();
  const fresh = await request(app).post("/api/auth/2fa/verify").send({ challenge: (await loginWith()).body.challenge, code: codeNow(secret), rememberDevice: true });
  assert.ok(fresh.body.deviceKey);
  await reuse();
  const off = await request(app).post("/api/auth/2fa/disable").set("Authorization", `Bearer ${fresh.body.token}`).send({ password: admin.password, code: codeNow(secret) });
  assert.equal(off.status, 200, JSON.stringify(off.body));
  const after = await User.findById(admin.user._id).select("+twoFactor.trustedDevices").lean();
  assert.equal(after.twoFactor.trustedDevices, undefined);
  assert.ok(token);
});

test("at most 5 trusted devices are kept (the oldest goes)", () => {
  let user = { tokenVersion: 0, twoFactor: { trustedDevices: [] } };
  const keys = [];
  for (let i = 0; i < 7; i += 1) {
    const { key, devices } = tf.trustNewDevice(user);
    keys.push(key);
    user = { ...user, twoFactor: { trustedDevices: devices } };
  }
  assert.equal(user.twoFactor.trustedDevices.length, tf.MAX_TRUSTED_DEVICES);
  assert.equal(tf.isTrustedDevice(user, keys[0]), false);
  assert.equal(tf.isTrustedDevice(user, keys[6]), true);
  assert.equal(tf.isTrustedDevice(user, "short"), false);
  assert.equal(tf.isTrustedDevice(user, undefined), false);
});

test("only admins can set it up; turning it off needs the password and a code", async () => {
  const student = await createUser();
  assert.equal((await request(app).post("/api/auth/2fa/setup").set("Authorization", student.auth)).status, 403);

  const admin = await createUser({ role: "admin", twoFactor: false });
  const { secret, token } = await turnOn(admin);
  const off = (body) => request(app).post("/api/auth/2fa/disable").set("Authorization", `Bearer ${token}`).send(body);
  assert.equal((await off({ password: "wrong-password", code: codeNow(secret, 1) })).status, 401);
  assert.equal((await off({ password: admin.password, code: "123456" })).status, 401);
  const done = await off({ password: admin.password, code: codeNow(secret, 1) });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  assert.equal(done.body.user.twoFactorEnabled, false);
  const plain = await login(admin);
  assert.ok(plain.body.token); // back to password-only
});

test("new recovery codes replace the old ones", async () => {
  const admin = await createUser({ role: "admin", twoFactor: false });
  const { secret, recoveryCodes, token } = await turnOn(admin);
  const renew = await request(app).post("/api/auth/2fa/recovery-codes").set("Authorization", `Bearer ${token}`).send({ code: codeNow(secret, 1) });
  assert.equal(renew.status, 200);
  assert.equal(renew.body.recoveryCodes.length, 8);
  const useOld = await request(app).post("/api/auth/2fa/verify").send({ challenge: (await login(admin)).body.challenge, code: recoveryCodes[1] });
  assert.equal(useOld.status, 401);
});

test("REQUIRED for admins: without it the admin area is closed, until it is turned on", async () => {
  const admin = await createUser({ role: "admin", twoFactor: false });
  const blocked = await request(app).get("/api/admin/stats").set("Authorization", admin.auth);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.code, "TWO_FACTOR_SETUP_REQUIRED");
  // Every admin area is closed, not just the dashboard.
  for (const path of ["/api/admin/users", "/api/admin/orders", "/api/admin/document-requests"]) {
    assert.equal((await request(app).get(path).set("Authorization", admin.auth)).status, 403, path);
  }
  // Signing in and "who am I" still work, so the website can send them to the setup page.
  assert.ok((await login(admin)).body.token);
  assert.equal((await me(admin.auth.slice(7))).body.user.twoFactorEnabled, false);

  const { token } = await turnOn(admin); // setup + enable stay open to them
  const open = await request(app).get("/api/admin/stats").set("Authorization", `Bearer ${token}`);
  assert.equal(open.status, 200);
});

test("turning it off closes the admin area again", async () => {
  const admin = await createUser({ role: "admin", twoFactor: false });
  const { secret, token } = await turnOn(admin);
  await request(app).post("/api/auth/2fa/disable").set("Authorization", `Bearer ${token}`).send({ password: admin.password, code: codeNow(secret, 1) });
  const after = await request(app).get("/api/admin/stats").set("Authorization", `Bearer ${token}`);
  assert.equal(after.status, 403);
  assert.equal(after.body.code, "TWO_FACTOR_SETUP_REQUIRED");
});

test("an admin without it cannot open students' private files either", async () => {
  const student = await createUser();
  const DocumentRequest = (await import("../src/models/documentRequest.js")).default;
  const req = await DocumentRequest.create({ user: student.user._id, serviceType: "check", title: "My CV", userFile: { fileUrl: `/private/${student.user._id}-x.pdf`, fileName: "x.pdf" } });
  const { putFile } = await import("../src/utils/storage.js");
  await putFile(`private/${student.user._id}-x.pdf`, Buffer.from("%PDF-1.4 test"), "application/pdf");
  const noTwoStep = await createUser({ role: "admin", twoFactor: false });
  assert.equal((await request(app).get(`/api/document-requests/${req._id}/files/draft/link`).set("Authorization", noTwoStep.auth)).status, 404);
  const withTwoStep = await createUser({ role: "admin" });
  assert.notEqual((await request(app).get(`/api/document-requests/${req._id}/files/draft/link`).set("Authorization", withTwoStep.auth)).status, 404);
});
