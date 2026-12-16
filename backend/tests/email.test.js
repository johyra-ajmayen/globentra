// Real email through Gmail (Google's Gmail API over HTTPS). Google is FAKED here (no network):
// the tests check exactly what would be sent, and that a failure never breaks sign-up or password reset.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, email, validateEnv, describeModes, SiteInfo, User;
const SECRETS = { GMAIL_CLIENT_SECRET: "gmail-test-client-secret", GMAIL_REFRESH_TOKEN: "1//gmail-test-refresh-token" };
const ENV = {
  EMAIL_PROVIDER: "gmail",
  GMAIL_CLIENT_ID: "test-client.apps.googleusercontent.com",
  ...SECRETS,
  EMAIL_FROM: "globentra.team@gmail.example",
  EMAIL_FROM_NAME: "GLOBENTRA Team",
};
const saved = {};
let realSend, sent, failWith;

before(async () => {
  app = await startTestApp();
  email = await import("../src/utils/email.js");
  ({ validateEnv, describeModes } = await import("../src/config/env.js"));
  ({ default: SiteInfo } = await import("../src/models/siteInfo.js"));
  ({ default: User } = await import("../src/models/user.js"));
  realSend = email.gmail.send;
});
after(async () => {
  email.gmail.send = realSend;
  await stopTestApp();
});
beforeEach(async () => {
  await clearDatabase();
  for (const [k, v] of Object.entries(ENV)) { saved[k] = process.env[k]; process.env[k] = v; }
  sent = [];
  failWith = null;
  email.clearRecentDeliveries();
  email.clearMockOutbox();
  email.gmail.token = null;
  email.gmail.send = async (raw) => {
    if (failWith) throw new Error(failWith);
    sent.push(parseMime(raw));
    return { messageId: "gmail-id-1" };
  };
});
afterEach(() => {
  for (const k of Object.keys(ENV)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

// Reads a built email back: headers (with "=?UTF-8?B?...?=" decoded) and the text and HTML parts.
function parseMime(raw) {
  const decodeWords = (value) => value.replace(/=\?UTF-8\?B\?([^?]+)\?=/g, (_, b64) => Buffer.from(b64, "base64").toString("utf8"));
  const [head, ...rest] = raw.split("\r\n\r\n");
  const headerLines = head.replace(/\r\n /g, "").split("\r\n");
  const headers = Object.fromEntries(headerLines.map((line) => {
    const at = line.indexOf(":");
    return [line.slice(0, at).toLowerCase(), decodeWords(line.slice(at + 1).trim())];
  }));
  const boundary = headers["content-type"].match(/boundary="([^"]+)"/)[1];
  const parts = rest.join("\r\n\r\n").split(`--${boundary}`).slice(1, -1).map((part) => {
    const [partHead, ...partBody] = part.replace(/^\r\n/, "").split("\r\n\r\n");
    return { type: partHead.match(/Content-Type: ([^;]+)/)[1], body: Buffer.from(partBody.join("").replace(/\r\n/g, ""), "base64").toString("utf8") };
  });
  return {
    raw, headerLines, headers,
    text: parts.find((p) => p.type === "text/plain")?.body,
    html: parts.find((p) => p.type === "text/html")?.body,
  };
}

const register = (body) => request(app).post("/api/auth/register").send({ fullName: "Amina Rahman", email: "amina@example.org", password: "a-strong-password-1", ...body });
const noSecretsIn = (value) => Object.values(SECRETS).every((secret) => !JSON.stringify(value).includes(secret));

test("sign-up sends the verification email through Gmail: sender, recipient, reply-to, both versions, type", async () => {
  await SiteInfo.create({ key: "main", email: "hello@globentra.example" });
  const res = await register();
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(sent.length, 1);
  const [mail] = sent;
  assert.equal(mail.headers.from, '"GLOBENTRA Team" <globentra.team@gmail.example>');
  assert.equal(mail.headers.to, '"Amina Rahman" <amina@example.org>');
  assert.equal(mail.headers["reply-to"], '"GLOBENTRA Team" <hello@globentra.example>'); // answers reach the team
  assert.equal(mail.headers["x-globentra-type"], "verify-email");
  assert.equal(mail.headers["mime-version"], "1.0");
  const link = mail.text.match(/http:\/\/localhost:5173\/verify-email\?token=[a-f0-9]{64}/)?.[0];
  assert.ok(link, mail.text);
  assert.ok(mail.html.includes(`<a href="${link}"`)); // the HTML version has the same link, as a real link
  assert.ok(noSecretsIn(mail.raw)); // the Gmail secrets are never in the email
  assert.equal(email.getMockOutbox().length, 0); // nothing went to the test inbox

  // Admin -> Email's "recently sent" list: who, what, type, accepted. Never the text (it has the link).
  const [delivery] = email.getRecentDeliveries();
  assert.equal(delivery.to, "amina@example.org");
  assert.equal(delivery.type, "verify-email");
  assert.equal(delivery.ok, true);
  assert.equal(delivery.subject, mail.headers.subject);
  assert.equal(JSON.stringify(delivery).includes("token="), false);
});

test("Bangla emails: the subject and name arrive intact, and the HTML is built safely from the text", async () => {
  await register({ fullName: "আমিনা রহমান <img src=x onerror=alert(1)>", language: "bn" });
  const [mail] = sent;
  assert.match(mail.headers.subject, /[ঀ-৿]/); // a Bangla subject, decoded back correctly
  assert.ok(mail.headers.to.includes("আমিনা রহমান"), mail.headers.to);
  assert.match(mail.html, /<html lang="bn">/);
  assert.equal(mail.html.includes("<img src=x"), false);
  assert.ok(mail.html.includes("&lt;img src=x onerror=alert(1)&gt;"));
  // Every line sent to Google is plain ASCII and short, as email requires.
  for (const line of mail.raw.split("\r\n")) {
    assert.ok(/^[\x20-\x7E]*$/.test(line), `not ASCII: ${line}`);
    assert.ok(line.length <= 998, "line too long");
  }

  const html = email.renderEmailHtml("Open javascript:alert(1) or https://globentra.example/a?b=1&c=<x>");
  assert.equal(html.includes('href="javascript:'), false); // only web addresses become links
  assert.ok(html.includes('<a href="https://globentra.example/a?b=1&amp;c=&lt;x&gt;"') || html.includes('<a href="https://globentra.example/a?b=1&amp;c="'));
});

test("a line break typed into a subject or name cannot add a header (e.g. a hidden Bcc)", () => {
  const raw = email.buildMimeMessage({
    fromName: "GLOBENTRA", fromEmail: "globentra.team@gmail.example",
    to: "amina@example.org\r\nBcc: evil@example.org", toName: "Amina\r\nBcc: evil@example.org",
    replyTo: "hello@globentra.example", subject: "Hello\r\nBcc: evil@example.org\n\nfake body",
    text: "Body", html: "<p>Body</p>", tag: "test\r\nX-Evil: 1",
  });
  const { headerLines, text } = parseMime(raw);
  assert.equal(headerLines.some((line) => /^(Bcc|X-Evil):/i.test(line)), false);
  assert.equal(text, "Body");
  // Long Bangla subjects are split into pieces without breaking a letter.
  const long = "আপনার আবেদনের অবস্থা পরিবর্তন হয়েছে: অনুগ্রহ করে আপনার ড্যাশবোর্ড দেখুন";
  const parsed = parseMime(email.buildMimeMessage({ fromName: "G", fromEmail: "a@b.example", to: "c@d.example", subject: long, text: "x", html: "x" }));
  assert.equal(parsed.headers.subject, long);
});

test("if Gmail refuses, sign-up still works, password reset gives the same answer, and the failure is listed", async () => {
  failWith = "Gmail refused the email (403): Daily user sending limit exceeded.";
  const res = await register();
  assert.equal(res.status, 201); // the account exists; the person can ask for a new link later
  assert.ok(await User.exists({ email: "amina@example.org" }));
  const forgot = await request(app).post("/api/auth/forgot-password").send({ email: "amina@example.org" });
  assert.equal(forgot.status, 200);
  const unknown = await request(app).post("/api/auth/forgot-password").send({ email: "nobody@example.org" });
  assert.equal(forgot.body.message, unknown.body.message); // still never reveals who has an account
  const failed = email.getRecentDeliveries().find((d) => d.type === "verify-email");
  assert.equal(failed.ok, false);
  assert.match(failed.error, /sending limit/);
});

test("notification emails carry their type and respect the email preference", async () => {
  const { notify } = await import("../src/utils/notify.js");
  const student = await createUser();
  await notify(student.user._id, { type: "payment-success", title: "Payment received", message: "Thank you.", link: "/orders", email: true });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].headers["x-globentra-type"], "payment-success");
  assert.match(sent[0].text, /http:\/\/localhost:5173\/orders/);

  await User.updateOne({ _id: student.user._id }, { $set: { emailNotifications: false } });
  await notify(student.user._id, { type: "payment-refund", title: "Refunded", email: true });
  assert.equal(sent.length, 1); // turned off: no email
});

