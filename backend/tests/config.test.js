// Start-up configuration checks (no database or server needed).
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { validateEnv, describeModes } from "../src/config/env.js";

const saved = { ...process.env };
afterEach(() => {
  for (const key of ["MONGODB_URI", "JWT_SECRET", "JWT_EXPIRES_IN", "CLIENT_URL", "NODE_ENV", "SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD", "SSLCOMMERZ_LIVE", "PUBLIC_API_URL", "AI_PROVIDER", "EMAIL_PROVIDER", "STORAGE_DRIVER", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_ENDPOINT", "UPLOADS_DIR"]) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

const setValid = () => {
  process.env.MONGODB_URI = "mongodb://127.0.0.1:1/test";
  process.env.JWT_SECRET = "x".repeat(48);
  process.env.JWT_EXPIRES_IN = "7d";
  process.env.CLIENT_URL = "http://localhost:5173";
  // Payments go through SSLCommerz; a live server needs these (made-up values here).
  process.env.SSLCOMMERZ_STORE_ID = "teststore";
  process.env.SSLCOMMERZ_STORE_PASSWORD = "test-password";
  process.env.PUBLIC_API_URL = "https://api.globentra.test";
};

test("missing settings stop the server, naming only the variables (never values)", () => {
  setValid();
  delete process.env.MONGODB_URI;
  assert.throws(() => validateEnv(), /MONGODB_URI/);
});

test("a short JWT secret is refused in production but allowed in development", () => {
  setValid();
  process.env.JWT_SECRET = "short-dev-secret";
  delete process.env.NODE_ENV;
  assert.doesNotThrow(() => validateEnv());
  process.env.NODE_ENV = "production";
  assert.throws(() => validateEnv(), /too short for production/);
  process.env.JWT_SECRET = "y".repeat(32);
  assert.doesNotThrow(() => validateEnv());
});

test("the start-up summary warns when demo modes run in production", () => {
  delete process.env.AI_PROVIDER;
  delete process.env.EMAIL_PROVIDER;
  delete process.env.NODE_ENV;
  assert.equal(describeModes().length, 1);
  assert.match(describeModes()[0], /Payments: not set up \(SSLCommerz settings missing\) \| AI guide: mock \| Email: mock/);

  process.env.NODE_ENV = "production";
  process.env.SSLCOMMERZ_STORE_ID = "teststore"; // a live server always has the SSLCommerz settings
  const lines = describeModes();
  assert.match(lines[1], /^WARNING: payments \(SSLCommerz TEST store, no real money\), AI guide, email still run in test\/demo mode/);
});

test("file storage: s3 needs its bucket settings; local disk in production is warned about", () => {
  setValid();
  process.env.STORAGE_DRIVER = "dropbox";
  assert.throws(() => validateEnv(), /STORAGE_DRIVER must be "local", "s3" or "mongodb"/);

  process.env.STORAGE_DRIVER = "s3";
  delete process.env.S3_BUCKET;
  delete process.env.S3_ACCESS_KEY_ID;
  delete process.env.S3_SECRET_ACCESS_KEY;
  assert.throws(() => validateEnv(), /STORAGE_DRIVER=s3 needs: S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY/);
  process.env.S3_BUCKET = "b";
  process.env.S3_ACCESS_KEY_ID = "k";
  process.env.S3_SECRET_ACCESS_KEY = "s";
  assert.doesNotThrow(() => validateEnv());
  process.env.NODE_ENV = "production";
  process.env.S3_ENDPOINT = "http://insecure.example";
  assert.throws(() => validateEnv(), /S3_ENDPOINT must start with https/);
  process.env.S3_ENDPOINT = "https://acc.r2.cloudflarestorage.com";
  assert.doesNotThrow(() => validateEnv());
  assert.match(describeModes()[0], /Files: object storage \(s3\)/);
  assert.ok(!describeModes().some((line) => /DELETED on every redeploy/.test(line)));

  // MongoDB (GridFS) needs no extra settings: it uses the app's own database.
  process.env.STORAGE_DRIVER = "mongodb";
  assert.doesNotThrow(() => validateEnv());
  assert.match(describeModes()[0], /Files: database \(mongodb\)/);
  assert.ok(!describeModes().some((line) => /DELETED on every redeploy/.test(line)));

  process.env.STORAGE_DRIVER = "local";
  delete process.env.UPLOADS_DIR;
  assert.ok(describeModes().some((line) => /DELETED on every redeploy/.test(line)));
});

test("a live server will not start without the SSLCommerz settings; a developer PC may leave them out", () => {
  setValid();
  for (const name of ["SSLCOMMERZ_STORE_ID", "SSLCOMMERZ_STORE_PASSWORD", "PUBLIC_API_URL"]) delete process.env[name];
  assert.doesNotThrow(() => validateEnv()); // development: payment is simply not set up
  assert.ok(describeModes()[0].includes("Payments: not set up"));

  process.env.NODE_ENV = "production";
  assert.throws(() => validateEnv(), /SSLCommerz need: SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD, PUBLIC_API_URL/);

  setValid();
  assert.doesNotThrow(() => validateEnv());
  assert.ok(describeModes()[0].includes("Payments: sslcommerz (test store)"));
  // The old practice checkout setting no longer changes anything.
  process.env.PAYMENT_PROVIDER = "sandbox";
  assert.doesNotThrow(() => validateEnv());
  assert.ok(describeModes()[0].includes("Payments: sslcommerz (test store)"));
  delete process.env.PAYMENT_PROVIDER;
});
