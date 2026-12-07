// Phase 1, task 5: listing data (TOEFL, Duolingo, CGPA, costs, rolling deadlines) and the admin
// "listing completeness" score with its filter for incomplete listings.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, admin, listingCompleteness, incompleteListingsQuery;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ listingCompleteness, incompleteListingsQuery } = await import("../src/utils/listingCompleteness.js"));
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  admin = await createUser({ role: "admin" });
});

const base = { title: "Test listing", description: "A long enough description for testing.", officialLink: "https://example.com", country: "Germany" };
const complete = {
  ...base, type: "university", subjects: ["Computer Science"], degreeLevels: ["master"], ieltsMin: 6.5,
  cgpaMin: 3, cgpaScale: 4, costCurrency: "EUR", tuitionPerYear: 0, livingCostPerYear: 11904,
  deadline: new Date("2027-05-31"), bangladeshEligibility: { status: "confirmed" },
};

test("a listing with every matching field filled in scores 100", () => {
  assert.deepEqual(listingCompleteness(complete), { score: 100, missing: [] });
});

test("the score counts only what applies to the type, and lists what is missing", () => {
  const bare = listingCompleteness({ ...base, type: "university" });
  assert.equal(bare.score, 0);
  assert.deepEqual(bare.missing.map((m) => m.key), ["subjects", "degreeLevels", "english", "academic", "tuition", "living", "deadline", "bangladesh"]);
  // An event needs only a deadline and a Bangladesh eligibility check.
  const event = listingCompleteness({ ...base, type: "event", rollingDeadline: true });
  assert.deepEqual(event.missing.map((m) => m.key), ["bangladesh"]);
  assert.equal(event.score, 50);
});

test("written information counts as well as numbers (so every listing can reach 100)", () => {
  const written = listingCompleteness({
    ...complete, ieltsMin: null, cgpaMin: null, tuitionPerYear: null, deadline: null,
    englishRequirements: "TOEFL iBT 88 or equivalent", academicRequirements: "No minimum CGPA is published.",
    tuitionInfo: "No tuition fees.", rollingDeadline: true,
  });
  assert.equal(written.score, 100);
});

test("the admin filter finds exactly the listings scored below 100", async () => {
  const docs = await Opportunity.insertMany([
    { ...complete, title: "Complete" },
    { ...complete, title: "No subjects", subjects: [] },
    { ...complete, title: "No English", ieltsMin: null },
    { ...complete, title: "TOEFL only", ieltsMin: null, toeflMin: 88 },
    { ...complete, title: "Rolling", deadline: null, rollingDeadline: true },
    { ...complete, title: "Unchecked eligibility", bangladeshEligibility: { status: "needs-verification" } },
    { ...base, title: "Event, complete", type: "event", deadline: new Date("2027-01-01"), bangladeshEligibility: { status: "confirmed" } },
    { ...base, title: "Bare course", type: "course" },
  ]);
  const incomplete = new Set((await Opportunity.find(incompleteListingsQuery()).lean()).map((o) => o.title));
  for (const doc of docs) {
    assert.equal(incomplete.has(doc.title), listingCompleteness(doc.toObject()).score < 100, doc.title);
  }
  assert.deepEqual([...incomplete].sort(), ["Bare course", "No English", "No subjects", "Unchecked eligibility"]);

  const res = await request(app).get("/api/admin/opportunities?complete=no").set("Authorization", admin.auth);
  assert.equal(res.status, 200);
  assert.equal(res.body.total, 4);
  assert.ok(res.body.opportunities.every((o) => o.completeness.score < 100 && o.completeness.missing.length > 0));
});

test("admins save the new fields; the checks refuse impossible values", async () => {
  const save = (body) => request(app).post("/api/admin/opportunities").set("Authorization", admin.auth).send({ ...base, type: "university", ...body });
  const ok = await save({ toeflMin: 88, duolingoMin: 115, cgpaMin: 3.25, cgpaScale: 4, costCurrency: "eur", tuitionPerYear: 0, livingCostPerYear: 11904, rollingDeadline: true });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.equal(ok.body.opportunity.costCurrency, "EUR");
  assert.equal(ok.body.opportunity.toeflMin, 88);

  assert.match((await save({ toeflMin: 121 })).body.message, /TOEFL score must be between 0 and 120/);
  assert.match((await save({ duolingoMin: 5 })).body.message, /Duolingo score must be between 10 and 160/);
  assert.match((await save({ cgpaScale: 7 })).body.message, /CGPA scale must be 4, 5, 10 or 100/);
  assert.match((await save({ costCurrency: "euro" })).body.message, /3-letter code/);
  assert.match((await save({ cgpaMin: 4.5 })).body.message, /cannot be higher than its scale \(4\)/);
  assert.equal((await save({ cgpaMin: 4.5, cgpaScale: 5 })).status, 201);

  // An edit is checked against the saved scale.
  const id = ok.body.opportunity._id;
  const edit = await request(app).put(`/api/admin/opportunities/${id}`).set("Authorization", admin.auth).send({ cgpaMin: 4.2 });
  assert.equal(edit.status, 400);
  const detail = await request(app).get(`/api/admin/opportunities/${id}`).set("Authorization", admin.auth);
  assert.equal(typeof detail.body.opportunity.completeness.score, "number");
});

test("students see the new fields but never the completeness score", async () => {
  await Opportunity.create({ ...complete, status: "published", toeflMin: 88 });
  const list = await request(app).get("/api/opportunities");
  assert.equal(list.body.opportunities[0].toeflMin, 88);
  assert.equal(list.body.opportunities[0].completeness, undefined);
  const one = await request(app).get(`/api/opportunities/${list.body.opportunities[0]._id}`);
  assert.equal(one.body.opportunity.livingCostPerYear, 11904);
  assert.equal(one.body.opportunity.completeness, undefined);
});
