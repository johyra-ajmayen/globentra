// Start-up configuration checks (no database or server needed).
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { validateEnv, describeModes } from "../src/config/env.js";

const saved = { ...process.env };
afterEach(() => {
  for (const key of ["MONGODB_URI", "JWT_SECRET", "JWT_EXPIRES_IN", "CLIENT_URL", "NODE_ENV", "PAYMENT_PROVIDER", "AI_PROVIDER", "EMAIL_PROVIDER", "STORAGE_DRIVER", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_ENDPOINT", "UPLOADS_DIR", "ALLOW_SANDBOX_PAYMENTS"]) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

const setValid = () => {
  process.env.MONGODB_URI = "mongodb://127.0.0.1:1/test";
  process.env.JWT_SECRET = "x".repeat(48);
  process.env.JWT_EXPIRES_IN = "7d";
  process.env.CLIENT_URL = "http://localhost:5173";
  delete process.env.PAYMENT_PROVIDER;
  process.env.ALLOW_SANDBOX_PAYMENTS = "true"; // the sandbox check has its own test below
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
  delete process.env.PAYMENT_PROVIDER;
  delete process.env.AI_PROVIDER;
  delete process.env.EMAIL_PROVIDER;
  delete process.env.NODE_ENV;
  assert.equal(describeModes().length, 1);
  assert.match(describeModes()[0], /Payments: sandbox \| AI guide: mock \| Email: mock/);

  process.env.NODE_ENV = "production";
  const lines = describeModes();
  assert.match(lines[1], /^WARNING: payments, AI guide, email still run in test\/demo mode/);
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

test("simulated payments refuse to start in production unless ALLOW_SANDBOX_PAYMENTS=true", () => {
  setValid();
  delete process.env.ALLOW_SANDBOX_PAYMENTS;
  delete process.env.PAYMENT_PROVIDER; // sandbox is the default
  assert.doesNotThrow(() => validateEnv()); // fine in development

  process.env.NODE_ENV = "production";
  assert.throws(() => validateEnv(), /PAYMENT_PROVIDER=sandbox .* not allowed in production.*ALLOW_SANDBOX_PAYMENTS=true/);
  process.env.ALLOW_SANDBOX_PAYMENTS = "1"; // only the exact word "true" counts
  assert.throws(() => validateEnv(), /not allowed in production/);

  process.env.ALLOW_SANDBOX_PAYMENTS = "true";
  assert.doesNotThrow(() => validateEnv());
  assert.ok(describeModes().some((line) => /ALLOW_SANDBOX_PAYMENTS=true/.test(line)));
});
