// Start-up configuration checks (no database or server needed).
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { validateEnv, describeModes } from "../src/config/env.js";

const saved = { ...process.env };
afterEach(() => {
  for (const key of ["MONGODB_URI", "JWT_SECRET", "JWT_EXPIRES_IN", "CLIENT_URL", "NODE_ENV", "PAYMENT_PROVIDER", "AI_PROVIDER", "EMAIL_PROVIDER"]) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

const setValid = () => {
  process.env.MONGODB_URI = "mongodb://127.0.0.1:1/test";
  process.env.JWT_SECRET = "x".repeat(48);
  process.env.JWT_EXPIRES_IN = "7d";
  process.env.CLIENT_URL = "http://localhost:5173";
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
