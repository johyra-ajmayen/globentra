// "Apply and pay" (Pricing page): a customer chooses a fixed-price package, fills in the detailed
// form, uploads documents and pays through SSLCommerz. The team checks the payment, asks for what
// is missing, works on it and delivers the finished files. The gateway is FAKED (no network).
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser, attachPdf } from "./helpers.js";

let app, ServiceInterest, ServicePackage, Order, Notification, Opportunity, gateway;
const real = {};
const ENV = { SSLCOMMERZ_STORE_ID: "teststore", SSLCOMMERZ_STORE_PASSWORD: "test-password", PUBLIC_API_URL: "https://api.globentra.test", SSLCOMMERZ_LIVE: "" };
const saved = {};
let admin, student, pkg;

before(async () => {
  app = await startTestApp();
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ default: ServicePackage } = await import("../src/models/servicePackage.js"));
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ gateway } = await import("../src/utils/sslcommerz.js"));
  Object.assign(real, gateway);
});
after(async () => { Object.assign(gateway, real); await stopTestApp(); });

let sessions;
beforeEach(async () => {
  await clearDatabase();
  for (const [k, v] of Object.entries(ENV)) { saved[k] = process.env[k]; process.env[k] = v; }
  sessions = [];
  gateway.createSession = async (fields) => { sessions.push(fields); return { status: "SUCCESS", GatewayPageURL: "https://sandbox.sslcommerz.com/EasyCheckOut/abc", sessionkey: "S1" }; };
  gateway.validate = async () => ({ status: "INVALID_TRANSACTION" });
  gateway.queryByTranId = async () => ({ APIConnect: "DONE", element: [] });
  admin = await createUser({ role: "admin" });
  student = await createUser();
  pkg = await ServicePackage.create({
    service: "study", title: "Complete university application file", summary: "Your whole application for one programme.",
    parts: [{ name: "SOP", price: 4000 }, { name: "CV", price: 2000 }], price: 5000, duration: "About 10 working days",
    requirements: ["Passport", "Transcripts"],
  });
});
afterEach(() => { for (const k of Object.keys(ENV)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } });

const FORM = {
  phone: "01711-000000", dateOfBirth: "2003-05-14", education: "BSc in Computer Science", institution: "IUBAT",
  result: "CGPA 3.6", englishTest: "IELTS 6.5", target: "MSc Data Science at TU Munich, winter intake", notes: "I need help with the SOP most.",
  acceptTerms: true,
};
const apply = (who = student, body = {}) => request(app).post("/api/services/apply").set("Authorization", who.auth).send({ package: String(pkg._id), ...FORM, ...body });
const mine = (reference, who = student) => request(app).get(`/api/services/enquiries/${reference}`).set("Authorization", who.auth);
const BILLING = { phone: "01711-000000", address: "House 1, Road 2", city: "Dhaka", postcode: "1207", acceptRefundPolicy: true };

test("applying makes a STU request with the package's price accepted and an unpaid order for it", async () => {
  const opp = await Opportunity.create({
    title: "TU Munich MSc Data Science", type: "university", country: "Germany", status: "published",
    description: "A master's programme used by this test.", officialLink: "https://example.com/tum",
  });
  const res = await apply(student, { opportunity: String(opp._id), price: 10 }); // a price from the browser is ignored
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.match(res.body.reference, /^STU-\d+$/);

  const order = await Order.findById(res.body.order);
  assert.equal(order.amount, 5000);
  assert.equal(order.status, "pending");
  assert.equal(String(order.user), String(student.user._id));

  const view = (await mine(res.body.reference)).body.enquiry;
  assert.equal(view.stage, "payment-pending");
  assert.equal(view.quote.status, "accepted");
  assert.equal(view.quote.amount, 5000);
  assert.equal(view.application.target, FORM.target);
  assert.equal(view.application.opportunityTitle, "TU Munich MSc Data Science");
  assert.equal(view.application.education, "BSc in Computer Science");
  assert.ok(await Notification.exists({ user: admin.user._id, title: /applied and is paying/ }), "admins are told");
});

