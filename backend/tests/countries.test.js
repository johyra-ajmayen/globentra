// Country guides (Phase 4): built only from PUBLISHED listings; open ones counted separately.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase } from "./helpers.js";

let app, Opportunity;
const DAY = 24 * 60 * 60 * 1000;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const make = (title, overrides = {}) => Opportunity.create({
  title, type: "scholarship", country: "Germany", status: "published", fundingType: "fully-funded",
  degreeLevels: ["master"], description: "A long enough description for testing.", organization: "DAAD",
  officialLink: "https://example.com", deadline: new Date(Date.now() + 30 * DAY), ...overrides,
});

test("a country guide counts what is open, by kind, degree and funding, and lists what closes soon", async () => {
  await make("Soonest", { deadline: new Date(Date.now() + 5 * DAY), bangladeshEligibility: { status: "confirmed" } });
  await make("Later", { deadline: new Date(Date.now() + 50 * DAY), fundingType: "partially-funded", degreeLevels: ["phd"] });
  await make("Rolling university", { type: "university", deadline: null, fundingType: "self-funded", degreeLevels: ["bachelor", "master"] });
  await make("Closed one", { deadline: new Date(Date.now() - 5 * DAY) });
  await make("Draft one", { status: "draft" });
  await make("Archived one", { status: "archived" });
  await make("In Japan", { country: "Japan" });

  const res = await request(app).get("/api/opportunities/countries/germany"); // any capitalisation
  assert.equal(res.status, 200);
  assert.equal(res.body.country, "Germany");
  assert.equal(res.body.total, 4); // published (closed included), never drafts or archived
  assert.equal(res.body.open, 3);
  assert.equal(res.body.fullyFunded, 1);
  assert.equal(res.body.bdConfirmed, 1);
  assert.deepEqual(res.body.byType, [{ type: "scholarship", count: 2 }, { type: "university", count: 1 }]);
  assert.deepEqual(res.body.degreeLevels, { bachelor: 1, master: 2, phd: 1 });
  assert.deepEqual(res.body.closingSoon.map((o) => o.title), ["Soonest", "Later"]);
  assert.equal(JSON.stringify(res.body).includes("Draft one"), false);
});

test("a country with nothing published is 'not found', and odd input is safe", async () => {
  await make("Draft only", { country: "Canada", status: "draft" });
  assert.equal((await request(app).get("/api/opportunities/countries/Canada")).status, 404);
  assert.equal((await request(app).get("/api/opportunities/countries/.*")).status, 404); // not a pattern
  assert.equal((await request(app).get(`/api/opportunities/countries/${encodeURIComponent("Germany|Japan")}`)).status, 404);
});
