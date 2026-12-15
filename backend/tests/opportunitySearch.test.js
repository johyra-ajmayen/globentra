// Module 17: student-friendly opportunity search (subject, IELTS, still open, sort by deadline).
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase } from "./helpers.js";

let app, Opportunity;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const DAY = 24 * 60 * 60 * 1000;
const inDays = (d) => new Date(Date.now() + d * DAY);
const make = (title, extra = {}) =>
  Opportunity.create({
    title, type: "scholarship", country: "Germany", status: "published",
    description: "A long enough description for testing.", officialLink: `https://example.com/${encodeURIComponent(title)}`,
    ...extra,
  });
const titles = async (query) => (await request(app).get(`/api/opportunities?${query}`)).body.opportunities.map((o) => o.title);

test("subject matches the subjects list or the title, ignoring capital letters", async () => {
  await make("Engineering Fellowship", { subjects: ["Mechanical Engineering"] });
  await make("Computer Science Award", { subjects: [] });
  await make("Arts Grant", { subjects: ["Fine Arts"] });
  assert.deepEqual((await titles("subject=engineering")).sort(), ["Engineering Fellowship"]);
  assert.deepEqual(await titles("subject=COMPUTER"), ["Computer Science Award"]);
  assert.deepEqual(await titles("subject=.*"), []); // searched as plain text, not a pattern
});

test("my IELTS score shows listings I meet, plus those with no stated minimum", async () => {
  await make("Needs 6.0", { ieltsMin: 6 });
  await make("Needs 7.5", { ieltsMin: 7.5 });
  await make("Not stated");
  assert.deepEqual((await titles("ielts=6.5")).sort(), ["Needs 6.0", "Not stated"]);
  assert.equal((await titles("ielts=nonsense")).length, 3); // invalid values are ignored
  assert.equal((await titles("ielts=12")).length, 3);
});

test("'still open' hides closed deadlines (to the exact moment) but keeps upcoming and rolling ones", async () => {
  await make("Closed", { deadline: inDays(-5) });
  await make("Closed two hours ago", { deadline: new Date(Date.now() - 2 * 60 * 60 * 1000) });
  await make("Closes in two hours", { deadline: new Date(Date.now() + 2 * 60 * 60 * 1000) });
  await make("Later", { deadline: inDays(30) });
  await make("Rolling");
  assert.deepEqual((await titles("open=1")).sort(), ["Closes in two hours", "Later", "Rolling"]);
});

test("sort by deadline: nearest upcoming first, then rolling, then closed", async () => {
  await make("Rolling");
  await make("In 60 days", { deadline: inDays(60) });
  await make("Closed", { deadline: inDays(-10) });
  await make("In 5 days", { deadline: inDays(5) });
  assert.deepEqual(await titles("sort=deadline"), ["In 5 days", "In 60 days", "Rolling", "Closed"]);
});

test("deadline sorting keeps paging, totals and computed fields, and drafts stay hidden", async () => {
  for (let i = 1; i <= 11; i++) await make(`Item ${String(i).padStart(2, "0")}`, { deadline: inDays(i) });
  await make("Secret draft", { status: "draft", deadline: inDays(0.5) });
  const page1 = (await request(app).get("/api/opportunities?sort=deadline")).body;
  const page2 = (await request(app).get("/api/opportunities?sort=deadline&page=2")).body;
  assert.equal(page1.total, 11);
  assert.equal(page1.pages, 2);
  assert.equal(page1.opportunities[0].title, "Item 01");
  assert.deepEqual(page2.opportunities.map((o) => o.title), ["Item 10", "Item 11"]);
  assert.ok(page1.opportunities[0]._id);
  assert.equal(page1.opportunities[0].deadlineState, (await Opportunity.findOne({ title: "Item 01" })).deadlineState);
});

test("filters combine with each other and with the text search", async () => {
  await make("Engineering Open", { subjects: ["Engineering"], ieltsMin: 6, deadline: inDays(20) });
  await make("Engineering Closed", { subjects: ["Engineering"], ieltsMin: 6, deadline: inDays(-20) });
  await make("Engineering Hard", { subjects: ["Engineering"], ieltsMin: 8, deadline: inDays(20) });
  await make("History Open", { subjects: ["History"], deadline: inDays(20) });
  assert.deepEqual(await titles("subject=engineering&ielts=6.5&open=1&search=open"), ["Engineering Open"]);
});

test("operators hidden in the new parameters are ignored", async () => {
  await make("Visible");
  const res = await request(app).get("/api/opportunities?subject[$ne]=x&ielts[$gt]=0&open[$ne]=0&sort[$ne]=x");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.opportunities.map((o) => o.title), ["Visible"]);
});

test("filter options count every kind of published opportunity per country (homepage destinations)", async () => {
  await make("DAAD", { country: "Germany" });
  await make("Humboldt", { country: "Germany", type: "fellowship" });
  await make("TUM", { country: "Germany", type: "university" });
  await make("MEXT", { country: "Japan" });
  await make("Hidden draft", { country: "Japan", type: "event", status: "draft" });
  const res = await request(app).get("/api/opportunities/filters");
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.countries, ["Germany", "Japan"]);
  assert.deepEqual(res.body.destinations, [
    { country: "Germany", total: 3, types: { scholarship: 1, fellowship: 1, university: 1 } },
    { country: "Japan", total: 1, types: { scholarship: 1 } },
  ]);
});