test("admins see Gmail, the daily limit and the recently sent emails (never the secrets), and can send a test email", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();

  const ok = await request(app).post("/api/admin/email/test").set("Authorization", admin.auth);
  assert.equal(ok.status, 200);
  assert.match(ok.body.message, new RegExp(`Test email sent to ${admin.user.email}`));
  assert.equal(sent.at(-1).headers.to.endsWith(`<${admin.user.email}>`), true);
  assert.match(sent.at(-1).text, /using Gmail/);

  failWith = "Google refused the Gmail sign-in (400 invalid_grant). The Gmail permission expired or was removed.";
  const bad = await request(app).post("/api/admin/email/test").set("Authorization", admin.auth);
  assert.equal(bad.status, 502);
  assert.match(bad.body.message, /invalid_grant/); // the admin sees Google's reason

  const status = await request(app).get("/api/admin/email/status").set("Authorization", admin.auth);
  assert.equal(status.body.provider, "gmail");
  assert.equal(status.body.providerName, "Gmail");
  assert.equal(status.body.real, true);
  assert.equal(status.body.dailyLimit, 500);
  assert.equal(status.body.retiredProvider, null);
  assert.deepEqual(status.body.from, { name: "GLOBENTRA Team", email: "globentra.team@gmail.example" });
  assert.deepEqual(status.body.recent.map((d) => [d.type, d.ok]), [["test", false], ["test", true]]); // newest first
  assert.ok(noSecretsIn(status.body));

  assert.equal((await request(app).post("/api/admin/email/test").set("Authorization", student.auth)).status, 403);
  assert.equal((await request(app).get("/api/admin/email/status").set("Authorization", student.auth)).status, 403);
});