test("the form is checked on the server: terms, a real package, and no team accounts", async () => {
  assert.equal((await apply(student, { acceptTerms: false })).status, 400);
  assert.equal((await apply(student, { target: "" })).status, 400);
  assert.equal((await apply(student, { package: "0123456789abcdef01234567" })).status, 400);
  await ServicePackage.updateOne({ _id: pkg._id }, { status: "draft" });
  assert.equal((await apply()).status, 400, "a hidden package can't be bought");
  await ServicePackage.updateOne({ _id: pkg._id }, { status: "published" });
  assert.equal((await apply(admin)).status, 403);
  assert.equal(await Order.countDocuments(), 0);
});

test("no duplicate requests or payments: a second application for the same service is refused", async () => {
  const first = await apply();
  const again = await apply();
  assert.equal(again.status, 409);
  assert.equal(again.body.reference, first.body.reference);
  assert.equal(await Order.countDocuments(), 1);
  assert.equal(await ServiceInterest.countDocuments(), 1);
});

test("an open free question for the same service is continued, not duplicated", async () => {
  const free = await request(app).post("/api/services/interest").set("Authorization", student.auth).send({
    service: "study", name: "Rafi Ahmed", email: student.user.email, message: "Can you help me apply to Germany?",
  });
  assert.equal(free.status, 201, JSON.stringify(free.body));
  const res = await apply();
  assert.equal(res.status, 201);
  assert.equal(res.body.reference, free.body.reference);
  assert.equal(res.body.isNew, false);
  assert.equal(await ServiceInterest.countDocuments(), 1);
});

test("documents are uploaded one by one; the team is alerted only when it asked for them", async () => {
  const { body } = await apply();
  const upload = (label) => attachPdf(request(app).post(`/api/services/enquiries/${body.reference}/documents`).set("Authorization", student.auth).field("label", label), "transcript.pdf");
  const before = await Notification.countDocuments({ user: admin.user._id });
  const res = await upload("Transcript");
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.enquiry.messages.at(-1).body, "Document: Transcript");
  assert.equal(res.body.enquiry.messages.at(-1).attachment.fileName, "transcript.pdf");
  assert.equal(await Notification.countDocuments({ user: admin.user._id }), before, "no alert for each file");

  const noFile = await request(app).post(`/api/services/enquiries/${body.reference}/documents`).set("Authorization", student.auth).field("label", "x");
  assert.equal(noFile.status, 400);
  const other = await createUser();
  assert.equal((await upload("x").set("Authorization", other.auth)).status, 404);

  // The team asks for a missing document: "Documents required", then the upload answers it.
  await ServiceInterest.updateOne({ reference: body.reference }, { status: "waiting-customer" });
  assert.equal((await mine(body.reference)).body.enquiry.stage, "payment-pending", "still unpaid");
  await upload("Passport");
  assert.equal((await ServiceInterest.findOne({ reference: body.reference })).status, "under-review");
  assert.ok(await Notification.countDocuments({ user: admin.user._id }) > before);
});

test("the payment is confirmed only through SSLCommerz's validation; then the team is told", async () => {
  const { body } = await apply();
  const pay = await request(app).post(`/api/orders/${body.order}/checkout`).set("Authorization", student.auth).send(BILLING);
  assert.equal(pay.status, 200, JSON.stringify(pay.body));
  const tranId = sessions[0].tran_id;
  assert.equal(Number(sessions[0].total_amount), 5000);

  // A forged "success" post without SSLCommerz's confirmation changes nothing.
  await request(app).post("/api/payments/sslcommerz/ipn").type("form").send({ val_id: "FAKE", tran_id: tranId, status: "VALID" });
  assert.equal((await Order.findById(body.order)).status, "pending");

  gateway.validate = async () => ({ status: "VALID", tran_id: tranId, val_id: "VAL1", amount: "5000.00", currency: "BDT", currency_type: "BDT", currency_amount: "5000.00", bank_tran_id: "BANK1", card_type: "BKASH-BKash" });
  await request(app).post("/api/payments/sslcommerz/ipn").type("form").send({ val_id: "VAL1" });
  const order = await Order.findById(body.order);
  assert.equal(order.status, "paid");
  assert.equal(order.gatewayValId, "VAL1");
  assert.equal((await mine(body.reference)).body.enquiry.stage, "paid");
  assert.ok(await Notification.exists({ user: admin.user._id, title: /Payment received for STU-/ }));

  // The admin's case shows how it was verified.
  const entry = await ServiceInterest.findOne({ reference: body.reference });
  const adminView = await request(app).get(`/api/admin/service-waitlist/${entry._id}`).set("Authorization", admin.auth);
  assert.equal(adminView.status, 200);
  assert.equal(adminView.body.payment.status, "paid");
  assert.equal(adminView.body.payment.gatewayValId, "VAL1");
});

