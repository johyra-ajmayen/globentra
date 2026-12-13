// Admin-managed offers: % off chosen services between two dates, applied by the SERVER on new orders.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Order, AuditLog, admin;
before(async () => {
  app = await startTestApp();
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
});

const DAY = 24 * 60 * 60 * 1000;
const inDays = (n) => new Date(Date.now() + n * DAY).toISOString();
const offerBody = (extra = {}) => ({
  title: "Winter intake offer", description: "For the January intake", percentOff: 20,
  services: ["make"], startsAt: inDays(-1), endsAt: inDays(10), ...extra,
});
const createOffer = (body) => request(app).post("/api/admin/offers").set("Authorization", admin.auth).send(body);
const setPrice = (serviceType, body) =>
  request(app).put(`/api/admin/pricing/${serviceType}`).set("Authorization", admin.auth).send(body);
const submit = (who, body) =>
  request(app).post("/api/document-requests").set("Authorization", who.auth)
    .send({ serviceType: "make", title: "My SOP", userNotes: "Please draft it", ...body });

test("offers are admin-only and validated", async () => {
  const student = await createUser();
  assert.equal((await request(app).post("/api/admin/offers").set("Authorization", student.auth).send(offerBody())).status, 403);
  assert.equal((await request(app).get("/api/admin/offers").set("Authorization", student.auth)).status, 403);

  assert.equal((await createOffer(offerBody({ percentOff: 2 }))).status, 400);
  assert.equal((await createOffer(offerBody({ percentOff: 95 }))).status, 400);
  assert.equal((await createOffer(offerBody({ percentOff: 12.5 }))).status, 400);
  assert.equal((await createOffer(offerBody({ services: [] }))).status, 400);
  assert.equal((await createOffer(offerBody({ services: ["teleport"] }))).status, 400);
  assert.equal((await createOffer(offerBody({ title: "" }))).status, 400);
  const backwards = await createOffer(offerBody({ startsAt: inDays(5), endsAt: inDays(1) }));
  assert.equal(backwards.status, 400);
  assert.match(backwards.body.message, /end date/i);

  const ok = await createOffer(offerBody({ services: ["make", "make", "check"] }));
  assert.equal(ok.status, 201);
  assert.deepEqual(ok.body.offer.services, ["make", "check"]);
  assert.equal(ok.body.offer.createdBy, undefined);
  assert.equal(await AuditLog.countDocuments({ action: "offer.create", targetType: "offer" }), 1);
});

test("the public pricing lists only offers that are running now", async () => {
  await createOffer(offerBody({ title: "Running now" }));
  await createOffer(offerBody({ title: "Not started", startsAt: inDays(3), endsAt: inDays(9) }));
  await createOffer(offerBody({ title: "Already ended", startsAt: inDays(-9), endsAt: inDays(-2) }));
  await createOffer(offerBody({ title: "Paused", isActive: false }));

  const pub = await request(app).get("/api/pricing");
  assert.equal(pub.status, 200);
  assert.deepEqual(pub.body.offers.map((o) => o.title), ["Running now"]);
  assert.equal(pub.body.offers[0].percentOff, 20);
  assert.ok(pub.body.offers[0].endsAt);
  assert.equal(pub.body.offers[0].createdBy, undefined);

  const all = await request(app).get("/api/admin/offers").set("Authorization", admin.auth);
  assert.equal(all.body.offers.length, 4);
});

test("a new order gets the best running offer, calculated on the server", async () => {
  await setPrice("make", { amount: 3000, urgentSurcharge: 1000 });
  await createOffer(offerBody({ title: "Small", percentOff: 10 }));
  await createOffer(offerBody({ title: "Big", percentOff: 25 }));
  await createOffer(offerBody({ title: "Other service", percentOff: 50, services: ["check"] }));

  const a = await createUser();
  const res = await submit(a, { priority: "urgent", amount: 1, discountAmount: 3999 });
  assert.equal(res.status, 201);
  const order = await Order.findById(res.body.order._id).lean();
  assert.equal(order.baseAmount, 3000);
  assert.equal(order.surchargeAmount, 1000);
  assert.equal(order.discountAmount, 1000); // 25% of 4000
  assert.equal(order.amount, 3000);
  assert.equal(order.offerTitle, "Big");
  assert.equal(order.offerPercent, 25);
});

test("without a running offer the full price is charged; editing or deleting an offer leaves existing orders alone", async () => {
  await setPrice("make", { amount: 1999 });
  const offer = (await createOffer(offerBody({ percentOff: 15 }))).body.offer;

  const a = await createUser();
  const first = await Order.findById((await submit(a, { title: "First" })).body.order._id).lean();
  assert.equal(first.discountAmount, 300); // 15% of 1999 = 299.85, rounded up for the customer
  assert.equal(first.amount, 1699);

  const paused = await request(app).put(`/api/admin/offers/${offer._id}`).set("Authorization", admin.auth)
    .send(offerBody({ percentOff: 15, isActive: false }));
  assert.equal(paused.status, 200);
  const second = await Order.findById((await submit(a, { title: "Second" })).body.order._id).lean();
  assert.equal(second.discountAmount, 0);
  assert.equal(second.amount, 1999);
  assert.equal(second.offerTitle, "");

  assert.equal((await request(app).delete(`/api/admin/offers/${offer._id}`).set("Authorization", admin.auth)).status, 200);
  assert.equal((await request(app).delete(`/api/admin/offers/${offer._id}`).set("Authorization", admin.auth)).status, 404);
  assert.equal((await request(app).put("/api/admin/offers/nope").set("Authorization", admin.auth).send(offerBody())).status, 400);
  const kept = await Order.findById(first._id).lean();
  assert.equal(kept.amount, 1699);
  assert.equal(kept.offerTitle, "Winter intake offer");
});

test("the customer sees the discount on their order", async () => {
  await setPrice("make", { amount: 2000 });
  await createOffer(offerBody({ percentOff: 30 }));
  const a = await createUser();
  const orderId = (await submit(a, {})).body.order._id;
  const mine = await request(app).get(`/api/orders/${orderId}`).set("Authorization", a.auth);
  assert.equal(mine.status, 200);
  assert.equal(mine.body.order.discountAmount, 600);
  assert.equal(mine.body.order.amount, 1400);
  assert.equal(mine.body.order.offerPercent, 30);
});
