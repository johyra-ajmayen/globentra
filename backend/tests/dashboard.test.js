// "My Dashboard": real numbers, only the logged-in user's own data.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, SavedOpportunity, DocumentRequest;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: SavedOpportunity } = await import("../src/models/savedOpportunity.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days) => new Date(Date.now() + days * DAY);
const makeOpportunity = (title, overrides = {}) =>
  Opportunity.create({
    title, type: "scholarship", country: "Germany", status: "published",
    description: "A long enough description for testing.", officialLink: "https://example.com",
    ...overrides,
  });
const save = (who, opp) => SavedOpportunity.create({ user: who.user._id, opportunity: opp._id });
const makeRequest = (who, status, extra = {}) =>
  DocumentRequest.create({ user: who.user._id, serviceType: "check", title: `${status} request`, status, ...extra });
const getDashboard = (who) => request(app).get("/api/dashboard").set("Authorization", who.auth);

test("the dashboard needs a login", async () => {
  assert.equal((await request(app).get("/api/dashboard")).status, 401);
});

test("a brand-new user gets an empty but complete dashboard", async () => {
  const a = await createUser();
  const res = await getDashboard(a);
  assert.equal(res.status, 200);
  assert.equal(res.body.saved.count, 0);
  assert.deepEqual(res.body.saved.upcomingDeadlines, []);
  assert.equal(res.body.requests.total, 0);
  assert.deepEqual(res.body.requests.needsReply, []);
  assert.deepEqual(res.body.requests.recent, []);
});

test("saved deadlines: only my published items with a deadline in the next 60 days, nearest first", async () => {
  const a = await createUser();
  const later = await makeOpportunity("In 40 days", { deadline: inDays(40) });
  const soon = await makeOpportunity("In 5 days", { deadline: inDays(5) });
  const past = await makeOpportunity("Already closed", { deadline: inDays(-3) });
  // A deadline is an exact moment (task 11): one an hour ago has closed, one in an hour is open.
  const today = await makeOpportunity("Closes in an hour", { deadline: new Date(Date.now() + 60 * 60 * 1000) });
  const justClosed = await makeOpportunity("Closed an hour ago", { deadline: new Date(Date.now() - 60 * 60 * 1000) });
  const far = await makeOpportunity("In 200 days", { deadline: inDays(200) });
  const noDeadline = await makeOpportunity("Rolling");
  const draft = await makeOpportunity("Draft", { status: "draft", deadline: inDays(10) });
  for (const opp of [later, soon, past, today, justClosed, far, noDeadline, draft]) await save(a, opp);

  const res = await getDashboard(a);
  assert.deepEqual(res.body.saved.upcomingDeadlines.map((o) => o.title), ["Closes in an hour", "In 5 days", "In 40 days"]);
  assert.equal(res.body.saved.count, 7); // the draft is not counted
});

test("request counts, items waiting for my reply, and ready files", async () => {
  const a = await createUser();
  await makeRequest(a, "pending");
  await makeRequest(a, "in-review");
  await makeRequest(a, "needs-info");
  await makeRequest(a, "completed", { correctedFile: { fileUrl: "/private/x.pdf", fileName: "x.pdf" } });
  await makeRequest(a, "completed");

  const { body } = await getDashboard(a);
  assert.equal(body.requests.total, 5);
  assert.equal(body.requests.pending, 1);
  assert.equal(body.requests.inReview, 1);
  assert.equal(body.requests.needsInfo, 1);
  assert.equal(body.requests.completed, 2);
  assert.equal(body.requests.readyFiles, 1);
  assert.deepEqual(body.requests.needsReply.map((r) => r.title), ["needs-info request"]);
  assert.equal(body.requests.recent.length, 5);
  // Private file paths are never sent to the dashboard, only whether a returned file exists.
  assert.equal(body.requests.recent.some((r) => r.userFile || r.correctedFile), false);
  assert.equal(body.requests.recent.filter((r) => r.hasReturnedFile).length, 1);
});

test("another user's saved items and requests never appear", async () => {
  const a = await createUser();
  const b = await createUser();
  const opp = await makeOpportunity("B's pick", { deadline: inDays(7) });
  await save(b, opp);
  await makeRequest(b, "needs-info");

  const { body } = await getDashboard(a);
  assert.equal(body.saved.count, 0);
  assert.equal(body.requests.total, 0);
  assert.deepEqual(body.requests.needsReply, []);
  // B's pick is still suggested to A as "closing soon", because A has not saved it.
  assert.deepEqual(body.closingSoon.map((o) => o.title), ["B's pick"]);
});

test("closing soon skips what I already saved, drafts, and far-away deadlines", async () => {
  const a = await createUser();
  const mine = await makeOpportunity("Already saved", { deadline: inDays(3) });
  await save(a, mine);
  await makeOpportunity("Closing in 10 days", { deadline: inDays(10) });
  await makeOpportunity("Draft closing", { status: "draft", deadline: inDays(2) });
  await makeOpportunity("Closing in 90 days", { deadline: inDays(90) });

  const { body } = await getDashboard(a);
  assert.deepEqual(body.closingSoon.map((o) => o.title), ["Closing in 10 days"]);
});
