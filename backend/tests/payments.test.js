// Pricing, orders and the SANDBOX checkout (test mode: no real money, no card data).
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf, asBuffer } from "./helpers.js";

let app, Order, DocumentRequest, admin;
before(async () => {
  app = await startTestApp();
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
});
afterEach(() => { delete process.env.PAYMENT_PROVIDER; });

// ---------- helpers ----------
const setPrice = (serviceType, body) =>
  request(app).put(`/api/admin/pricing/${serviceType}`).set("Authorization", admin.auth).send(body);
const submit = (who, body) =>
  request(app).post("/api/document-requests").set("Authorization", who.auth)
    .send({ serviceType: "make", title: "My SOP", userNotes: "Please draft it", ...body });
const pay = (who, orderId, outcome = "success") =>
  request(app).post(`/api/orders/${orderId}/pay`).set("Authorization", who.auth).send({ outcome });

// ---------- pricing ----------
test("pricing is admin-only and validated; the public sees only active prices", async () => {
  const a = await createUser();
  assert.equal((await request(app).put("/api/admin/pricing/make").set("Authorization", a.auth).send({ amount: 1 })).status, 403);
  assert.equal((await request(app).get("/api/admin/orders").set("Authorization", a.auth)).status, 403);

  assert.equal((await setPrice("make", { amount: -5 })).status, 400);
  assert.equal((await setPrice("make", { amount: 10.5 })).status, 400);
  assert.equal((await setPrice("make", { amount: "lots" })).status, 400);
  assert.equal((await setPrice("teleport", { amount: 100 })).status, 404);

  assert.equal((await setPrice("make", { title: "Make One", amount: 3000, urgentSurcharge: 1000 })).status, 200);
  assert.equal((await setPrice("check", { amount: 500, isActive: false })).status, 200);

  const pub = await request(app).get("/api/pricing");
  assert.equal(pub.status, 200);
  assert.equal(pub.body.testMode, true);
  assert.deepEqual(pub.body.prices.map((p) => p.serviceType), ["make"]); // inactive "check" hidden
  assert.equal(pub.body.prices[0].amount, 3000);
});

test("without a price, a service stays free (exactly as before Module 7)", async () => {
  const a = await createUser();
  const res = await submit(a, {});
  assert.equal(res.status, 201);
  assert.equal(res.body.order, null);
  assert.equal(res.body.request.paymentStatus, "not-required");
  assert.equal(await Order.countDocuments(), 0);
});

test("a paid service creates an order with the SERVER's price (the browser cannot choose it)", async () => {
  const a = await createUser();
  await setPrice("make", { amount: 3000, urgentSurcharge: 1000 });
  const res = await submit(a, { priority: "urgent", amount: 1, price: 1, currency: "USD" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.request.paymentStatus, "unpaid");
  const order = res.body.order;
  assert.equal(order.baseAmount, 3000);
  assert.equal(order.surchargeAmount, 1000);
  assert.equal(order.amount, 4000);
  assert.equal(order.currency, "BDT");
  assert.equal(order.status, "pending");
  assert.equal(order.provider, "sandbox");
  assert.match(order.itemTitle, /My SOP/);
});

// ---------- sandbox checkout ----------
test("sandbox checkout: a failed attempt can be retried, success marks order and request paid", async () => {
  const a = await createUser();
  await setPrice("make", { amount: 3000 });
  const { body } = await submit(a, {});
  const orderId = body.order._id;

  const failed = await pay(a, orderId, "fail");
  assert.equal(failed.status, 402);
  assert.equal(failed.body.order.status, "failed");

  const ok = await pay(a, orderId, "success");
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.order.status, "paid");
  assert.match(ok.body.order.paymentRef, /^SBX-/);
  assert.ok(ok.body.order.paidAt);
  assert.equal(ok.body.order.attempts, 2);

  const req = await DocumentRequest.findById(body.request._id);
  assert.equal(req.paymentStatus, "paid");

  // Paying again is refused: an order can only be paid once.
  assert.equal((await pay(a, orderId, "success")).status, 409);
});

test("checkout accepts only a test outcome, and only for the order's owner", async () => {
  const a = await createUser();
  const b = await createUser();
  await setPrice("make", { amount: 3000 });
  const { body } = await submit(a, {});
  const orderId = body.order._id;

  assert.equal((await request(app).post(`/api/orders/${orderId}/pay`).set("Authorization", a.auth).send({ cardNumber: "4242424242424242" })).status, 400);
  assert.equal((await pay(b, orderId)).status, 404);
  assert.equal((await request(app).get(`/api/orders/${orderId}`).set("Authorization", b.auth)).status, 404);
  assert.equal((await request(app).get("/api/orders").set("Authorization", b.auth)).body.orders.length, 0);
  assert.equal((await request(app).post(`/api/orders/${orderId}/pay`).send({ outcome: "success" })).status, 401);
});