test("the real Gmail calls: token from Google, reused, then the email with the token; Google's reasons on refusal", async () => {
  const realFetch = globalThis.fetch;
  const seen = [];
  const replies = [];
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status });
  try {
    globalThis.fetch = async (url, options) => { seen.push({ url, options }); return replies.shift(); };

    // 1) First email: a token, then the send.
    replies.push(json({ access_token: "ya29.first", expires_in: 3599 }), json({ id: "msg-1" }));
    assert.deepEqual(await realSend("Subject: hi\r\n\r\nbody"), { messageId: "msg-1" });
    assert.equal(seen[0].url, "https://oauth2.googleapis.com/token");
    const form = new URLSearchParams(seen[0].options.body);
    assert.equal(form.get("grant_type"), "refresh_token");
    assert.equal(form.get("client_id"), ENV.GMAIL_CLIENT_ID);
    assert.equal(form.get("refresh_token"), ENV.GMAIL_REFRESH_TOKEN);
    assert.equal(seen[1].url, "https://gmail.googleapis.com/gmail/v1/users/me/messages/send");
    assert.equal(seen[1].options.headers.authorization, "Bearer ya29.first");
    assert.equal(Buffer.from(JSON.parse(seen[1].options.body).raw, "base64url").toString("utf8"), "Subject: hi\r\n\r\nbody");

    // 2) Second email: the token is reused (no new token request).
    replies.push(json({ id: "msg-2" }));
    await realSend("x");
    assert.equal(seen.length, 3);
    assert.equal(seen[2].options.headers.authorization, "Bearer ya29.first");

    // 3) Google says the token ended early (401): one new token, one retry.
    replies.push(json({ error: { message: "Invalid Credentials" } }, 401), json({ access_token: "ya29.second", expires_in: 3599 }), json({ id: "msg-3" }));
    assert.deepEqual(await realSend("x"), { messageId: "msg-3" });
    assert.equal(seen.at(-1).options.headers.authorization, "Bearer ya29.second");

    // 4) Gmail refuses (daily limit): its reason and what to do.
    replies.push(json({ error: { code: 403, message: "Daily user sending limit exceeded." } }, 403));
    await assert.rejects(realSend("x"), /Gmail refused the email \(403\): Daily user sending limit exceeded\..*resets within 24 hours/);

    // 5) The permission was removed: a clear "make a new token" message.
    email.gmail.token = null;
    replies.push(json({ error: "invalid_grant", error_description: "Token has been expired or revoked." }, 400));
    await assert.rejects(realSend("x"), /Google refused the Gmail sign-in \(400 invalid_grant\)\. The Gmail permission expired or was removed: run "npm run gmail:token" again/);

    // 6) Wrong client ID/secret.
    replies.push(json({ error: "invalid_client" }, 401));
    await assert.rejects(realSend("x"), /GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET is wrong/);
  } finally {
    globalThis.fetch = realFetch;
    email.gmail.token = null;
  }
});

