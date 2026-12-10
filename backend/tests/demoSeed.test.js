// Phase 4: the demo data (fictional universities, scholarships and students) and the guards
// that keep it out of the live database.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase } from "./helpers.js";
import { demoUri, seedDemo, DEMO_PEOPLE } from "../src/utils/demoSeed.js";

let app, Application, Opportunity, CommunityPost, CountryGuide;
before(async () => {
  app = await startTestApp();
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: CommunityPost } = await import("../src/models/communityPost.js"));
  ({ default: CountryGuide } = await import("../src/models/countryGuide.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const LIVE = "mongodb+srv://user:pw@cluster0.abcde.mongodb.net/globentra?retryWrites=true";

test("the demo database is next to the live one, never the live one itself", () => {
  assert.equal(demoUri({ MONGODB_URI: LIVE }), "mongodb+srv://user:pw@cluster0.abcde.mongodb.net/globentra-demo?retryWrites=true");
  assert.equal(demoUri({ MONGODB_URI: LIVE, DEMO_MONGODB_URI: "mongodb://127.0.0.1:27017/my-demo" }), "mongodb://127.0.0.1:27017/my-demo");
  assert.throws(() => demoUri({ MONGODB_URI: LIVE, DEMO_MONGODB_URI: "mongodb://127.0.0.1:27017/globentra" }), /must contain "demo"/);
  const liveDemo = "mongodb+srv://user:pw@cluster0.abcde.mongodb.net/globentra-demo";
  assert.throws(() => demoUri({ MONGODB_URI: liveDemo, DEMO_MONGODB_URI: liveDemo }), /is the live database/);
  assert.throws(() => demoUri({}), /Set DEMO_MONGODB_URI/);
});

test("the demo data: fictional and marked so, every application stage, and students can sign in", async () => {
  const summary = await seedDemo({ password: "Demo-Globentra-2026" });
  assert.equal(summary.opportunities, 6);
  assert.equal(summary.guides, 7);

  // Everything is clearly fictional, with reserved example.com addresses.
  for (const o of await Opportunity.find().lean()) {
    assert.match(o.description, /fictional listing/);
    assert.match(o.officialLink, /^https:\/\/example\.com\/demo\//);
  }
  for (const person of Object.values(DEMO_PEOPLE)) assert.match(person.email, /@example\.com$/);

  const statuses = (await Application.find().lean()).map((a) => a.status);
  for (const s of ["planning", "preparing", "submitted", "interview", "offer"]) assert.ok(statuses.includes(s), s);
  assert.equal(await CountryGuide.countDocuments({ isPublished: true }), 7);
  assert.equal(await CommunityPost.countDocuments({ status: "pending" }), 1);

  // A demo student signs in and sees her applications, including the after-offer lists.
  const login = await request(app).post("/api/auth/login").send({ email: "nusrat.jahan@example.com", password: "Demo-Globentra-2026" });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  const auth = `Bearer ${login.body.token}`;
  const apps = await request(app).get("/api/applications").set("Authorization", auth);
  assert.equal(apps.body.applications.length, 3);
  const offer = apps.body.applications.find((a) => a.status === "offer");
  const afterOffer = await request(app).get(`/api/applications/${offer._id}/after-offer`).set("Authorization", auth);
  assert.equal(afterOffer.status, 200);
  assert.ok(afterOffer.body.sections.every((s) => s.source === "country"), "Germany's own lists, from the published guide");

  // The public sees the published listings and community posts.
  assert.equal((await request(app).get("/api/opportunities")).body.total, 6);
  assert.equal((await request(app).get("/api/community")).body.total, 2); // the question and the story
});

test("never fills a database that already has data", async () => {
  await seedDemo({ password: "Demo-Globentra-2026" });
  await assert.rejects(seedDemo({ password: "Demo-Globentra-2026" }), /not empty/);
  await assert.rejects(seedDemo({ password: "short" }), /at least 8/);
});