test("outside sandbox mode the fake checkout refuses to work", async () => {
  const a = await createUser();
  await setPrice("make", { amount: 3000 });
  const { body } = await submit(a, {});
  process.env.PAYMENT_PROVIDER = "sslcommerz"; // not implemented yet
  const res = await pay(a, body.order._id);
  assert.equal(res.status, 501);
  assert.equal((await Order.findById(body.order._id)).status, "pending");
});

// ---------- what payment unlocks ----------
test("the finished document is downloadable only after payment (admins can always open it)", async () => {
  const a = await createUser();
  await setPrice("make", { amount: 3000 });
  const { body } = await submit(a, {});
  const requestId = body.request._id;

  // The admin uploads and returns the finished document.
  const upload = await attachPdf(request(app).post("/api/admin/document-requests/upload").set("Authorization", admin.auth), "sop.pdf");
  await request(app).put(`/api/admin/document-requests/${requestId}`).set("Authorization", admin.auth)
    .send({ status: "completed", correctedFile: { fileUrl: upload.body.fileUrl, fileName: "sop.pdf" } }).expect(200);

  const download = (who) => asBuffer(request(app).get(`/api/document-requests/${requestId}/files/corrected`).set("Authorization", who.auth));
  assert.equal((await download(a)).status, 402);
  assert.equal((await download(admin)).status, 200);

  await pay(a, body.order._id).expect(200);
  assert.equal((await download(a)).status, 200);

  // After a refund the document is locked again.
  await request(app).post(`/api/admin/orders/${body.order._id}/refund`).set("Authorization", admin.auth).send({ reason: "Test" }).expect(200);
  assert.equal((await download(a)).status, 402);
});

// ---------- cancelling and refunds ----------
test("cancelling a pending request cancels an unpaid order, and refunds a paid one", async () => {
  const a = await createUser();
  await setPrice("make", { amount: 3000 });

  const unpaid = (await submit(a, { title: "Unpaid one" })).body;
  await request(app).delete(`/api/document-requests/${unpaid.request._id}`).set("Authorization", a.auth).expect(200);
  assert.equal((await Order.findById(unpaid.order._id)).status, "cancelled");

  const paid = (await submit(a, { title: "Paid one" })).body;
  await pay(a, paid.order._id).expect(200);
  const res = await request(app).delete(`/api/document-requests/${paid.request._id}`).set("Authorization", a.auth);
  assert.equal(res.status, 200);
  assert.match(res.body.message, /refunded/);
  const order = await Order.findById(paid.order._id);
  assert.equal(order.status, "refunded");
  assert.equal(order.refundReason, "Request cancelled before review");

  // A cancelled order can no longer be paid.
  assert.equal((await pay(a, unpaid.order._id)).status, 409);
});

test("admins see all orders with revenue, and can refund a paid order only once", async () => {
  const a = await createUser();
  await setPrice("make", { amount: 3000 });
  await setPrice("check", { amount: 500 });
  const one = (await submit(a, { title: "One" })).body;
  await submit(a, { title: "Two" }); // stays pending
  await pay(a, one.order._id).expect(200);

  const list = await request(app).get("/api/admin/orders").set("Authorization", admin.auth);
  assert.equal(list.status, 200);
  assert.equal(list.body.total, 2);
  assert.equal(list.body.counts.paid, 1);
  assert.equal(list.body.counts.pending, 1);
  assert.deepEqual(list.body.revenue, [{ currency: "BDT", amount: 3000 }]);
  assert.equal(list.body.orders[0].user.email, a.user.email);

  const filtered = await request(app).get("/api/admin/orders?status=paid").set("Authorization", admin.auth);
  assert.equal(filtered.body.orders.length, 1);

  const pendingOrder = list.body.orders.find((o) => o.status === "pending");
  assert.equal((await request(app).post(`/api/admin/orders/${pendingOrder._id}/refund`).set("Authorization", admin.auth)).status, 409);

  const refund = await request(app).post(`/api/admin/orders/${one.order._id}/refund`).set("Authorization", admin.auth).send({ reason: "Customer asked" });
  assert.equal(refund.status, 200);
  assert.equal(refund.body.order.status, "refunded");
  assert.equal((await request(app).post(`/api/admin/orders/${one.order._id}/refund`).set("Authorization", admin.auth)).status, 409);

  const after = await request(app).get("/api/admin/orders").set("Authorization", admin.auth);
  assert.deepEqual(after.body.revenue, []); // refunded money is not counted as revenue
  assert.equal((await DocumentRequest.findById(one.request._id)).paymentStatus, "refunded");
});

test("the dashboard counts requests awaiting payment", async () => {
  const a = await createUser();
  await setPrice("make", { amount: 3000 });
  await submit(a, {});
  const { body } = await request(app).get("/api/dashboard").set("Authorization", a.auth);
  assert.equal(body.requests.awaitingPayment, 1);
});
