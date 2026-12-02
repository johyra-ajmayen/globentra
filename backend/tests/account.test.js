// "Your data": download everything about me, and delete my account.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  startTestApp, stopTestApp, clearDatabase, createUser, attachPdf, storedFileExists, writePublicUpload,
} from "./helpers.js";

let app, User, Opportunity, SavedOpportunity, Application, DocumentRequest, DocumentTemplate, Order, Notification;
before(async () => {
  app = await startTestApp();
  ({ default: User } = await import("../src/models/user.js"));
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: SavedOpportunity } = await import("../src/models/savedOpportunity.js"));
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
  ({ default: DocumentTemplate } = await import("../src/models/documentTemplate.js"));
  ({ default: Order } = await import("../src/models/order.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

// Gives a user a bit of everything: a saved opportunity, an application, a request with an
// uploaded draft, a paid order, a pending order, and a notification.
async function giveData(who) {
  const opp = await Opportunity.create({
    title: "DAAD Scholarship", type: "scholarship", country: "Germany", status: "published",
    description: "A long enough description for testing.", officialLink: "https://example.com",
  });
  await SavedOpportunity.create({ user: who.user._id, opportunity: opp._id });
  await Application.create({ user: who.user._id, title: "My DAAD application", status: "preparing", notes: "Ask Dr. Rahman" });
  const upload = await attachPdf(request(app).post("/api/document-requests/upload").set("Authorization", who.auth));
  const created = await request(app).post("/api/document-requests").set("Authorization", who.auth)
    .send({ serviceType: "check", title: "My CV", userFile: { fileUrl: upload.body.fileUrl, fileName: "cv.pdf" } });
  const base = { itemTitle: "Check: My CV", serviceType: "check", baseAmount: 500, amount: 500, currency: "BDT" };
  const paid = await Order.create({ ...base, user: who.user._id, documentRequest: created.body.request._id, status: "paid", paidAt: new Date(), paymentRef: "SBX-1" });
  const pending = await Order.create({ ...base, user: who.user._id, status: "pending" });
  await Notification.create({ user: who.user._id, type: "request-status", title: "In review: My CV" });
  return { fileUrl: upload.body.fileUrl, requestId: created.body.request._id, paidId: paid._id, pendingId: pending._id };
}
const exportData = (who) => request(app).get("/api/account/export").set("Authorization", who.auth);
const deleteAccount = (who, body) => request(app).delete("/api/account").set("Authorization", who.auth).send(body);

// ---------- download my data ----------
test("export needs a login", async () => {
  assert.equal((await request(app).get("/api/account/export")).status, 401);
});

test("export contains the person's own data, as a downloadable file", async () => {
  const a = await createUser();
  await giveData(a);
  const res = await exportData(a);
  assert.equal(res.status, 200);
  assert.match(res.headers["content-disposition"], /attachment; filename="globentra-my-data-\d{4}-\d{2}-\d{2}\.json"/);
  assert.equal(res.headers["cache-control"], "private, no-store");

  const data = JSON.parse(res.text);
  assert.equal(data.profile.email, a.user.email);
  assert.deepEqual(data.savedOpportunities.map((s) => s.title), ["DAAD Scholarship"]);
  assert.equal(data.applications[0].notes, "Ask Dr. Rahman");
  assert.equal(data.documentRequests[0].title, "My CV");
  assert.equal(data.documentRequests[0].yourFile.fileName, "cv.pdf");
  assert.equal(data.orders.length, 2);
  assert.equal(data.notifications[0].title, "In review: My CV");
});

test("export never includes secrets, internal file paths, or other people's data", async () => {
  const a = await createUser();
  const b = await createUser();
  await giveData(a);
  await giveData(b);
  await request(app).post("/api/auth/resend-verification").set("Authorization", a.auth); // creates a token hash
  const text = (await exportData(a)).text;

  assert.doesNotMatch(text, /password|TokenHash|tokenVersion|dedupeKey/);
  assert.doesNotMatch(text, /\/private\//);       // storage paths stay internal
  assert.doesNotMatch(text, new RegExp(b.user.email));
  assert.equal(JSON.parse(text).orders.length, 2); // only a's two orders
});

// ---------- delete my account ----------
test("deleting needs the right password and the word DELETE", async () => {
  const a = await createUser();
  assert.equal((await deleteAccount(a, { password: a.password })).status, 400);                   // no confirmation
  assert.equal((await deleteAccount(a, { password: a.password, confirm: "delete" })).status, 400); // wrong word
  assert.equal((await deleteAccount(a, { password: "wrong-password", confirm: "DELETE" })).status, 400);
  assert.ok(await User.findById(a.user._id)); // still there
});

test("deleting removes the account, its records and files; orders stay anonymised", async () => {
  const a = await createUser();
  const ids = await giveData(a);
  const res = await deleteAccount(a, { password: a.password, confirm: "DELETE" });
  assert.equal(res.status, 200, JSON.stringify(res.body));

  assert.equal(await User.findById(a.user._id), null);
  for (const Model of [SavedOpportunity, Application, Notification, DocumentRequest]) {
    assert.equal(await Model.countDocuments({ user: a.user._id }), 0, Model.modelName);
  }
  assert.equal(storedFileExists(ids.fileUrl), false); // the private draft is gone

  const paid = await Order.findById(ids.paidId);
  assert.equal(paid.status, "paid");                  // financial record kept...
  assert.equal(paid.user, null);                      // ...but no longer linked to the person
  assert.equal(paid.customerDeleted, true);
  assert.equal((await Order.findById(ids.pendingId)).status, "cancelled");

  // The old login stops working immediately.
  assert.equal((await request(app).get("/api/auth/me").set("Authorization", a.auth)).status, 401);
  // The admin orders list still works and shows the order without a customer.
  const admin = await createUser({ role: "admin" });
  const orders = await request(app).get("/api/admin/orders").set("Authorization", admin.auth);
  assert.equal(orders.status, 200);
  assert.equal(orders.body.orders.find((o) => o._id === String(ids.paidId)).user, null);
});

test("unattached private uploads are removed too, but shared and other people's files are kept", async () => {
  const a = await createUser();
  const b = await createUser();
  const loose = await attachPdf(request(app).post("/api/document-requests/upload").set("Authorization", a.auth));
  const bFile = await attachPdf(request(app).post("/api/document-requests/upload").set("Authorization", b.auth));
  const template = writePublicUpload("template.pdf");
  await DocumentTemplate.create({ title: "CV", slug: "cv", fileUrl: template, fileName: "t.pdf" });
  // An old record (pre-Module-1 bug) pointing at a public template.
  await DocumentRequest.create({ user: a.user._id, serviceType: "check", title: "Old", userFile: { fileUrl: template, fileName: "x.pdf" } });

  await deleteAccount(a, { password: a.password, confirm: "DELETE" }).expect(200);
  assert.equal(storedFileExists(loose.body.fileUrl), false);
  assert.equal(storedFileExists(bFile.body.fileUrl), true);
  assert.equal(storedFileExists(template), true); // the template keeps working
});

test("other people's data is untouched", async () => {
  const a = await createUser();
  const b = await createUser();
  await giveData(a);
  const bIds = await giveData(b);
  await deleteAccount(a, { password: a.password, confirm: "DELETE" }).expect(200);
  assert.equal(await Application.countDocuments({ user: b.user._id }), 1);
  assert.equal(await DocumentRequest.countDocuments({ user: b.user._id }), 1);
  assert.equal(storedFileExists(bIds.fileUrl), true);
  assert.equal((await Order.findById(bIds.paidId)).user.toString(), String(b.user._id));
});

test("the only administrator cannot delete their account; with another admin they can", async () => {
  const admin1 = await createUser({ role: "admin" });
  const blocked = await deleteAccount(admin1, { password: admin1.password, confirm: "DELETE" });
  assert.equal(blocked.status, 409);
  assert.match(blocked.body.message, /only administrator/);

  await createUser({ role: "admin" });
  assert.equal((await deleteAccount(admin1, { password: admin1.password, confirm: "DELETE" })).status, 200);
});
