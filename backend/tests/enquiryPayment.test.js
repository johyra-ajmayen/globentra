// Paying an accepted enquiry estimate: accepting creates an order with the estimate's amount,
// the customer pays it on the (sandbox) checkout, the enquiry shows "paid", a refund shows
// "refunded", and cancelling the enquiry cancels an unpaid order. Nobody pays someone else's.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Order, ServiceInterest;
let admin, amina;

before(async () => {
  app = await startTestApp();
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
  amina = await createUser();
});

const asAdmin = (req) => req.set("Authorization", admin.auth);
const asAmina = (req) => req.set("Authorization", amina.auth);

async function enquiryWithEstimate(amount = 6000) {
  const res = await asAmina(request(app).post("/api/services/interest")).send({
    language: "en", service: "travel", name: "Amina Rahman", email: amina.user.email, message: "A family trip plan for December, please.",
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const entry = await ServiceInterest.findOne({ reference: res.body.reference });
  const quote = await asAdmin(request(app).put(`/api/admin/service-waitlist/${entry._id}/quote`)).send({ title: "Itinerary and booking help", amount });
  assert.equal(quote.status, 200, JSON.stringify(quote.body));
  return { reference: res.body.reference, id: entry._id };
}

const accept = (reference) => asAmina(request(app).post(`/api/services/enquiries/${reference}/quote`)).send({ decision: "accept" });

test("accepting an estimate creates an order for exactly that amount, which the customer pays", async () => {
  const { reference } = await enquiryWithEstimate(6000);
  assert.equal(await Order.countDocuments(), 0, "no order before the customer accepts");

  const res = await accept(reference);
  assert.equal(res.status, 200);
  const q = res.body.enquiry.quote;
  assert.equal(q.paymentStatus, "unpaid");
  assert.ok(q.order);

  const order = await Order.findById(q.order);
  assert.equal(order.amount, 6000);
  assert.equal(order.currency, "BDT");
  assert.equal(order.serviceType, "enquiry");
  assert.equal(String(order.user), String(amina.user._id));
  assert.match(order.itemTitle, new RegExp(`^${reference}: Itinerary`));

  // It is listed with the customer's orders, linked to the enquiry.
  const mine = await asAmina(request(app).get("/api/orders"));
  assert.equal(mine.body.orders[0].enquiry.reference, reference);

  // Nobody else can pay it.
  const other = await createUser();
  assert.equal((await request(app).post(`/api/orders/${order._id}/pay`).set("Authorization", other.auth).send({ outcome: "success" })).status, 404);

  const paid = await asAmina(request(app).post(`/api/orders/${order._id}/pay`)).send({ outcome: "success" });
  assert.equal(paid.status, 200, JSON.stringify(paid.body));
  assert.equal(paid.body.order.status, "paid");
  const after = await asAmina(request(app).get(`/api/services/enquiries/${reference}`));
  assert.equal(after.body.enquiry.quote.paymentStatus, "paid");

  // A refund by the admin shows on the enquiry too.
  const refund = await asAdmin(request(app).post(`/api/admin/orders/${order._id}/refund`)).send({ reason: "Trip cancelled" });
  assert.equal(refund.status, 200, JSON.stringify(refund.body));
  assert.equal((await ServiceInterest.findOne({ reference })).quote.paymentStatus, "refunded");
});

test("declining creates no order, and a 0-taka estimate needs no payment", async () => {
  const first = await enquiryWithEstimate(6000);
  await asAmina(request(app).post(`/api/services/enquiries/${first.reference}/quote`)).send({ decision: "decline", reason: "Not now" });
  assert.equal(await Order.countDocuments(), 0);

  const free = await enquiryWithEstimate(0);
  const res = await accept(free.reference);
  assert.equal(res.status, 200);
  assert.equal(res.body.enquiry.quote.paymentStatus, "not-required");
  assert.equal(await Order.countDocuments(), 0);
});

test("cancelling the enquiry cancels its unpaid order, which can then not be paid", async () => {
  const { reference } = await enquiryWithEstimate(4500);
  const orderId = (await accept(reference)).body.enquiry.quote.order;
  const cancel = await asAmina(request(app).post(`/api/services/enquiries/${reference}/cancel`));
  assert.equal(cancel.status, 200);
  assert.equal((await Order.findById(orderId)).status, "cancelled");
  assert.equal((await asAmina(request(app).post(`/api/orders/${orderId}/pay`)).send({ outcome: "success" })).status, 409);
});

test("an admin deleting the enquiry cancels its unpaid order but keeps a paid one", async () => {
  const one = await enquiryWithEstimate(3000);
  const unpaid = (await accept(one.reference)).body.enquiry.quote.order;
  await asAdmin(request(app).delete(`/api/admin/service-waitlist/${one.id}`));
  assert.equal((await Order.findById(unpaid)).status, "cancelled");

  const two = await enquiryWithEstimate(3000);
  const paid = (await accept(two.reference)).body.enquiry.quote.order;
  await asAmina(request(app).post(`/api/orders/${paid}/pay`)).send({ outcome: "success" });
  await asAdmin(request(app).delete(`/api/admin/service-waitlist/${two.id}`));
  assert.equal((await Order.findById(paid)).status, "paid");
});
