// Module 32: real email through Brevo's HTTPS API. Brevo is FAKED here (no network): the tests
// check exactly what would be sent, and that a Brevo failure never breaks sign-up or password reset.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, email, validateEnv, SiteInfo, User;
const ENV = { EMAIL_PROVIDER: "brevo", BREVO_API_KEY: "xkeysib-test-secret-key", EMAIL_FROM: "support@globentra.example", EMAIL_FROM_NAME: "GLOBENTRA Team" };
const saved = {};
let realSend, sent, failWith;

before(async () => {
  app = await startTestApp();
  email = await import("../src/utils/email.js");
  ({ validateEnv } = await import("../src/config/env.js"));
  ({ default: SiteInfo } = await import("../src/models/siteInfo.js"));
  ({ default: User } = await import("../src/models/user.js"));
  realSend = email.brevo.send;
});
after(async () => {
  email.brevo.send = realSend;
  await stopTestApp();
});
beforeEach(async () => {
  await clearDatabase();
  for (const [k, v] of Object.entries(ENV)) { saved[k] = process.env[k]; process.env[k] = v; }
  sent = [];
  failWith = null;
  email.brevo.send = async (payload) => {
    if (failWith) throw new Error(failWith);
    sent.push(payload);
    return { messageId: "<test@brevo>" };
  };
});
afterEach(() => {
  for (const k of Object.keys(ENV)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

const register = (body) => request(app).post("/api/auth/register").send({ fullName: "Amina Rahman", email: "amina@example.org", password: "a-strong-password-1", ...body });

test("sign-up sends the verification email through Brevo: sender, recipient, both versions, tag", async () => {
  await SiteInfo.create({ key: "main", email: "hello@globentra.example" });
  const res = await register();
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(sent.length, 1);
  const [mail] = sent;
  assert.deepEqual(mail.sender, { name: "GLOBENTRA Team", email: "support@globentra.example" });
  assert.deepEqual(mail.to, [{ email: "amina@example.org", name: "Amina Rahman" }]);
  assert.deepEqual(mail.replyTo, { email: "hello@globentra.example", name: "GLOBENTRA Team" }); // answers reach the team
  assert.deepEqual(mail.tags, ["verify-email"]);
  assert.match(mail.textContent, /http:\/\/localhost:5173\/verify-email\?token=[a-f0-9]{64}/);
  // The HTML version has the same link, as a real link.
  const link = mail.textContent.match(/http:\/\/localhost:5173\/verify-email\?token=[a-f0-9]{64}/)[0];
  assert.ok(mail.htmlContent.includes(`<a href="${link}"`));
  assert.equal(JSON.stringify(mail).includes("xkeysib"), false); // the API key is never in the email data
  assert.equal(email.getMockOutbox().length, 0); // nothing went to the test inbox
});

test("emails follow the person's language, and the HTML is built safely from the text", async () => {
  await register({ fullName: "<img src=x onerror=alert(1)>", language: "bn" });
  const [mail] = sent;
  assert.match(mail.htmlContent, /<html lang="bn">/);
  assert.equal(mail.htmlContent.includes("<img src=x"), false);
  assert.ok(mail.htmlContent.includes("&lt;img src=x onerror=alert(1)&gt;"));

  const html = email.renderEmailHtml("Open javascript:alert(1) or https://globentra.example/a?b=1&c=<x>");
  assert.equal(html.includes('href="javascript:'), false); // only web addresses become links
  assert.ok(html.includes('<a href="https://globentra.example/a?b=1&amp;c=&lt;x&gt;"') || html.includes('<a href="https://globentra.example/a?b=1&amp;c="'));
});

test("if Brevo refuses, sign-up still works and password reset gives the same answer", async () => {
  failWith = "Brevo refused the email (400 invalid_parameter): sender not valid";
  const res = await register();
  assert.equal(res.status, 201); // the account exists; the person can ask for a new link later
  assert.ok(await User.exists({ email: "amina@example.org" }));
  const forgot = await request(app).post("/api/auth/forgot-password").send({ email: "amina@example.org" });
  assert.equal(forgot.status, 200);
  const unknown = await request(app).post("/api/auth/forgot-password").send({ email: "nobody@example.org" });
  assert.equal(forgot.body.message, unknown.body.message); // still never reveals who has an account
});

test("notification emails carry their type as a tag and respect the email preference", async () => {
  const { notify } = await import("../src/utils/notify.js");
  const student = await createUser();
  await notify(student.user._id, { type: "payment-success", title: "Payment received", message: "Thank you.", link: "/orders", email: true });
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].tags, ["payment-success"]);
  assert.match(sent[0].textContent, /http:\/\/localhost:5173\/orders/);

  await User.updateOne({ _id: student.user._id }, { $set: { emailNotifications: false } });
  await notify(student.user._id, { type: "payment-refund", title: "Refunded", email: true });
  assert.equal(sent.length, 1); // turned off: no email
});

test("admins can see how email is sent (never the key) and send themselves a test email", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();
  const status = await request(app).get("/api/admin/email/status").set("Authorization", admin.auth);
  assert.equal(status.body.provider, "brevo");
  assert.equal(status.body.real, true);
  assert.deepEqual(status.body.from, { name: "GLOBENTRA Team", email: "support@globentra.example" });
  assert.equal(JSON.stringify(status.body).includes("xkeysib"), false);

  const ok = await request(app).post("/api/admin/email/test").set("Authorization", admin.auth);
  assert.equal(ok.status, 200);
  assert.match(ok.body.message, new RegExp(`Test email sent to ${admin.user.email}`));
  assert.equal(sent.at(-1).to[0].email, admin.user.email);

  failWith = "Brevo refused the email (401 unauthorized): Key not found";
  const bad = await request(app).post("/api/admin/email/test").set("Authorization", admin.auth);
  assert.equal(bad.status, 502);
  assert.match(bad.body.message, /Key not found/); // the admin sees Brevo's reason

  assert.equal((await request(app).post("/api/admin/email/test").set("Authorization", student.auth)).status, 403);
});

