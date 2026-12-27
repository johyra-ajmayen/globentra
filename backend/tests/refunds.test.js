// Receipts by email, customer refund requests (approve / decline by an admin), and the
// "your document is ready" email when the team sends a file on an enquiry. Uses MOCK email.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf, payOrder } from "./helpers.js";

let app, Order, ServiceInterest, getMockOutbox, clearMockOutbox, admin, amina;
before(async () => {
  app = await startTestApp();
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ getMockOutbox, clearMockOutbox } = await import("../src/utils/email.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  clearMockOutbox();
  admin = await createUser({ role: "admin" });
  amina = await createUser();
});

const emailsTo = (who) => getMockOutbox().filter((m) => m.to === who.user.email);

async function newOrder() {
  await request(app).put("/api/admin/pricing/make").set("Authorization", admin.auth).send({ amount: 3000, urgentSurcharge: 1000 }).expect(200);
  const { body } = await request(app).post("/api/document-requests").set("Authorization", amina.auth)
    .send({ serviceType: "make", title: "My SOP", userNotes: "Please draft it", priority: "urgent" }).expect(201);
  return body.order;
}

// Paid through SSLCommerz (faked). cardType = how SSLCommerz names the way the customer paid.
async function paidOrder(cardType = "BKASH-BKash") {
  const order = await newOrder();
  const paid = await payOrder(app, amina, order._id, { cardType });
  assert.equal(paid.status, "paid");
  return { ...paid, _id: String(paid._id) };
}

test("paying sends an itemised receipt by email, naming how the customer paid", async () => {
  const order = await paidOrder("BKASH-BKash");
  assert.equal(order.paymentMethod, "BKASH-BKash");
  const receipt = emailsTo(amina).find((m) => /Payment received/.test(m.subject));
  assert.ok(receipt, "a receipt email was sent");
  assert.match(receipt.text, new RegExp(`GLB-${order._id.slice(-8).toUpperCase()}`));
  assert.match(receipt.text, /Price: BDT 3,000/);
  assert.match(receipt.text, /Urgent handling: BDT 1,000/);
  assert.match(receipt.text, /Total paid: BDT 4,000/);
  assert.match(receipt.text, /Paid with: bKash/);
  assert.match(receipt.text, new RegExp(`Payment reference: ${order.paymentRef}`));
  assert.match(receipt.text, /\/orders\/[a-f0-9]+\/receipt/);
  assert.doesNotMatch(receipt.text.split("\n").slice(1).join("\n"), /test|sandbox|simulat|demo/i); // (line 1 greets "Test applicant")
});

test("a card payment shows the card and bank on the receipt, never card data", async () => {
  const order = await paidOrder("VISA-Dutch Bangla");
  const receipt = emailsTo(amina).find((m) => /Payment received/.test(m.subject));
  assert.match(receipt.text, /Paid with: VISA \(Dutch Bangla\)/);
  const saved = JSON.stringify(await Order.findById(order._id).lean());
  assert.doesNotMatch(saved, /4111|cardNumber|cvv|pin/i);
});

test("a customer can ask for a refund; the admin approves it and the customer gets a refund email", async () => {
  const order = await paidOrder();
  const url = `/api/orders/${order._id}/refund-request`;

  // Only the owner, with a reason.
  const other = await createUser();
  assert.equal((await request(app).post(url).set("Authorization", other.auth).send({ reason: "Changed my mind" })).status, 404);
  assert.equal((await request(app).post(url).set("Authorization", amina.auth).send({ reason: "no" })).status, 400);

  clearMockOutbox();
  const asked = await request(app).post(url).set("Authorization", amina.auth).send({ reason: "I found the help elsewhere" });
  assert.equal(asked.status, 200, JSON.stringify(asked.body));
  assert.equal(asked.body.order.refundRequest.status, "requested");
  assert.equal((await request(app).post(url).set("Authorization", amina.auth).send({ reason: "Again please" })).status, 409);
  assert.ok(emailsTo(amina).some((m) => /Refund requested/.test(m.subject)), "the customer is told it was received");
  assert.ok(emailsTo(admin).some((m) => /Refund requested/.test(m.subject) && /I found the help elsewhere/.test(m.text)), "admins are alerted");

  // Admin list: filter by open refund requests.
  const list = await request(app).get("/api/admin/orders?status=refund-requested").set("Authorization", admin.auth);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.counts["refund-requested"], 1);

  clearMockOutbox();
  await request(app).post(`/api/admin/orders/${order._id}/refund`).set("Authorization", admin.auth).send({ reason: "Requested by the customer" }).expect(200);
  const saved = await Order.findById(order._id).lean();
  assert.equal(saved.status, "refunded");
  assert.equal(saved.refundRequest.status, "approved");
  assert.ok(saved.refundRequest.decidedAt);
  const mail = emailsTo(amina).find((m) => /Refund/.test(m.subject));
  assert.match(mail.text, /Amount refunded: BDT 4,000/);
  assert.match(mail.text, /Returned to: bKash/);
  assert.match(mail.text, /Reason: Requested by the customer/);

  // A refunded order cannot be asked again.
  assert.equal((await request(app).post(url).set("Authorization", amina.auth).send({ reason: "One more time" })).status, 409);
});

