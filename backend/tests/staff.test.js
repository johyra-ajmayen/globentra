// Staff accounts: a team member who sees ONLY the service enquiries of the services an admin gave
// them, needs two-step sign-in, and can open nothing else in the admin area.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, ServiceInterest, Notification, AuditLog, User;
before(async () => {
  app = await startTestApp();
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  ({ default: User } = await import("../src/models/user.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

let n = 1001;
const addCase = (service, fields = {}) => ServiceInterest.create({
  service, number: n, reference: `${service.slice(0, 3).toUpperCase()}-${n++}`,
  name: "Customer", email: `c${n}@example.com`, message: "Please help me with this request.", ...fields,
});

// An admin makes a member staff for some services.
async function makeStaff(admin, member, services) {
  const res = await request(app).patch(`/api/admin/users/${member.user._id}/staff`).set("Authorization", admin.auth).send({ staff: true, services });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res;
}

test("an admin makes a member staff for chosen services; the change is checked and logged", async () => {
  const admin = await createUser({ role: "admin" });
  const member = await createUser({ twoFactor: true });
  const res = await makeStaff(admin, member, ["medical", "travel"]);
  assert.equal(res.body.user.role, "staff");
  assert.deepEqual(res.body.user.staffServices, ["medical", "travel"]);
  assert.ok(await AuditLog.exists({ action: "user.staff", targetId: member.user._id }));

  const patch = (id, body, who = admin) => request(app).patch(`/api/admin/users/${id}/staff`).set("Authorization", who.auth).send(body);
  assert.equal((await patch(member.user._id, { staff: true, services: [] })).status, 400);         // at least one service
  assert.equal((await patch(member.user._id, { staff: true, services: ["study"] })).status, 400);  // not an enquiry service
  assert.equal((await patch(member.user._id, { staff: true, services: ["jobs"], role: "admin" })).status, 400); // no extra fields
  const other = await createUser({ role: "admin" });
  assert.equal((await patch(other.user._id, { staff: true, services: ["jobs"] })).status, 400);    // admins stay admins
  assert.equal((await patch(member.user._id, { staff: false }, member)).status, 403);               // staff cannot change roles
  const stranger = await createUser();
  assert.equal((await patch(member.user._id, { staff: false }, stranger)).status, 403);

  // Back to a customer account: cases they handled are no longer assigned to them.
  const c = await addCase("medical", { assignedTo: member.user._id });
  const back = await patch(member.user._id, { staff: false });
  assert.equal(back.body.user.role, "applicant");
  assert.equal((await ServiceInterest.findById(c._id)).assignedTo, null);
});

test("staff see and handle only their services' enquiries", async () => {
  const admin = await createUser({ role: "admin" });
  const staff = await createUser({ twoFactor: true });
  await makeStaff(admin, staff, ["medical"]);
  const mine = await addCase("medical");
  const other = await addCase("jobs");
  const as = (req) => req.set("Authorization", staff.auth);

  const list = await as(request(app).get("/api/admin/service-waitlist"));
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.entries.map((e) => e.reference), [mine.reference]);
  assert.deepEqual(Object.keys(list.body.counts), ["medical"]); // no counts for other services
  // Asking for another service's list shows their own service, not the other one.
  assert.deepEqual((await as(request(app).get("/api/admin/service-waitlist?service=jobs"))).body.entries.map((e) => e.reference), [mine.reference]);

  // Their case: open, message the customer, note, status, estimate.
  assert.equal((await as(request(app).get(`/api/admin/service-waitlist/${mine._id}`))).status, 200);
  assert.equal((await as(request(app).post(`/api/admin/service-waitlist/${mine._id}/messages`)).send({ body: "Hello, we are looking at your request." })).status, 201);
  assert.equal((await as(request(app).post(`/api/admin/service-waitlist/${mine._id}/notes`)).send({ body: "Called the family." })).status, 201);
  assert.equal((await as(request(app).patch(`/api/admin/service-waitlist/${mine._id}`)).send({ status: "under-review", reason: "Reading the reports" })).status, 200);
  const assigned = await as(request(app).patch(`/api/admin/service-waitlist/${mine._id}`)).send({ assignedTo: String(staff.user._id) });
  assert.equal(assigned.status, 200, JSON.stringify(assigned.body));
  assert.ok(assigned.body.admins.some((p) => p._id === String(staff.user._id) && p.role === "staff"));

  // Another service's case: "not found", for every action.
  for (const [method, path, body] of [
    ["get", "", null], ["patch", "", { status: "closed", reason: "x" }], ["post", "/messages", { body: "Hello there" }],
    ["post", "/notes", { body: "A note" }], ["put", "/quote", { title: "Plan", amount: 5000 }], ["delete", "/quote", null],
  ]) {
    const req = as(request(app)[method](`/api/admin/service-waitlist/${other._id}${path}`));
    assert.equal((await (body ? req.send(body) : req)).status, 404, `${method} ${path}`);
  }
  // A jobs case cannot be given to the medical staff member.
  const toStaff = await request(app).patch(`/api/admin/service-waitlist/${other._id}`).set("Authorization", admin.auth).send({ assignedTo: String(staff.user._id) });
  assert.equal(toStaff.status, 400);
  // Deleting is for admins only.
  assert.equal((await as(request(app).delete(`/api/admin/service-waitlist/${mine._id}`))).status, 403);
});

test("staff cannot open the rest of the admin area, and need two-step sign-in", async () => {
  const admin = await createUser({ role: "admin" });
  const staff = await createUser({ twoFactor: true });
  await makeStaff(admin, staff, ["travel"]);
  for (const path of ["/api/admin/stats", "/api/admin/users", "/api/admin/orders", "/api/admin/documents", "/api/admin/site-info", "/api/admin/activity", "/api/admin/messages"]) {
    assert.equal((await request(app).get(path).set("Authorization", staff.auth)).status, 403, path);
  }
  const noTwoStep = await createUser();
  await makeStaff(admin, noTwoStep, ["travel"]);
  const res = await request(app).get("/api/admin/service-waitlist").set("Authorization", noTwoStep.auth);
  assert.equal(res.status, 403);
  assert.equal(res.body.code, "TWO_FACTOR_SETUP_REQUIRED");
  // ...and may set it up (like an admin), while a customer may not.
  assert.equal((await request(app).post("/api/auth/2fa/setup").set("Authorization", noTwoStep.auth)).status, 200);
  const customer = await createUser();
  assert.equal((await request(app).post("/api/auth/2fa/setup").set("Authorization", customer.auth)).status, 403);
  assert.equal((await request(app).get("/api/admin/service-waitlist").set("Authorization", customer.auth)).status, 403);
  // The browser learns the role and the services.
  const me = await request(app).get("/api/auth/me").set("Authorization", staff.auth);
  assert.equal(me.body.user.role, "staff");
  assert.deepEqual(me.body.user.staffServices, ["travel"]);
});

test("new enquiries notify the admins and the staff of that service only", async () => {
  const admin = await createUser({ role: "admin" });
  const medical = await createUser({ twoFactor: true });
  const travel = await createUser({ twoFactor: true });
  await makeStaff(admin, medical, ["medical"]);
  await makeStaff(admin, travel, ["travel"]);
  const res = await request(app).post("/api/services/interest").send({
    service: "medical", name: "Amina Rahman", email: "amina@example.com", message: "My father needs knee surgery advice.", contactBy: "email",
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const told = async (u) => Notification.exists({ user: u.user._id, type: "service-interest" });
  assert.ok(await told(admin));
  assert.ok(await told(medical));
  assert.equal(await told(travel), null);
  assert.ok(await User.exists({ _id: medical.user._id, role: "staff" }));
});

test("staff messages wait for an admin's check: approve sends them, return asks for changes", async () => {
  const admin = await createUser({ role: "admin" });
  const staff = await createUser({ twoFactor: true });
  const customer = await createUser();
  await makeStaff(admin, staff, ["medical"]);
  const entry = await addCase("medical", { user: customer.user._id, email: customer.user.email });
  const asStaff = (req) => req.set("Authorization", staff.auth);
  const asAdmin = (req) => req.set("Authorization", admin.auth);
  const customerView = async () => (await request(app).get(`/api/services/enquiries/${entry.reference}`).set("Authorization", customer.auth)).body.enquiry;

  // 1. Staff writes: the customer sees nothing yet, and is not told; the admins are.
  const sent = await asStaff(request(app).post(`/api/admin/service-waitlist/${entry._id}/messages`)).send({ body: "We found two hospitals in Chennai for the knee surgery.", askCustomer: true });
  assert.equal(sent.status, 201, JSON.stringify(sent.body));
  assert.equal(sent.body.waitingForCheck, true);
  const message = sent.body.enquiry.messages.at(-1);
  assert.equal(message.review, "waiting");
  assert.equal((await customerView()).messages.filter((m) => m.from === "team").length, 0);
  assert.equal(await Notification.countDocuments({ user: customer.user._id, type: "service-enquiry" }), 0);
  assert.ok(await Notification.exists({ user: admin.user._id, title: `Message to check: ${entry.reference}` }));
  assert.equal((await ServiceInterest.findById(entry._id)).status, "new"); // nothing changed for the customer yet

  // Staff cannot approve their own message; another staff member cannot change it.
  assert.equal((await asStaff(request(app).post(`/api/admin/service-waitlist/${entry._id}/messages/${message._id}/approve`))).status, 403);

  // 2. The admin returns it with a note; the staff member is told and corrects it.
  assert.equal((await asAdmin(request(app).post(`/api/admin/service-waitlist/${entry._id}/messages/${message._id}/return`)).send({ note: "x" })).status, 400);
  const returned = await asAdmin(request(app).post(`/api/admin/service-waitlist/${entry._id}/messages/${message._id}/return`)).send({ note: "Please add the costs of both hospitals." });
  assert.equal(returned.status, 200);
  assert.ok(await Notification.exists({ user: staff.user._id, title: `Please change your message: ${entry.reference}` }));
  assert.equal((await asAdmin(request(app).post(`/api/admin/service-waitlist/${entry._id}/messages/${message._id}/approve`))).status, 409);
  const fixed = await asStaff(request(app).patch(`/api/admin/service-waitlist/${entry._id}/messages/${message._id}`)).send({ body: "Two hospitals in Chennai: about ৳3,50,000 and ৳4,10,000 for the knee surgery." });
  assert.equal(fixed.status, 200);
  assert.equal(fixed.body.enquiry.messages.at(-1).review, "waiting");

  // 3. The admin approves: the customer gets it (with the staff member's question status) and an email notice.
  // Written yesterday, approved today: the customer sees today's date.
  await ServiceInterest.updateOne({ _id: entry._id, "messages._id": message._id }, { $set: { "messages.$.createdAt": new Date(Date.now() - 24 * 60 * 60 * 1000) } });
  const beforeApproval = Date.now();
  const approved = await asAdmin(request(app).post(`/api/admin/service-waitlist/${entry._id}/messages/${message._id}/approve`)).send({});
  assert.equal(approved.status, 200);
  const view = await customerView();
  assert.match(view.messages.at(-1).body, /৳3,50,000/);
  assert.ok(new Date(view.messages.at(-1).createdAt).getTime() >= beforeApproval - 1000, "shown as sent when approved");
  assert.equal(view.status, "waiting-customer");
  assert.ok(await Notification.exists({ user: customer.user._id, type: "service-enquiry" }));
  assert.ok(await Notification.exists({ user: staff.user._id, title: `Sent to the customer: ${entry.reference}` }));
  assert.ok(await AuditLog.exists({ action: "service-enquiry.message-approved" }));

  // An admin's own message goes out at once.
  const direct = await asAdmin(request(app).post(`/api/admin/service-waitlist/${entry._id}/messages`)).send({ body: "We will call you tomorrow." });
  assert.equal(direct.body.enquiry.messages.at(-1).review, "");

  // 4. A message not sent yet can be withdrawn by its writer.
  const draft = await asStaff(request(app).post(`/api/admin/service-waitlist/${entry._id}/messages`)).send({ body: "Second message for checking." });
  const draftId = draft.body.enquiry.messages.at(-1)._id;
  assert.equal((await asStaff(request(app).delete(`/api/admin/service-waitlist/${entry._id}/messages/${draftId}`))).status, 200);
  assert.equal((await ServiceInterest.findById(entry._id)).messages.some((m) => String(m._id) === draftId), false);
  // A sent message cannot be withdrawn this way.
  assert.equal((await asStaff(request(app).delete(`/api/admin/service-waitlist/${entry._id}/messages/${message._id}`))).status, 404);
});