test("the real Brevo call: right address, key in the header, and Brevo's reason on refusal", async () => {
  const realFetch = globalThis.fetch;
  const seen = [];
  try {
    globalThis.fetch = async (url, options) => {
      seen.push({ url, options });
      return seen.length === 1
        ? new Response(JSON.stringify({ messageId: "<1@relay>" }), { status: 201 })
        : new Response(JSON.stringify({ code: "unauthorized", message: "Key not found" }), { status: 401 });
    };
    assert.deepEqual(await realSend({ subject: "x" }), { messageId: "<1@relay>" });
    assert.equal(seen[0].url, "https://api.brevo.com/v3/smtp/email");
    assert.equal(seen[0].options.method, "POST");
    assert.equal(seen[0].options.headers["api-key"], "xkeysib-test-secret-key");
    await assert.rejects(realSend({ subject: "x" }), /Brevo refused the email \(401 unauthorized\): Key not found/);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("the server refuses to start with Brevo but without its settings", () => {
  const base = { MONGODB_URI: "mongodb://x", JWT_SECRET: "s", JWT_EXPIRES_IN: "1h", CLIENT_URL: "http://x", NODE_ENV: "development" };
  const withEnv = (vars, fn) => {
    const keep = { ...process.env };
    Object.assign(process.env, base, vars);
    try { return fn(); } finally { for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep); }
  };
  assert.throws(() => withEnv({ BREVO_API_KEY: "" }, validateEnv), /EMAIL_PROVIDER=brevo needs: BREVO_API_KEY/);
  assert.throws(() => withEnv({ EMAIL_FROM: "not an email" }, validateEnv), /EMAIL_FROM must be the sender email address/);
  assert.throws(() => withEnv({ EMAIL_PROVIDER: "smtp" }, validateEnv), /EMAIL_PROVIDER must be "mock" or "brevo"/);
  assert.doesNotThrow(() => withEnv({}, validateEnv)); // brevo with its key and a valid sender
});
