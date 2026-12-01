// Authorization: admin-only areas, and what the public is allowed to see.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const opportunity = (overrides = {}) => ({
  title: "Test Scholarship",
  type: "scholarship",
  country: "Germany",
  description: "A fully funded test scholarship for automated tests.",
  officialLink: "https://example.com/scholarship",
  ...overrides,
});

// One request per admin area, so a new admin route that forgets protection shows up here.
const adminEndpoints = [
  ["get", "/api/admin/stats"],
  ["get", "/api/admin/users"],
  ["get", "/api/admin/opportunities"],
  ["post", "/api/admin/opportunities"],
  ["get", "/api/admin/categories"],
  ["get", "/api/admin/homepage"],
  ["get", "/api/admin/documents"],
  ["get", "/api/admin/document-requests"],
  ["get", "/api/admin/guidance"],
  ["post", "/api/admin/uploads"],
  ["post", "/api/admin/documents/upload"],
  ["post", "/api/admin/document-requests/upload"],
];

test("admin routes refuse visitors without a token (401)", async () => {
  for (const [method, url] of adminEndpoints) {
    const res = await request(app)[method](url);
    assert.equal(res.status, 401, `${method.toUpperCase()} ${url}`);
  }
});

test("admin routes refuse logged-in applicants (403)", async () => {
  const { auth } = await createUser();
  for (const [method, url] of adminEndpoints) {
    const res = await request(app)[method](url).set("Authorization", auth);
    assert.equal(res.status, 403, `${method.toUpperCase()} ${url}`);
  }
});

test("admins can open the admin area and the stats are real counts", async () => {
  const { auth } = await createUser({ role: "admin" });
  await createUser();
  await Opportunity.create(opportunity({ status: "published" }));
  const res = await request(app).get("/api/admin/stats").set("Authorization", auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.stats.totalUsers, 2);
  assert.equal(res.body.stats.opportunities.published, 1);
});

test("an admin cannot deactivate their own account", async () => {
  const { auth, user } = await createUser({ role: "admin" });
  const res = await request(app).patch(`/api/admin/users/${user._id}/status`).set("Authorization", auth);
  assert.equal(res.status, 400);
});

test("the public only sees published opportunities", async () => {
  const published = await Opportunity.create(opportunity({ title: "Published one", status: "published" }));
  const draft = await Opportunity.create(opportunity({ title: "Secret draft", status: "draft" }));

  const list = await request(app).get("/api/opportunities");
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.opportunities.map((o) => o.title), ["Published one"]);

  assert.equal((await request(app).get(`/api/opportunities/${published._id}`)).status, 200);
  assert.equal((await request(app).get(`/api/opportunities/${draft._id}`)).status, 404);
  assert.equal((await request(app).get("/api/opportunities/not-an-id")).status, 400);
});

test("a MongoDB operator in the URL cannot reveal drafts", async () => {
  await Opportunity.create(opportunity({ title: "Secret draft", status: "draft" }));
  const res = await request(app).get("/api/opportunities?status[$ne]=published&type[$ne]=x");
  assert.equal(res.status, 200);
  assert.equal(res.body.opportunities.length, 0);
});

test("only published opportunities can be saved, and saved lists are private", async () => {
  const a = await createUser();
  const b = await createUser();
  const published = await Opportunity.create(opportunity({ status: "published" }));
  const draft = await Opportunity.create(opportunity({ status: "draft" }));

  assert.equal((await request(app).post(`/api/saved/${published._id}`)).status, 401);
  assert.equal((await request(app).post(`/api/saved/${draft._id}`).set("Authorization", a.auth)).status, 404);
  assert.equal((await request(app).post(`/api/saved/${published._id}`).set("Authorization", a.auth)).status, 200);

  const mine = await request(app).get("/api/saved/ids").set("Authorization", a.auth);
  const theirs = await request(app).get("/api/saved/ids").set("Authorization", b.auth);
  assert.deepEqual(mine.body.ids, [String(published._id)]);
  assert.deepEqual(theirs.body.ids, []);
});