test("an admin can ask SSLCommerz again about an unpaid order; customers can't", async () => {
  const { body } = await apply();
  await request(app).post(`/api/orders/${body.order}/checkout`).set("Authorization", student.auth).send(BILLING).expect(200);
  const tranId = sessions[0].tran_id;
  const check = () => request(app).post(`/api/admin/orders/${body.order}/check-payment`);

  assert.equal((await check().set("Authorization", student.auth)).status, 403);
  let res = await check().set("Authorization", admin.auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.result, "not-found");

  gateway.queryByTranId = async () => ({ APIConnect: "DONE", element: [{ status: "VALID", tran_id: tranId, val_id: "VAL2", amount: "5000.00", currency: "BDT", currency_type: "BDT", currency_amount: "5000.00", bank_tran_id: "BANK2" }] });
  res = await check().set("Authorization", admin.auth);
  assert.equal(res.body.result, "paid");
  assert.equal(res.body.order.status, "paid");
  res = await check().set("Authorization", admin.auth);
  assert.equal(res.body.result, "already-paid", "paid once only");
});

test("the team delivers finished files; staff deliveries wait for an admin's check", async () => {
  const { body } = await apply();
  const entry = await ServiceInterest.findOne({ reference: body.reference });
  const send = (who, fields) => {
    let req = request(app).post(`/api/admin/service-waitlist/${entry._id}/messages`).set("Authorization", who.auth);
    for (const [k, v] of Object.entries(fields)) req = req.field(k, v);
    return req;
  };
  assert.equal((await send(admin, { body: "Your SOP is ready.", deliverable: "true" })).status, 400, "a finished document needs its file");

  const res = await attachPdf(send(admin, { body: "Your SOP is ready.", deliverable: "true" }), "final-sop.pdf");
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const view = (await mine(body.reference)).body.enquiry;
  const finished = view.messages.filter((m) => m.deliverable);
  assert.equal(finished.length, 1);
  assert.equal(finished[0].attachment.fileName, "final-sop.pdf");
  const link = await request(app).get(`/api/services/enquiries/${body.reference}/files/${finished[0]._id}/link`).set("Authorization", student.auth);
  assert.equal(link.status, 200);
  assert.ok(await Notification.exists({ user: student.user._id, title: /document is ready/ }), "the customer is told");

  const staff = await createUser({ role: "staff" });
  const { default: User } = await import("../src/models/user.js");
  await User.updateOne({ _id: staff.user._id }, { staffServices: ["study"] });
  const fromStaff = await attachPdf(send(staff, { body: "Your CV is ready.", deliverable: "true" }), "final-cv.pdf");
  assert.equal(fromStaff.status, 201, JSON.stringify(fromStaff.body));
  assert.equal((await mine(body.reference)).body.enquiry.messages.filter((m) => m.deliverable).length, 1, "not shown before the check");
});

test("the customer's stages follow the team's statuses", async () => {
  const { body } = await apply();
  const stage = async () => (await mine(body.reference)).body.enquiry.stage;
  await Order.updateOne({ _id: body.order }, { status: "paid" });
  await ServiceInterest.updateOne({ reference: body.reference }, { "quote.paymentStatus": "paid" });
  assert.equal(await stage(), "paid");
  for (const [status, expected] of [["under-review", "under-review"], ["waiting-customer", "documents-required"], ["in-progress", "processing"], ["completed", "completed"]]) {
    await ServiceInterest.updateOne({ reference: body.reference }, { status });
    assert.equal(await stage(), expected, status);
  }
  await ServiceInterest.updateOne({ reference: body.reference }, { status: "closed", $push: { history: { status: "closed", byName: "Admin", reason: "Not eligible" } } });
  assert.equal(await stage(), "rejected");
  await ServiceInterest.updateOne({ reference: body.reference }, { status: "cancelled", $push: { history: { status: "cancelled", byName: "Customer" } } });
  assert.equal(await stage(), "cancelled");
});
