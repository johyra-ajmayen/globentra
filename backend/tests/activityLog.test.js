// Admin activity log: every admin action is recorded, read-only, and safe.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, AuditLog, Order, User;
before(async () => {
  app = await startTestApp();
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: User } = await import("../src/models/user.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const activity = (who, query = "") => request(app).get(`/api/admin/activity${query}`).set("Authorization", who.auth);
const asAdmin = (admin) => ({
  post: (url, body) => request(app).post(url).set("Authorization", admin.auth).send(body),
  put: (url, body) => request(app).put(url).set("Authorization", admin.auth).send(body),
  patch: (url, body) => request(app).patch(url).set("Authorization", admin.auth).send(body),
  del: (url) => request(app).delete(url).set("Authorization", admin.auth),
});

test("only admins can read the log", async () => {
  const a = await createUser();
  assert.equal((await request(app).get("/api/admin/activity")).status, 401);
  assert.equal((await activity(a)).status, 403);
});

test("opportunity create / edit (with status change) / delete are recorded with who did it", async () => {
  const admin = await createUser({ role: "admin" });
  const api = asAdmin(admin);
  const created = await api.post("/api/admin/opportunities", {
    title: "DAAD Scholarship", type: "scholarship", country: "Germany",
    description: "A long enough description for testing.", officialLink: "https://example.com", status: "draft",
  });
  const id = created.body.opportunity._id;
  await api.put(`/api/admin/opportunities/${id}`, { status: "published", deadline: "2027-03-31" }).expect(200);
  await api.del(`/api/admin/opportunities/${id}`).expect(200);

  const { entries } = (await activity(admin)).body;
  assert.deepEqual(entries.map((e) => e.action), ["opportunity.delete", "opportunity.update", "opportunity.create"]);
  assert.equal(entries[1].summary, 'Edited opportunity "DAAD Scholarship" (draft → published)');
  assert.deepEqual(entries[1].details.changed, ["deadline", "deadlineTimeZone", "status"]);
  assert.equal(entries[0].actorEmail, admin.user.email);
  assert.equal(entries[0].targetId, id);
});

test("price changes show the amount before and after", async () => {
  const admin = await createUser({ role: "admin" });
  const api = asAdmin(admin);
  await api.put("/api/admin/pricing/make", { title: "Make One", amount: 3000 }).expect(200);
  await api.put("/api/admin/pricing/make", { title: "Make One", amount: 3500, urgentSurcharge: 500 }).expect(200);

  const [latest, first] = (await activity(admin, "?targetType=price")).body.entries;
  assert.equal(first.summary, "Changed the Make One price: free → BDT 3,000");
  assert.equal(latest.summary, "Changed the Make One price: BDT 3,000 → BDT 3,500");
  assert.equal(latest.details.amountBefore, 3000);
  assert.equal(latest.details.amountAfter, 3500);
  assert.equal(latest.details.urgentSurchargeAfter, 500);
});

test("refunds, user deactivation, reviews and categories are recorded", async () => {
  const admin = await createUser({ role: "admin" });
  const a = await createUser();
  const api = asAdmin(admin);

  const order = await Order.create({ user: a.user._id, itemTitle: "Check: My CV", serviceType: "check", baseAmount: 500, amount: 500, currency: "BDT", status: "paid", paidAt: new Date() });
  await api.post(`/api/admin/orders/${order._id}/refund`, { reason: "Customer asked" }).expect(200);
  await api.patch(`/api/admin/users/${a.user._id}/status`).expect(200);
  const req = await request(app).post("/api/document-requests").set("Authorization", (await createUser()).auth)
    .send({ serviceType: "make", title: "My SOP", userNotes: "Please draft" });
  await api.put(`/api/admin/document-requests/${req.body.request._id}`, { status: "in-review", score: 70 }).expect(200);
  await api.post("/api/admin/categories", { name: "Scholarships" }).expect(201);

  const summaries = (await activity(admin)).body.entries.map((e) => e.summary);
  assert.ok(summaries.includes('Refunded BDT 500 for "Check: My CV"'));
  assert.ok(summaries.includes(`Deactivated the account of ${a.user.email}`));
  assert.ok(summaries.includes('Reviewed "My SOP" (pending → in-review)'));
  assert.ok(summaries.includes('Created category "Scholarships"'));
});

test("the log never contains secrets, and admins' own password changes are not admin actions", async () => {
  const admin = await createUser({ role: "admin" });
  await request(app).patch("/api/auth/password").set("Authorization", admin.auth)
    .send({ currentPassword: admin.password, newPassword: "a-brand-new-pass" }).expect(200);
  const { audit } = await import("../src/utils/audit.js");
  // Even if a caller passed something secret by mistake, it is dropped.
  await audit({ user: admin.user }, { action: "test.secret", targetType: "user", summary: "test", details: { password: "x", resetToken: "y", note: "ok" } });

  const entries = (await AuditLog.find().lean());
  assert.equal(entries.length, 1);
  assert.deepEqual(entries[0].details, { note: "ok" });
  assert.doesNotMatch(JSON.stringify(entries), /a-brand-new-pass|"x"|"y"/);
});

test("filters: by type and by admin name or email; newest first with pages", async () => {
  const admin1 = await createUser({ role: "admin" });
  const admin2 = await createUser({ role: "admin" });
  await asAdmin(admin1).post("/api/admin/categories", { name: "Scholarships" }).expect(201);
  await asAdmin(admin2).put("/api/admin/pricing/check", { amount: 500 }).expect(200);

  const byType = (await activity(admin1, "?targetType=category")).body;
  assert.deepEqual(byType.entries.map((e) => e.action), ["category.create"]);
  const byActor = (await activity(admin1, `?actor=${encodeURIComponent(admin2.user.email)}`)).body;
  assert.deepEqual(byActor.entries.map((e) => e.action), ["price.update"]);
  const odd = await activity(admin1, "?targetType[$ne]=x&actor[$gt]=");
  assert.equal(odd.status, 200); // operators in the URL are ignored, not executed
  assert.equal(odd.body.total, 2);
});

test("entries are read-only and survive the admin's account being deleted", async () => {
  const admin1 = await createUser({ role: "admin" });
  const admin2 = await createUser({ role: "admin" });
  await asAdmin(admin1).post("/api/admin/categories", { name: "Grants" }).expect(201);
  const [entry] = (await activity(admin2)).body.entries;

  // There is no way to change or remove an entry through the API.
  assert.equal((await asAdmin(admin2).del(`/api/admin/activity/${entry._id}`)).status, 404);
  assert.equal((await asAdmin(admin2).put(`/api/admin/activity/${entry._id}`, { summary: "nothing happened" })).status, 404);

  await request(app).delete("/api/account").set("Authorization", admin1.auth).send({ password: admin1.password, confirm: "DELETE" }).expect(200);
  assert.equal(await User.findById(admin1.user._id), null);
  const [kept] = (await activity(admin2)).body.entries;
  assert.equal(kept.summary, 'Created category "Grants"');
  assert.equal(kept.actorEmail, admin1.user.email); // the name and email were copied in
});

test("a failing log never breaks the admin action", async () => {
  const admin = await createUser({ role: "admin" });
  const original = AuditLog.create;
  AuditLog.create = async () => { throw new Error("log storage unavailable"); };
  try {
    const res = await asAdmin(admin).post("/api/admin/categories", { name: "Fellowships" });
    assert.equal(res.status, 201);
  } finally {
    AuditLog.create = original;
  }
});
