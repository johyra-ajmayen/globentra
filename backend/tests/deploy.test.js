// Settings used by the Vercel + Render deployment (Module 14).
import { test, before, after, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, createUser } from "./helpers.js";

// Two allowed website addresses (e.g. the Vercel address and a custom domain), one with a
// trailing slash, set BEFORE the app loads (CORS is configured when app.js is imported).
process.env.CLIENT_URL = "https://globentra.vercel.app/, https://www.globentra.com";

let app, clientOrigins, primaryClientUrl, describeModes, devInboxEnabled, appLink;
before(async () => {
  app = await startTestApp();
  ({ clientOrigins, primaryClientUrl, describeModes } = await import("../src/config/env.js"));
  ({ devInboxEnabled, appLink } = await import("../src/utils/email.js"));
});
after(stopTestApp);
afterEach(() => {
  delete process.env.ALLOW_DEV_INBOX;
  delete process.env.NODE_ENV;
});

test("CLIENT_URL may list several addresses; trailing slashes are removed", () => {
  assert.deepEqual(clientOrigins(), ["https://globentra.vercel.app", "https://www.globentra.com"]);
  assert.equal(primaryClientUrl(), "https://globentra.vercel.app");
});

test("CORS allows each listed website and blocks every other one", async () => {
  for (const origin of ["https://globentra.vercel.app", "https://www.globentra.com"]) {
    const res = await request(app).get("/api/health").set("Origin", origin);
    assert.equal(res.headers["access-control-allow-origin"], origin);
  }
  const evil = await request(app).get("/api/health").set("Origin", "https://evil.example");
  assert.equal(evil.headers["access-control-allow-origin"], undefined);

  const preflight = await request(app).options("/api/auth/login")
    .set("Origin", "https://www.globentra.com").set("Access-Control-Request-Method", "POST");
  assert.equal(preflight.status, 204);
});

test("email links use the main website address", () => {
  assert.equal(appLink("/reset-password", "abc"), "https://globentra.vercel.app/reset-password?token=abc");
});

test("the dev inbox is off in production unless ALLOW_DEV_INBOX=1 is set on purpose", async () => {
  const admin = await createUser({ role: "admin" });
  process.env.NODE_ENV = "production";
  assert.equal(devInboxEnabled(), false);
  assert.equal((await request(app).get("/api/admin/dev/emails").set("Authorization", admin.auth)).status, 404);

  process.env.ALLOW_DEV_INBOX = "1";
  assert.equal(devInboxEnabled(), true);
  assert.equal((await request(app).get("/api/admin/dev/emails").set("Authorization", admin.auth)).status, 200);

  // Still admin-only.
  const student = await createUser();
  assert.equal((await request(app).get("/api/admin/dev/emails").set("Authorization", student.auth)).status, 403);
  // And the start-up summary warns about it.
  assert.ok(describeModes().some((line) => /ALLOW_DEV_INBOX=1/.test(line)));
});

test("ALLOW_DEV_INBOX has no effect with a real email provider", () => {
  process.env.NODE_ENV = "production";
  process.env.ALLOW_DEV_INBOX = "1";
  process.env.EMAIL_PROVIDER = "smtp";
  try {
    assert.equal(devInboxEnabled(), false);
  } finally {
    delete process.env.EMAIL_PROVIDER;
  }
});