test("an admin can decline a refund request with a reason; the customer may ask again", async () => {
  const order = await paidOrder();
  const decline = (body, who = admin) => request(app).post(`/api/admin/orders/${order._id}/refund-decline`).set("Authorization", who.auth).send(body);

  assert.equal((await decline({ reason: "Work already delivered" })).status, 409, "nothing to decline yet");
  await request(app).post(`/api/orders/${order._id}/refund-request`).set("Authorization", amina.auth).send({ reason: "Too slow for me" }).expect(200);
  assert.equal((await decline({ reason: "Work already delivered" }, amina)).status, 403);
  assert.equal((await decline({ reason: "no" })).status, 400);

  clearMockOutbox();
  const res = await decline({ reason: "Your document was already delivered" });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.order.status, "paid");
  assert.equal(res.body.order.refundRequest.status, "declined");
  const mail = emailsTo(amina).find((m) => /declined/.test(m.subject));
  assert.match(mail.text, /Your document was already delivered/);

  // Declined: the customer can explain again.
  assert.equal((await request(app).post(`/api/orders/${order._id}/refund-request`).set("Authorization", amina.auth).send({ reason: "But it had mistakes" })).status, 200);
});

test("refunds in two steps: the admin approves, sends the money in SSLCommerz, then records it with its reference", async () => {
  const order = await paidOrder();
  const approve = (body = {}, who = admin) => request(app).post(`/api/admin/orders/${order._id}/refund-approve`).set("Authorization", who.auth).send(body);
  const ask = (reason) => request(app).post(`/api/orders/${order._id}/refund-request`).set("Authorization", amina.auth).send({ reason });

  assert.equal((await approve()).status, 409, "nothing to approve before the customer asks");
  await ask("I no longer need it").expect(200);
  assert.equal((await approve({}, amina)).status, 403, "customers cannot approve");
  assert.equal((await approve({ note: "x".repeat(301) })).status, 400);

  // Step 1: approve. The order stays paid; the customer is told the money is on its way.
  clearMockOutbox();
  const ok = await approve({ note: "Sorry we could not help this time" });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal(ok.body.order.status, "paid");
  assert.equal(ok.body.order.refundRequest.status, "approved");
  assert.equal(ok.body.order.refundRequest.approvalNote, "Sorry we could not help this time");
  const approvedMail = emailsTo(amina).find((m) => /Refund approved/.test(m.subject));
  assert.ok(approvedMail, "the customer is told it was approved");
  assert.match(approvedMail.text, /7–10 working days/);
  assert.match(approvedMail.text, /Sorry we could not help this time/);
  assert.equal((await approve()).status, 409, "only once");
  assert.equal((await ask("Asking again")).status, 409, "no new request while one is approved");
  assert.equal((await request(app).post(`/api/admin/orders/${order._id}/refund-decline`).set("Authorization", admin.auth).send({ reason: "Changed our mind" })).status, 409);

  // The admin's list of refunds still to send.
  const list = await request(app).get("/api/admin/orders?status=refund-approved").set("Authorization", admin.auth);
  assert.equal(list.body.total, 1);
  assert.equal(list.body.counts["refund-approved"], 1);
  assert.equal(list.body.orders[0].refundCheck, "full", "the team had not started, so the policy gives a full refund");

  // Step 2: record the refund with the SSLCommerz reference.
  assert.equal((await request(app).post(`/api/admin/orders/${order._id}/refund`).set("Authorization", admin.auth).send({ refundRef: "bad ref!" })).status, 400);
  clearMockOutbox();
  const done = await request(app).post(`/api/admin/orders/${order._id}/refund`).set("Authorization", admin.auth)
    .send({ reason: "Refund request approved", refundRef: "RFD-5F3A91C2" });
  assert.equal(done.status, 200, JSON.stringify(done.body));
  const saved = await Order.findById(order._id).lean();
  assert.equal(saved.status, "refunded");
  assert.equal(saved.refundRef, "RFD-5F3A91C2");
  assert.equal(saved.refundRequest.status, "approved");
  const mail = emailsTo(amina).find((m) => /^Refund: /.test(m.subject) || /Refund: BDT/.test(m.subject));
  assert.ok(mail, "the refund email was sent");
  assert.match(mail.text, /Refund reference: RFD-5F3A91C2/);
});

test("the customer sees whether the Refund Policy gives a full refund: yes before the team starts, no after", async () => {
  const order = await paidOrder();
  const mine = () => request(app).get(`/api/orders/${order._id}`).set("Authorization", amina.auth);
  assert.equal((await mine()).body.order.refundCheck, "full");

  const { default: DocumentRequest } = await import("../src/models/documentRequest.js");
  await DocumentRequest.updateOne({ _id: order.documentRequest }, { $set: { status: "in-review" } });
  assert.equal((await mine()).body.order.refundCheck, "review");
});

test("a file from the team on an enquiry emails the customer that their document is ready", async () => {
  const res = await request(app).post("/api/services/interest").set("Authorization", amina.auth).send({
    language: "en", service: "relocation", name: "Amina Rahman", email: amina.user.email, message: "Moving to Canada with my family, please help.",
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const entry = await ServiceInterest.findOne({ reference: res.body.reference });

  clearMockOutbox();
  const sent = await attachPdf(
    request(app).post(`/api/admin/service-waitlist/${entry._id}/messages`).set("Authorization", admin.auth).field("body", "Here is your document checklist."),
    "canada-checklist.pdf"
  );
  assert.equal(sent.status, 201, JSON.stringify(sent.body));
  const mail = emailsTo(amina).find((m) => /Your document is ready/.test(m.subject));
  assert.ok(mail, "a 'document is ready' email was sent");
  assert.match(mail.subject, new RegExp(res.body.reference));
  assert.match(mail.text, /canada-checklist\.pdf/);
  assert.match(mail.text, /Here is your document checklist\./);
});
