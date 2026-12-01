// Authentication: register, login, sessions, profile and password changes.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app;
before(async () => { app = await startTestApp(); });
after(stopTestApp);
beforeEach(clearDatabase);

test("register creates an applicant and returns a token without the password", async () => {
  const res = await request(app).post("/api/auth/register")
    .send({ fullName: "Amina Rahman", email: "Amina@Test.local", password: "password123" });
  assert.equal(res.status, 201);
  assert.ok(res.body.token);
  assert.equal(res.body.user.email, "amina@test.local"); // stored in lowercase
  assert.equal(res.body.user.role, "applicant");
  assert.equal(res.body.user.password, undefined);
});

test("register ignores an attempt to become admin", async () => {
  const res = await request(app).post("/api/auth/register")
    .send({ fullName: "Sneaky", email: "sneaky@test.local", password: "password123", role: "admin" });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, "applicant");
});

test("register rejects a duplicate email and invalid input", async () => {
  await createUser(); // applicant1@test.local
  const body = { fullName: "Copy", password: "password123" };
  const dup = await request(app).post("/api/auth/register").send({ ...body, email: "applicant1@test.local" });
  assert.equal(dup.status, 409);
  const short = await request(app).post("/api/auth/register").send({ ...body, email: "new@test.local", password: "123" });
  assert.equal(short.status, 400);
});

test("login works with the right password and gives the same error for wrong password or unknown email", async () => {
  const { user, password } = await createUser();
  const ok = await request(app).post("/api/auth/login").send({ email: user.email, password });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.token);

  const wrong = await request(app).post("/api/auth/login").send({ email: user.email, password: "wrong-password" });
  const unknown = await request(app).post("/api/auth/login").send({ email: "nobody@test.local", password: "whatever1" });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.body.message, unknown.body.message); // attackers cannot learn which emails exist
});

test("a deactivated account cannot log in or use an old token", async () => {
  const { user, password, auth } = await createUser({ isActive: false });
  const login = await request(app).post("/api/auth/login").send({ email: user.email, password });
  assert.equal(login.status, 403);
  const me = await request(app).get("/api/auth/me").set("Authorization", auth);
  assert.equal(me.status, 401);
});

test("/me needs a valid token", async () => {
  assert.equal((await request(app).get("/api/auth/me")).status, 401);
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", "Bearer not-a-real-token")).status, 401);
  const { auth, user } = await createUser();
  const res = await request(app).get("/api/auth/me").set("Authorization", auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, user.email);
});

test("profile update changes only the name, never the role", async () => {
  const { auth } = await createUser();
  const res = await request(app).patch("/api/auth/profile").set("Authorization", auth)
    .send({ fullName: "New Name", role: "admin" });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.fullName, "New Name");
  assert.equal(res.body.user.role, "applicant");
});

test("changing the password invalidates older tokens and returns a working new one", async () => {
  const { auth, password } = await createUser();
  // No waiting on purpose: the old token is made in the SAME second as the password change.
  // tokenVersion (Module 4) makes sure it is still rejected.

  const wrongCurrent = await request(app).patch("/api/auth/password").set("Authorization", auth)
    .send({ currentPassword: "not-it-123", newPassword: "brand-new-pass" });
  assert.equal(wrongCurrent.status, 400);

  const res = await request(app).patch("/api/auth/password").set("Authorization", auth)
    .send({ currentPassword: password, newPassword: "brand-new-pass" });
  assert.equal(res.status, 200);

  const oldToken = await request(app).get("/api/auth/me").set("Authorization", auth);
  assert.equal(oldToken.status, 401);
  const newToken = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${res.body.token}`);
  assert.equal(newToken.status, 200);
});

test("malformed JSON gets a clear 400, unknown routes a JSON 404", async () => {
  const bad = await request(app).post("/api/auth/login").set("Content-Type", "application/json").send("{oops");
  assert.equal(bad.status, 400);
  assert.equal(bad.body.message, "Invalid JSON body");
  const missing = await request(app).get("/api/does-not-exist");
  assert.equal(missing.status, 404);
  assert.equal(missing.body.message, "Not found");
});

test("register enforces maximum lengths (bcrypt only uses 72 password characters)", async () => {
  const base = { fullName: "Long Test", email: "long@test.local", password: "password123" };
  const longPassword = await request(app).post("/api/auth/register").send({ ...base, password: "a".repeat(73) });
  assert.equal(longPassword.status, 400);
  const longName = await request(app).post("/api/auth/register").send({ ...base, fullName: "N".repeat(81) });
  assert.equal(longName.status, 400);
  const ok = await request(app).post("/api/auth/register").send({ ...base, password: "a".repeat(72) });
  assert.equal(ok.status, 201);
});

test("a token from before tokenVersion existed still works until the password changes", async () => {
  const { default: jwt } = await import("jsonwebtoken");
  const { user, password } = await createUser();
  // Simulates a token issued by the old code: no "v" field.
  const legacy = `Bearer ${jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "1h" })}`;
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", legacy)).status, 200);

  await request(app).patch("/api/auth/password").set("Authorization", legacy)
    .send({ currentPassword: password, newPassword: "another-pass-1" }).expect(200);
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", legacy)).status, 401);
});
