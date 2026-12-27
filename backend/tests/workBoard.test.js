// The work board: every open service case in one column (overdue, waiting for an admin's check,
// returned, new, waiting for the customer, in progress) plus recently done; per service and per
// person; staff see only their services and their own row.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, ServiceInterest, User;
before(async () => {
  app = await startTestApp();
  ({ default: ServiceInterest } = await import("../src/models/serviceInterest.js"));
  ({ default: User } = await import("../src/models/user.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const DAY = 24 * 60 * 60 * 1000;
let n = 2001;
const addCase = (service, fields = {}) => ServiceInterest.create({
  service, number: n, reference: `${service.slice(0, 3).toUpperCase()}-${n++}`,
  name: "Customer", email: `w${n}@example.com`, message: "Please help me with this request.", ...fields,
});

test("cases land in one column each; counts per service and per person; staff see their own", async () => {
  const admin = await createUser({ role: "admin" });
  const staff = await createUser({ twoFactor: true });
  await User.updateOne({ _id: staff.user._id }, { role: "staff", staffServices: ["medical"] });
  const writer = staff.user._id;

  await addCase("medical"); // new (just now)
  await addCase("medical", { createdAt: new Date(Date.now() - 10 * DAY) }); // overdue
  await addCase("medical", { status: "acknowledged", firstReplyAt: new Date(), assignedTo: writer,
    messages: [{ from: "team", author: writer, body: "Draft for checking", review: "waiting" }] }); // waitingCheck
  await addCase("medical", { status: "acknowledged", firstReplyAt: new Date(),
    messages: [{ from: "team", author: writer, body: "Needs changes", review: "returned", reviewNote: "Add costs" }] }); // returned
  await addCase("travel", { status: "waiting-customer", firstReplyAt: new Date() }); // waitingCustomer
  await addCase("jobs", { status: "in-progress", firstReplyAt: new Date() }); // inProgress
  await addCase("medical", { status: "completed", firstReplyAt: new Date(), assignedTo: writer }); // done

  const board = await request(app).get("/api/admin/work").set("Authorization", admin.auth);
  assert.equal(board.status, 200, JSON.stringify(board.body));
  const count = (c) => board.body.columns[c].count;
  assert.deepEqual(
    ["overdue", "waitingCheck", "returned", "new", "waitingCustomer", "inProgress", "done"].map(count),
    [1, 1, 1, 1, 1, 1, 1],
  );
  assert.equal(board.body.byService.medical.overdue, 1);
  assert.equal(board.body.byService.travel.waitingCustomer, 1);
  const row = board.body.people.find((p) => p._id === String(staff.user._id));
  assert.deepEqual({ assigned: row.assigned, done: row.done, waitingCheck: row.waitingCheck, returned: row.returned }, { assigned: 1, done: 1, waitingCheck: 1, returned: 1 });
  assert.deepEqual(board.body.teams.medical.map((p) => p.fullName), [staff.user.fullName]);
  assert.ok(board.body.other.consultations);

  // One service only.
  const medical = await request(app).get("/api/admin/work?service=medical").set("Authorization", admin.auth);
  assert.equal(medical.body.service, "medical");
  assert.equal(medical.body.columns.waitingCustomer.count, 0);

  // Staff: only their service, only their own row, no admin-only extras.
  const mine = await request(app).get("/api/admin/work?service=travel").set("Authorization", staff.auth);
  assert.equal(mine.status, 200);
  assert.deepEqual(mine.body.services, ["medical"]);
  assert.equal(mine.body.columns.waitingCustomer.count, 0); // the travel case is not theirs
  assert.deepEqual(mine.body.people.map((p) => p._id), [String(staff.user._id)]);
  assert.equal(mine.body.other, undefined);

  // Customers cannot open it.
  const customer = await createUser();
  assert.equal((await request(app).get("/api/admin/work").set("Authorization", customer.auth)).status, 403);
});
