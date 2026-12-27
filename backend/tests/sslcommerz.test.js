// Module 28: real payments through SSLCommerz. The gateway is FAKED here (no network): the tests
// check what we send, and that only a payment SSLCommerz itself confirms can mark an order paid.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Order, DocumentRequest, Notification, gateway, validateEnv;
const real = {};
const ENV = {
  SSLCOMMERZ_STORE_ID: "teststore", SSLCOMMERZ_STORE_PASSWORD: "test-password",
  PUBLIC_API_URL: "https://api.globentra.test", SSLCOMMERZ_LIVE: "",
};
const saved = {};

before(async () => {
  app = await startTestApp();
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ gateway } = await import("../src/utils/sslcommerz.js"));
  ({ validateEnv } = await import("../src/config/env.js"));
  Object.assign(real, gateway);
});
after(async () => {
  Object.assign(gateway, real);
  await stopTestApp();
});

// The fake gateway: records every call; each test sets the answers it needs.
let calls;
beforeEach(async () => {
  await clearDatabase();
  for (const [k, v] of Object.entries(ENV)) { saved[k] = process.env[k]; process.env[k] = v; }
  calls = { sessions: [], validations: [], queries: [] };
  gateway.createSession = async (fields) => { calls.sessions.push(fields); return { status: "SUCCESS", GatewayPageURL: "https://sandbox.sslcommerz.com/EasyCheckOut/abc123", sessionkey: "S1" }; };
  gateway.validate = async (valId) => { calls.validations.push(valId); return { status: "INVALID_TRANSACTION" }; };
  gateway.queryByTranId = async (tranId) => { calls.queries.push(tranId); return { APIConnect: "DONE", no_of_trans_found: 0, element: [] }; };
});
afterEach(() => {
  for (const k of Object.keys(ENV)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

const BILLING = { phone: "01711-000000", address: "House 1, Road 2", city: "Dhaka", postcode: "1207", acceptRefundPolicy: true };
async function paidServiceOrder(amount = 1500) {
  const admin = await createUser({ role: "admin" });
  await request(app).put("/api/admin/pricing/make").set("Authorization", admin.auth).send({ amount }).expect(200);
  const student = await createUser();
  const { body } = await request(app).post("/api/document-requests").set("Authorization", student.auth)
    .send({ serviceType: "make", title: "My SOP", userNotes: "Please draft it" }).expect(201);
  return { student, admin, order: body.order };
}
const checkout = (who, id, body = BILLING) => request(app).post(`/api/orders/${id}/checkout`).set("Authorization", who.auth).send(body);
const confirmed = (tranId, extra = {}) => ({
  status: "VALID", tran_id: tranId, val_id: "VAL123", amount: "1500.00", currency: "BDT",
  currency_type: "BDT", currency_amount: "1500.00", bank_tran_id: "BANK789", card_type: "BKASH-BKash", risk_level: "0", ...extra,
});
const ipn = (fields) => request(app).post("/api/payments/sslcommerz/ipn").type("form").send(fields);

test("checkout opens an SSLCommerz session for the server's own amount", async () => {
  const { student, order } = await paidServiceOrder();
  const res = await checkout(student, order._id);
  assert.equal(res.status, 200);
  assert.equal(res.body.url, "https://sandbox.sslcommerz.com/EasyCheckOut/abc123");

  const [sent] = calls.sessions;
  assert.equal(sent.total_amount, "1500.00");
  assert.equal(sent.currency, "BDT");
  assert.ok(sent.tran_id.length <= 30);
  assert.equal(sent.success_url, `https://api.globentra.test/api/payments/sslcommerz/return?result=success&order=${order._id}`);
  assert.equal(sent.cancel_url, `https://api.globentra.test/api/payments/sslcommerz/return?result=cancelled&order=${order._id}`);
  assert.equal(sent.ipn_url, "https://api.globentra.test/api/payments/sslcommerz/ipn");
  assert.equal(sent.cus_email, student.user.email);
  assert.equal(sent.cus_phone, BILLING.phone);
  assert.equal(sent.product_profile, "non-physical-goods");
  assert.equal(sent.shipping_method, "NO");
  assert.equal(sent.store_passwd, undefined); // credentials are added inside utils/sslcommerz.js, never logged here

  const stored = await Order.findById(order._id).lean();
  assert.deepEqual(stored.tranIds, [sent.tran_id]);
  assert.equal(stored.attempts, 1);
  assert.equal(stored.status, "pending");
  assert.ok(stored.refundPolicyAcceptedAt, "when the customer accepted the Refund Policy is kept");
  assert.equal(sent.acceptRefundPolicy, undefined, "the tick is not sent to SSLCommerz");
  // Billing details are passed on, not stored.
  assert.equal(JSON.stringify(stored).includes("01711"), false);
});

test("checkout refuses bad input, other people's orders and tiny amounts; the old practice page is gone", async () => {
  const { student, order } = await paidServiceOrder();
  const other = await createUser();
  assert.equal((await checkout(student, order._id, { ...BILLING, phone: "abc" })).status, 400);
  assert.equal((await checkout(student, order._id, { ...BILLING, city: "" })).status, 400);
  // The Refund Policy must be accepted before paying.
  const { acceptRefundPolicy, ...noTick } = BILLING;
  const unticked = await checkout(student, order._id, noTick);
  assert.equal(unticked.status, 400);
  assert.match(unticked.body.message, /Refund Policy/);
  assert.equal((await checkout(student, order._id, { ...BILLING, acceptRefundPolicy: "yes" })).status, 400);
  assert.equal((await checkout(other, order._id)).status, 404);
  assert.equal((await request(app).post(`/api/orders/${order._id}/pay`).set("Authorization", student.auth).send({ outcome: "success" })).status, 404);
  assert.equal(calls.sessions.length, 0);

  await clearDatabase();
  const small = await paidServiceOrder(5);
  const res = await checkout(small.student, small.order._id);
  assert.equal(res.status, 400);
  assert.match(res.body.message, /between 10 and 500,000 BDT/);
});

test("a gateway problem is reported without details", async () => {
  const { student, order } = await paidServiceOrder();
  gateway.createSession = async () => ({ status: "FAILED", failedreason: "Store Credential Error Or Store is De-active" });
  const refused = await checkout(student, order._id);
  assert.equal(refused.status, 502);
  assert.doesNotMatch(refused.body.message, /Credential/);
  gateway.createSession = async () => { throw new Error("timeout"); };
  assert.equal((await checkout(student, order._id)).status, 502);
});

test("the IPN marks the order paid only after SSLCommerz confirms it, and only once", async () => {
  const { student, order } = await paidServiceOrder();
  await checkout(student, order._id);
  const tranId = calls.sessions[0].tran_id;
  gateway.validate = async (valId) => { calls.validations.push(valId); return confirmed(tranId); };

  // The posted fields are NOT trusted: the order is paid because validate() confirmed it.
  const res = await ipn({ val_id: "VAL123", tran_id: "whatever", status: "VALID", amount: "1" });
  assert.equal(res.status, 200);
  assert.equal(res.text, "PAID");
  assert.deepEqual(calls.validations, ["VAL123"]);

  const paid = await Order.findById(order._id).lean();
  assert.equal(paid.status, "paid");
  assert.equal(paid.paymentRef, "BANK789");
  assert.equal(paid.paymentMethod, "BKASH-BKash");
  assert.equal(paid.riskLevel, 0);
  assert.equal((await DocumentRequest.findById(paid.documentRequest).lean()).paymentStatus, "paid");

  assert.equal((await ipn({ val_id: "VAL123" })).text, "ALREADY-PAID"); // repeated notification
  assert.equal(await Notification.countDocuments({ user: student.user._id, type: "payment-success" }), 1);
});

test("the IPN rejects wrong amounts, wrong currencies, unknown transactions and failed payments", async () => {
  const { student, order } = await paidServiceOrder();
  await checkout(student, order._id);
  const tranId = calls.sessions[0].tran_id;
  const cases = [
    confirmed(tranId, { amount: "15.00", currency_amount: "15.00" }), // paid too little
    confirmed(tranId, { currency_type: "USD", currency: "USD" }),      // other currency
    confirmed("GLBsomeoneelse123"),                                    // not our transaction
    confirmed(tranId, { status: "FAILED" }),
    { status: "INVALID_TRANSACTION" },
  ];
  for (const answer of cases) {
    gateway.validate = async () => answer;
    const res = await ipn({ val_id: "VALX" });
    assert.equal(res.text, "REJECTED", JSON.stringify(answer));
  }
  assert.equal((await ipn({})).text, "IGNORED"); // nothing to check
  assert.equal((await Order.findById(order._id).lean()).status, "pending");
});

test("coming back from SSLCommerz: confirmed -> success; unconfirmed -> pending; cancelled -> can retry", async () => {
  const { student, order } = await paidServiceOrder();
  await checkout(student, order._id);
  const tranId = calls.sessions[0].tran_id;
  const back = (result, body = {}) => request(app).post(`/api/payments/sslcommerz/return?result=${result}&order=${order._id}`).set("Origin", "https://sandbox.sslcommerz.com").type("form").send(body); // a browser form post from SSLCommerz

  // A "success" return that SSLCommerz does not confirm changes nothing.
  const forged = await back("success", { val_id: "FAKE", status: "VALID" });
  assert.equal(forged.status, 303);
  assert.equal(forged.headers.location, `http://localhost:5173/checkout/${order._id}?payment=pending`);
  assert.deepEqual(calls.queries, [tranId]); // it asked SSLCommerz about our own transaction
  assert.equal((await Order.findById(order._id).lean()).status, "pending");

  const cancelled = await back("cancelled");
  assert.equal(cancelled.headers.location, `http://localhost:5173/checkout/${order._id}?payment=cancelled`);
  const afterCancel = await Order.findById(order._id).lean();
  assert.equal(afterCancel.status, "failed");
  assert.equal(afterCancel.failureReason, "Payment cancelled");

  // A real payment: SSLCommerz confirms it when we ask.
  gateway.queryByTranId = async (t) => ({ APIConnect: "DONE", no_of_trans_found: 1, element: [confirmed(t)] });
  const ok = await back("success");
  assert.equal(ok.headers.location, `http://localhost:5173/checkout/${order._id}?payment=success`);
  assert.equal((await Order.findById(order._id).lean()).status, "paid");

  // Unknown orders go to the orders list.
  const lost = await request(app).get("/api/payments/sslcommerz/return?result=success&order=nope");
  assert.equal(lost.headers.location, "http://localhost:5173/orders");
});

test("'check again' asks SSLCommerz, for the owner only", async () => {
  const { student, order } = await paidServiceOrder();
  const other = await createUser();
  await checkout(student, order._id);
  gateway.queryByTranId = async (t) => ({ APIConnect: "DONE", no_of_trans_found: 1, element: [confirmed(t)] });
  assert.equal((await request(app).post(`/api/orders/${order._id}/check-payment`).set("Authorization", other.auth)).status, 404);
  const res = await request(app).post(`/api/orders/${order._id}/check-payment`).set("Authorization", student.auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.order.status, "paid");
});

test("the site says 'test payments' with the test store and not with the live store", async () => {
  const { student, order } = await paidServiceOrder();
  const get = () => request(app).get(`/api/orders/${order._id}`).set("Authorization", student.auth);
  let body = (await get()).body;
  assert.equal(body.testMode, true);
  process.env.SSLCOMMERZ_LIVE = "true";
  body = (await get()).body;
  assert.equal(body.testMode, false);
});

test("the server refuses to start with half the SSLCommerz settings, or without https in production", () => {
  const base = { MONGODB_URI: "mongodb://x", JWT_SECRET: "s", JWT_EXPIRES_IN: "1h", CLIENT_URL: "http://x", NODE_ENV: "development" };
  const withEnv = (vars, fn) => {
    const keep = { ...process.env };
    Object.assign(process.env, base, vars);
    try { return fn(); } finally { for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k]; Object.assign(process.env, keep); }
  };
  assert.throws(() => withEnv({ SSLCOMMERZ_STORE_ID: "", SSLCOMMERZ_STORE_PASSWORD: "" }, validateEnv), /SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD/);
  assert.throws(() => withEnv({ NODE_ENV: "production", JWT_SECRET: "x".repeat(40), PUBLIC_API_URL: "http://api.test" }, validateEnv), /https/);
  assert.doesNotThrow(() => withEnv({}, validateEnv));
});

test("without the SSLCommerz settings (a developer PC), Pay explains that payment is not set up", async () => {
  const { student, order } = await paidServiceOrder();
  delete process.env.SSLCOMMERZ_STORE_ID;
  const res = await checkout(student, order._id);
  assert.equal(res.status, 503);
  assert.match(res.body.message, /not set up/);
  assert.equal(calls.sessions.length, 0);
});

test("a PAID request cannot be cancelled into a fake refund; an unpaid one still can", async () => {
  const { student, order } = await paidServiceOrder();
  await checkout(student, order._id);
  gateway.validate = async () => confirmed(calls.sessions[0].tran_id);
  await ipn({ val_id: "VAL123" });

  const requestId = (await Order.findById(order._id).lean()).documentRequest;
  const res = await request(app).delete(`/api/document-requests/${requestId}`).set("Authorization", student.auth);
  assert.equal(res.status, 409);
  assert.match(res.body.message, /contact us/);
  assert.equal((await Order.findById(order._id).lean()).status, "paid");
  assert.ok(await DocumentRequest.exists({ _id: requestId }));

  const unpaid = await paidServiceOrder();
  const unpaidId = (await Order.findById(unpaid.order._id).lean()).documentRequest;
  const ok = await request(app).delete(`/api/document-requests/${unpaidId}`).set("Authorization", unpaid.student.auth);
  assert.equal(ok.status, 200);
  assert.equal((await Order.findById(unpaid.order._id).lean()).status, "cancelled");
});

test("admin connection test shows SSLCommerz's answer, never the secrets; customers can't use it", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();
  let res = await request(app).post("/api/admin/payments/test-gateway").set("Authorization", admin.auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
  assert.deepEqual(res.body.settings, { store: "test", storeIdSet: true, storePasswordSet: true, publicApiUrl: "https://api.globentra.test" });
  assert.equal(calls.sessions[0].total_amount, "10.00");
  assert.equal(await Order.countDocuments(), 0, "no order is made");
  assert.ok(!JSON.stringify(res.body).includes("test-password") && !JSON.stringify(res.body).includes("teststore"));

  gateway.createSession = async () => ({ status: "FAILED", failedreason: "Store Credential Error Or Store is De-active" });
  res = await request(app).post("/api/admin/payments/test-gateway").set("Authorization", admin.auth);
  assert.equal(res.body.ok, false);
  assert.equal(res.body.reason, "Store Credential Error Or Store is De-active");

  assert.equal((await request(app).post("/api/admin/payments/test-gateway").set("Authorization", student.auth)).status, 403);
});
