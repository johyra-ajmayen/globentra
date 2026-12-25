// Shared setup for the automated tests.
//
// SAFETY: tests NEVER use your real database or your real upload folders.
// - The database is a throw-away MongoDB that lives in memory and disappears afterwards.
// - Uploads go to a temporary folder that is deleted afterwards.
// - .env is never loaded (only src/server.js loads it, and tests do not import server.js).
import fs from "fs";
import os from "os";
import path from "path";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";

// These must be set BEFORE any app file is imported, because some files read them at load time.
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "globentra-test-"));
process.env.UPLOADS_DIR = path.join(tempRoot, "uploads");
process.env.PRIVATE_UPLOADS_DIR = path.join(tempRoot, "private");
process.env.JWT_SECRET = "test-only-secret-not-used-anywhere-else";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";
delete process.env.MONGODB_URI; // nothing in the tests may reach a real database
// Payments go through SSLCommerz. The tests use made-up store settings and a FAKE gateway
// (see payOrder below): nothing ever reaches the real SSLCommerz.
process.env.SSLCOMMERZ_STORE_ID = "teststore";
process.env.SSLCOMMERZ_STORE_PASSWORD = "test-password";
process.env.PUBLIC_API_URL = "https://api.globentra.test";
delete process.env.SSLCOMMERZ_LIVE;

let mongo;

// Starts the in-memory database and loads the real Express app.
// Returns everything a test file needs.
export async function startTestApp() {
  // 60 s to start: on a busy PC with little free memory the default 10 s is not always enough.
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  const uri = mongo.getUri();
  // Extra guard: refuse to run against anything that is not the local in-memory server.
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+\//.test(uri)) throw new Error(`Refusing to test against ${uri}`);
  await mongoose.connect(uri);

  // Imported only now, after the environment above is in place.
  const { default: app } = await import("../src/app.js");
  return app;
}

// Stops the database and removes the temporary folders.
export async function stopTestApp() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  fs.rmSync(tempRoot, { recursive: true, force: true });
}

// Empties every collection, so each test starts from a clean, known state.
export async function clearDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

// Creates a user directly in the test database and returns it with a ready-to-use
// "Authorization" header value.
// Admins need two-step sign-in (Phase 0), so test admins get it ON by default, with a known
// authenticator secret: `twoFactorCode()` gives the code their app would show now (pass
// offset: 1 for a second code, as each code works only once). twoFactor: false = an admin who
// has not set it up yet.
let userCounter = 0;
export async function createUser({ role = "applicant", isActive = true, password = "password123", twoFactor = role === "admin" } = {}) {
  const { default: User } = await import("../src/models/user.js");
  const { default: generateToken } = await import("../src/utils/generateToken.js");
  const tf = await import("../src/utils/twoFactor.js");
  userCounter += 1;
  const secret = twoFactor ? tf.generateSecret() : null;
  const user = await User.create({
    fullName: `Test ${role} ${userCounter}`,
    email: `${role}${userCounter}@test.local`,
    password,
    role,
    isActive,
    ...(secret ? { twoFactor: { enabled: true, enabledAt: new Date(), secret: tf.encryptSecret(secret), recoveryCodes: [] } } : {}),
  });
  return {
    user,
    password,
    auth: `Bearer ${generateToken(user)}`,
    twoFactorCode: secret ? (offset = 0) => tf.codeAt(secret, tf.currentStep() + offset) : null,
  };
}

// A tiny fake PDF for upload tests.
export const fakePdf = Buffer.from("%PDF-1.4 globentra test file");

// Supertest helper: upload the fake PDF as the "file" field.
export function attachPdf(req, fileName = "draft.pdf") {
  return req.attach("file", fakePdf, { filename: fileName, contentType: "application/pdf" });
}

// Supertest helper: read a download response as raw bytes.
export function asBuffer(req) {
  return req.buffer(true).parse((res, done) => {
    const chunks = [];
    res.on("data", (chunk) => chunks.push(chunk));
    res.on("end", () => done(null, Buffer.concat(chunks)));
  });
}

// True if a stored path ("/uploads/x" or "/private/x") exists in the temporary folders.
export function storedFileExists(storedPath) {
  const folder = storedPath.startsWith("/private/") ? process.env.PRIVATE_UPLOADS_DIR : process.env.UPLOADS_DIR;
  return fs.existsSync(path.join(folder, path.basename(storedPath)));
}

// Writes a file straight into the temporary PUBLIC uploads folder and returns its stored path.
export function writePublicUpload(name, content = "test") {
  fs.mkdirSync(process.env.UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(process.env.UPLOADS_DIR, name), content);
  return `/uploads/${name}`;
}

// Pays an order the way a customer does, with SSLCommerz FAKED: opens the checkout, then comes
// back from the "payment page" with a payment the fake SSLCommerz confirms. Returns the order
// as saved afterwards. cardType = how SSLCommerz names the way the customer paid.
export const TEST_BILLING = { phone: "01711-000000", address: "House 1, Road 2", city: "Dhaka", postcode: "1207" };
export async function payOrder(app, who, orderId, { cardType = "BKASH-BKash" } = {}) {
  const { gateway } = await import("../src/utils/sslcommerz.js");
  const { default: Order } = await import("../src/models/order.js");
  const real = { ...gateway };
  try {
    gateway.createSession = async () => ({ status: "SUCCESS", GatewayPageURL: "https://sandbox.sslcommerz.com/EasyCheckOut/test" });
    await request(app).post(`/api/orders/${orderId}/checkout`).set("Authorization", who.auth).send(TEST_BILLING).expect(200);
    const order = await Order.findById(orderId).lean();
    const tranId = order.tranIds.at(-1);
    gateway.validate = async () => ({
      status: "VALID", tran_id: tranId, val_id: "VAL-TEST", amount: Number(order.amount).toFixed(2), currency: order.currency,
      bank_tran_id: `BANK${String(orderId).slice(-6).toUpperCase()}`, card_type: cardType, risk_level: "0",
    });
    await request(app).post(`/api/payments/sslcommerz/return?result=success&order=${orderId}`).type("form").send({ val_id: "VAL-TEST" }).expect(303);
    return Order.findById(orderId).lean();
  } finally {
    Object.assign(gateway, real);
  }
}
