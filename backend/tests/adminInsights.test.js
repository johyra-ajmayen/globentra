// Admin dashboard insights: business, review workload, verification and applications.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, User, Order, DocumentRequest, Application;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
  ({ default: Application } = await import("../src/models/application.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const DAY = 24 * 60 * 60 * 1000;
const ago = (days) => new Date(Date.now() - days * DAY);
const stats = async (admin) => (await request(app).get("/api/admin/stats").set("Authorization", admin.auth)).body.stats;
const order = (user, status, amount, currency = "BDT", paidAt = null) =>
  Order.create({ user: user.user._id, itemTitle: "Service", serviceType: "make", baseAmount: amount, amount, currency, status, paidAt });

test("insights are admin-only", async () => {
  const a = await createUser();
  assert.equal((await request(app).get("/api/admin/stats").set("Authorization", a.auth)).status, 403);
});

test("an empty platform gives zeros, not errors", async () => {
  const admin = await createUser({ role: "admin" });
  const s = await stats(admin);
  assert.deepEqual(s.business.revenue, []);
  assert.equal(s.business.orders.paid, 0);
  assert.equal(s.reviews.avgDaysToComplete, null);
  assert.equal(s.applications.total, 0);
  assert.equal(s.verifiedApplicants, 0);
  assert.equal(s.business.testMode, true);
});

test("revenue counts only paid orders (not refunded or pending), per currency and for the last 30 days", async () => {
  const admin = await createUser({ role: "admin" });
  const a = await createUser();
  await order(a, "paid", 1500, "BDT", ago(2));
  await order(a, "paid", 3000, "BDT", ago(45));   // paid, but outside the last 30 days
  await order(a, "paid", 20, "USD", ago(1));
  await order(a, "refunded", 9999, "BDT", ago(3)); // money returned: not revenue
  await order(a, "pending", 500);
  await order(a, "failed", 500);

  const s = await stats(admin);
  assert.deepEqual(s.business.revenue, [{ currency: "BDT", amount: 4500 }, { currency: "USD", amount: 20 }]);
  assert.deepEqual(s.business.revenueLast30Days, [{ currency: "BDT", amount: 1500 }, { currency: "USD", amount: 20 }]);
  assert.deepEqual(s.business.orders, { pending: 1, paid: 3, failed: 1, cancelled: 0, refunded: 1 });
});

test("review workload and average time to complete (last 90 days only)", async () => {
  const admin = await createUser({ role: "admin" });
  const a = await createUser();
  const make = (status, createdDaysAgo, reviewedDaysAgo = null) =>
    DocumentRequest.create({
      user: a.user._id, serviceType: "check", title: `${status}`, status,
      createdAt: ago(createdDaysAgo), reviewedAt: reviewedDaysAgo === null ? null : ago(reviewedDaysAgo),
    });
  await make("pending", 1);
  await make("in-review", 2, 1);
  await make("needs-info", 3, 2);
  await make("completed", 10, 8);    // took 2 days
  await make("completed", 20, 16);   // took 4 days
  await make("completed", 200, 199); // completed long ago: not in the 90-day average

  const s = await stats(admin);
  assert.equal(s.reviews.pending, 1);
  assert.equal(s.reviews["in-review"], 1);
  assert.equal(s.reviews["needs-info"], 1);
  assert.equal(s.reviews.completed, 3);
  assert.equal(s.reviews.completedLast90Days, 2);
  assert.equal(s.reviews.avgDaysToComplete, 3);
});

test("verified applicants and application totals (admins are not counted as applicants)", async () => {
  const admin = await createUser({ role: "admin" });
  await User.updateOne({ _id: admin.user._id }, { emailVerified: true });
  const a = await createUser();
  const b = await createUser();
  await createUser();
  await User.updateMany({ _id: { $in: [a.user._id, b.user._id] } }, { emailVerified: true });
  for (const [who, status] of [[a, "planning"], [a, "preparing"], [b, "submitted"], [b, "interview"], [b, "offer"], [a, "rejected"]]) {
    await Application.create({ user: who.user._id, title: status, status });
  }

  const s = await stats(admin);
  assert.equal(s.applicants, 3);
  assert.equal(s.verifiedApplicants, 2);
  assert.equal(s.applications.total, 6);
  assert.equal(s.applications.inProgress, 2);
  assert.equal(s.applications.awaitingDecision, 2);
  assert.equal(s.applications.offers, 1);
  assert.equal(s.applications.byStatus.rejected, 1);
});

test("the admin user list shows whether each email is verified (and never secrets)", async () => {
  const admin = await createUser({ role: "admin" });
  const a = await createUser();
  await User.updateOne({ _id: a.user._id }, { emailVerified: true });
  const res = await request(app).get("/api/admin/users").set("Authorization", admin.auth);
  const row = res.body.users.find((u) => u.email === a.user.email);
  assert.equal(row.emailVerified, true);
  assert.equal(row.password, undefined);
});

test("enquiry numbers: open, new, past the reply target, waiting for the customer, and open per service", async () => {
  const admin = await createUser({ role: "admin" });
  const { default: ServiceInterest } = await import("../src/models/serviceInterest.js");
  const base = { name: "Customer", email: "c@example.com", message: "Please help me with this request." };
  let n = 1001;
  const add = (fields) => ServiceInterest.create({ ...base, number: n, reference: `X-${n++}`, ...fields });
  await add({ service: "medical", status: "new", createdAt: ago(8) });                    // new and overdue
  await add({ service: "medical", status: "new" });                                       // new, still in time
  await add({ service: "travel", status: "awaiting-decision", firstReplyAt: ago(1), quote: { title: "Plan", amount: 6000, status: "proposed" } });
  await add({ service: "jobs", status: "waiting-customer", firstReplyAt: ago(1), createdAt: ago(5) });
  await add({ service: "relocation", status: "completed", createdAt: ago(9) });           // closed: not counted
  const s = await stats(admin);
  assert.deepEqual(s.enquiries, {
    open: 4, new: 2, overdue: 1, waiting: 2,
    byService: { medical: 2, travel: 1, jobs: 1, academic: 0, relocation: 0, study: 0 },
  });
});
