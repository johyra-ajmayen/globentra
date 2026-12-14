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
