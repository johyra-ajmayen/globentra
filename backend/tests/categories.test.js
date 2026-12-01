// Admin category management (validated with zod since Module 4) and the admin user search.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, admin;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
});

const create = (body) => request(app).post("/api/admin/categories").set("Authorization", admin.auth).send(body);
const update = (id, body) => request(app).put(`/api/admin/categories/${id}`).set("Authorization", admin.auth).send(body);

test("a category is created with a slug and the usual defaults", async () => {
  const res = await create({ name: "Master's Programs" });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.category.slug, "master-s-programs");
  assert.equal(res.body.category.kind, "category");
  assert.equal(res.body.category.icon, "graduation-cap");
  assert.equal(res.body.category.order, 99);
});

test("invalid input gets a clear 400 instead of a server error", async () => {
  assert.equal((await create({ name: "A" })).status, 400);
  assert.equal((await create({ name: "!!!" })).status, 400);              // no letters or numbers
  assert.equal((await create({ name: { $gt: "" } })).status, 400);        // was a 500 before Module 4
  assert.equal((await create({ name: "Valid", kind: "nonsense" })).status, 400);
  assert.equal((await create({ name: "Valid", icon: "<script>" })).status, 400);
  assert.equal((await create({ name: "Valid", order: -1 })).status, 400);
  assert.equal((await create({ name: "Valid", description: { evil: true } })).status, 400);
});

test("duplicate names are refused", async () => {
  await create({ name: "Scholarships" }).expect(201);
  assert.equal((await create({ name: "scholarships" })).status, 409);
});

test("update changes only what was sent, keeps the slug, and ignores a smuggled slug", async () => {
  const created = await create({ name: "Scholarships", description: "Funding", icon: "award" });
  const id = created.body.category._id;
  const res = await update(id, { name: "Scholarships & Grants", slug: "hacked", icon: "" });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.category.name, "Scholarships & Grants");
  assert.equal(res.body.category.slug, "scholarships");    // links keep working
  assert.equal(res.body.category.icon, "award");           // empty icon = keep the current one
  assert.equal(res.body.category.description, "Funding");  // not sent = unchanged
});

test("update rejects invalid values", async () => {
  const created = await create({ name: "Scholarships" });
  const id = created.body.category._id;
  assert.equal((await update(id, { kind: "nonsense" })).status, 400);
  assert.equal((await update(id, { name: "" })).status, 400);
  assert.equal((await update("not-an-id", { name: "Ok name" })).status, 400);
});

test("a category used by opportunities cannot be deleted", async () => {
  const created = await create({ name: "Scholarships" });
  await Opportunity.create({
    title: "Test", type: "scholarship", country: "UK", description: "A long enough description.",
    officialLink: "https://example.com", categories: ["scholarships"],
  });
  const res = await request(app).delete(`/api/admin/categories/${created.body.category._id}`).set("Authorization", admin.auth);
  assert.equal(res.status, 409);
});

test("admin user search handles odd input safely", async () => {
  await createUser();
  const list = await request(app).get("/api/admin/users?search[]=a&search[]=b").set("Authorization", admin.auth);
  assert.equal(list.status, 200); // used to crash with a 500
  const regex = await request(app).get("/api/admin/users?search=.*").set("Authorization", admin.auth);
  assert.equal(regex.status, 200);
  assert.equal(regex.body.total, 0); // ".*" is searched as plain text, not as "match everything"
});