test("the server refuses to start with Gmail but without its settings", () => {
  const base = { MONGODB_URI: "mongodb://x", JWT_SECRET: "s", JWT_EXPIRES_IN: "1h", CLIENT_URL: "http://x", NODE_ENV: "development" };
  const withEnv = (vars, fn) => {
    const keep = { ...process.env };
    Object.assign(process.env, base, vars);
    try { return fn(); } finally { for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep); }
  };
  assert.throws(() => withEnv({ GMAIL_REFRESH_TOKEN: "" }, validateEnv), /EMAIL_PROVIDER=gmail needs: GMAIL_REFRESH_TOKEN/);
  assert.throws(() => withEnv({ GMAIL_CLIENT_ID: "", GMAIL_CLIENT_SECRET: " " }, validateEnv), /needs: GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET/);
  assert.throws(() => withEnv({ EMAIL_FROM: "not an email" }, validateEnv), /EMAIL_FROM must be the Gmail address/);
  assert.throws(() => withEnv({ EMAIL_PROVIDER: "smtp" }, validateEnv), /EMAIL_PROVIDER must be "mock" or "gmail"/);
  assert.doesNotThrow(() => withEnv({}, validateEnv)); // gmail with all its settings
  assert.doesNotThrow(() => withEnv({ EMAIL_PROVIDER: "mock" }, validateEnv));
  // An old setting from before Gmail does not take the site down; start-up says what to do.
  assert.doesNotThrow(() => withEnv({ EMAIL_PROVIDER: "brevo" }, validateEnv));
  const lines = withEnv({ EMAIL_PROVIDER: "mailjet" }, describeModes).join("\n");
  assert.match(lines, /Email: mock/);
  assert.match(lines, /EMAIL_PROVIDER=mailjet is no longer supported.*Set EMAIL_PROVIDER=gmail/);
});

test("an old EMAIL_PROVIDER setting (brevo) means test mode: nothing is sent, and admins are told", async () => {
  process.env.EMAIL_PROVIDER = "brevo";
  const admin = await createUser({ role: "admin" });
  const res = await register();
  assert.equal(res.status, 201);
  assert.equal(sent.length, 0); // Gmail was not used
  assert.equal(email.getMockOutbox()[0].to, "amina@example.org"); // kept in the test inbox instead

  const status = await request(app).get("/api/admin/email/status").set("Authorization", admin.auth);
  assert.equal(status.body.provider, "mock");
  assert.equal(status.body.real, false);
  assert.equal(status.body.retiredProvider, "brevo");
  assert.deepEqual(status.body.recent, []);
});
