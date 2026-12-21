// The presentation demo for the five non-study services: fictional customers (example.com), one
// enquiry each at a different stage, the same record for the customer and the admin, and removed
// without touching real enquiries.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { DEMO_CUSTOMERS, addDemoEnquiries, demoEnquiryStatus, removeDemoEnquiries } from "../src/utils/demoSeed.js";

let app, ServiceInterest;
const PASSWORD = "demo-password-123";
before(async () => {
  app = await startTestApp();
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const signIn = async (email) => {
  const res = await request(app).post("/api/auth/login").send({ email, password: PASSWORD });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return `Bearer ${res.body.token}`;
};

test("one enquiry per service, each at a different stage, reading like real ones (only a hidden flag marks them)", async () => {
  const result = await addDemoEnquiries({ password: PASSWORD });
  assert.equal(result.enquiries.length, 5);
  for (const email of result.customers) assert.match(email, /@example\.com$/);
  const entries = await ServiceInterest.find().sort({ number: 1 }).lean();
  assert.deepEqual(entries.map((e) => e.service).sort(), ["academic", "jobs", "medical", "relocation", "travel"]);
  assert.deepEqual(entries.map((e) => e.status).sort(), ["awaiting-decision", "completed", "in-progress", "new", "waiting-customer"]);
  for (const e of entries) {
    assert.equal(e.demo, true); // hidden: used only by --remove
    assert.match(e.reference, /^(MED|TRV|JOB|ACA|REL)-\d{4}$/);
    const visible = JSON.stringify({ message: e.message, messages: e.messages, quote: e.quote, history: e.history });
    assert.doesNotMatch(visible, /demo|fictional|sample/i);
  }
  // Running it again adds nothing.
  assert.deepEqual((await addDemoEnquiries({ password: PASSWORD })).enquiries, []);
  assert.deepEqual(await demoEnquiryStatus(), { customers: 5, enquiries: 5 });
});

test("the customer and the admin see the same case; the customer can accept the demo estimate", async () => {
  await addDemoEnquiries({ password: PASSWORD });
  const travel = await ServiceInterest.findOne({ service: "travel" }).lean();
  const auth = await signIn(DEMO_CUSTOMERS.mahmud.email);
  const mine = (await request(app).get("/api/services/enquiries").set("Authorization", auth)).body.enquiries;
  assert.deepEqual(mine.map((e) => e.reference), [travel.reference]);
  assert.equal(mine[0].needsAction, true);
  const notes = (await request(app).get("/api/notifications").set("Authorization", auth)).body;
  assert.match(JSON.stringify(notes), new RegExp(`An estimate for your enquiry ${travel.reference}`));

  const admin = await createUser({ role: "admin" });
  const adminView = (await request(app).get(`/api/admin/service-waitlist/${travel._id}`).set("Authorization", admin.auth)).body.enquiry;
  assert.equal(adminView.reference, travel.reference);
  assert.equal(adminView.messages.length, 3);
  assert.equal(adminView.demo, true);

  const res = await request(app).post(`/api/services/enquiries/${travel.reference}/quote`).set("Authorization", auth).send({ decision: "accept" });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.enquiry.status, "in-progress");
  // The medical case waits for the customer; the jobs case is new and waits for a first reply.
  const shirin = await signIn(DEMO_CUSTOMERS.shirin.email);
  const medical = (await request(app).get("/api/services/enquiries").set("Authorization", shirin)).body.enquiries[0];
  assert.equal(medical.status, "waiting-customer");
  const jobs = await ServiceInterest.findOne({ service: "jobs" }).lean();
  assert.equal(jobs.firstReplyAt ?? null, null);
  assert.equal(jobs.language, "bn");
});

test("removing the demo leaves real enquiries alone", async () => {
  await addDemoEnquiries({ password: PASSWORD });
  await ServiceInterest.create({ reference: "MED-5000", number: 5000, service: "medical", name: "Real Person", email: "real@test.local" });
  const removed = await removeDemoEnquiries();
  assert.deepEqual(removed, { customers: 5, enquiries: 0 }); // their enquiries went with the accounts
  assert.deepEqual((await ServiceInterest.find().lean()).map((e) => e.reference), ["MED-5000"]);
  assert.deepEqual(await demoEnquiryStatus(), { customers: 0, enquiries: 0 });
});

test("--add-orders: unpaid orders only for accepted prices, payable by their customer, added once, removed with the demo", async () => {
  const { addUnpaidOrders, removeUnpaidDemoOrders, addLiveDemo, removeLiveDemo, DEMO_PEOPLE } = await import("../src/utils/demoSeed.js");
  const { addStarterPackages } = await import("../src/utils/servicePackagesSeed.js");
  const { default: Order } = await import("../src/models/order.js");
  await createUser({ role: "admin" });
  await addStarterPackages();
  await addLiveDemo({ password: PASSWORD }); // the students (Farhana)
  await addDemoEnquiries({ password: PASSWORD });
  const realOrder = await Order.create({ itemTitle: "A real order", serviceType: "enquiry", baseAmount: 900, amount: 900 });

  const added = await addUnpaidOrders({ provider: "sslcommerz" });
  assert.deepEqual(added.map((o) => [o.reference.slice(0, 3), o.amount]), [["ACA", 4500], ["REL", 5000], ["ACA", 4000]]);
  assert.deepEqual(await addUnpaidOrders(), [], "running it again adds nothing");

  const orders = await Order.find({ _id: { $ne: realOrder._id } }).lean();
  assert.equal(orders.length, 3);
  for (const order of orders) {
    assert.equal(order.status, "pending"); // nothing is ever marked paid by the seed
    assert.equal(order.provider, "sslcommerz");
    assert.equal(order.currency, "BDT");
    const entry = await ServiceInterest.findById(order.enquiry).lean();
    assert.equal(entry.quote.status, "accepted"); // only an accepted price has an order, as on the site
    assert.equal(String(entry.quote.order), String(order._id));
    assert.equal(entry.quote.paymentStatus, "unpaid");
    assert.equal(String(entry.user), String(order.user));
    assert.doesNotMatch(`${entry.message} ${order.itemTitle}`, /demo|sample|example|fictional/i);
  }
  // The package requests got the site's automatic first message, like any new request.
  const farhanaEntry = await ServiceInterest.findOne({ email: DEMO_PEOPLE.farhana.email }).lean();
  assert.ok(farhanaEntry.messages.some((m) => m.auto));

  // The customer sees the order as payable on "My orders".
  const auth = await signIn(DEMO_CUSTOMERS.kamrul.email);
  const mine = await request(app).get("/api/orders").set("Authorization", auth);
  assert.equal(mine.status, 200, JSON.stringify(mine.body));
  assert.deepEqual(mine.body.orders.map((o) => [o.status, o.amount]), [["pending", 5000]]);

  // Removing the demo removes the unpaid orders (not "cancelled" leftovers), and keeps the real one.
  await removeLiveDemo();
  await removeDemoEnquiries();
  assert.deepEqual((await Order.find().lean()).map((o) => o.itemTitle), ["A real order"]);
  assert.equal(await removeUnpaidDemoOrders(), 0);
});
