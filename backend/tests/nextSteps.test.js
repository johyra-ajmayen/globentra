// Phase 1, task 7: "Your next steps" on My Dashboard - the 2-3 most urgent things to do now.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { nextSteps, daysLeft } from "../src/utils/nextSteps.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date("2027-03-10T09:00:00Z");
const inDays = (days, from = NOW) => new Date(from.getTime() + days * DAY);
const keys = (steps) => steps.map((s) => s.key);

test("days left counts to the exact deadline moment (task 11)", () => {
  assert.equal(daysLeft(inDays(3), NOW), 3);
  assert.equal(daysLeft(new Date(NOW.getTime() + 60 * 60 * 1000), NOW), 1); // less than a day: the last day
  assert.equal(daysLeft(new Date(NOW.getTime() - 60 * 60 * 1000), NOW), 0); // an hour ago: closed
  assert.equal(daysLeft(inDays(-2), NOW), -2);
});

test("a question from the team comes first, then close deadlines, then payment", () => {
  const steps = nextSteps({
    now: NOW,
    needsReply: [{ title: "My SOP" }, { title: "My CV" }],
    awaitingPayment: 1,
    applications: [
      { title: "Far away", deadline: inDays(40), checklistDone: 0, checklistTotal: 2 },
      { title: "In 12 days", deadline: inDays(12), checklistDone: 2, checklistTotal: 2 },
      { title: "In 5 days", deadline: inDays(5), checklistDone: 1, checklistTotal: 3 },
    ],
    saved: [{ _id: "s1", title: "Saved, 3 days", deadline: inDays(3) }],
    savedCount: 1, trackedCount: 3,
  });
  assert.deepEqual(keys(steps), ["reply", "start", "finish"]); // only the top 3
  assert.deepEqual(steps[0], { key: "reply", count: 2, title: "My SOP", to: "/document-studio?tab=requests" });
  assert.equal(steps[1].to, "/opportunities/s1");
  assert.deepEqual({ done: steps[2].done, total: steps[2].total, title: steps[2].title }, { done: 1, total: 3, title: "In 5 days" });

  // Without the question and the saved one: payment beats a deadline 12 days away.
  const later = nextSteps({
    now: NOW, awaitingPayment: 2, savedCount: 1, trackedCount: 3,
    applications: [{ title: "In 12 days", deadline: inDays(12), checklistDone: 2, checklistTotal: 2 }],
  });
  assert.deepEqual(keys(later), ["pay", "submit"]);
  assert.equal(later[0].count, 2);
});

test("already tracked, closed or far-off items are not next steps", () => {
  const steps = nextSteps({
    now: NOW, savedCount: 3, trackedCount: 1, trackedIds: ["s1"],
    saved: [
      { _id: "s1", title: "Already tracked", deadline: inDays(2) },
      { _id: "s2", title: "Closed", deadline: inDays(-3) },
      { _id: "s3", title: "In 30 days", deadline: inDays(30) },
    ],
    applications: [{ title: "No deadline", deadline: null, checklistDone: 0, checklistTotal: 1 }],
  });
  assert.deepEqual(steps, []); // nothing to do: the website says "all caught up"
});

test("nothing urgent: find and save opportunities, or start tracking one", () => {
  assert.deepEqual(nextSteps({ now: NOW }), [{ key: "save", to: "/recommendations" }]);
  assert.deepEqual(nextSteps({ now: NOW, savedCount: 2 }), [{ key: "track", to: "/saved" }]);
});

// ---- through the dashboard API, with the user's own data only ----
let app, Opportunity, SavedOpportunity, Application, DocumentRequest;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: SavedOpportunity } = await import("../src/models/savedOpportunity.js"));
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: DocumentRequest } = await import("../src/models/documentRequest.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

test("the dashboard sends my next steps, built from my data and nobody else's", async () => {
  const me = await createUser();
  const other = await createUser();
  const soon = new Date(Date.now() + 4 * DAY);
  const opp = await Opportunity.create({
    title: "Closes in 4 days", type: "scholarship", country: "Germany", status: "published", deadline: soon,
    description: "A long enough description for testing.", officialLink: "https://example.com",
  });
  await SavedOpportunity.create({ user: me.user._id, opportunity: opp._id });
  await Application.create({ user: me.user._id, title: "TU Munich", deadline: soon, checklist: [{ label: "CV", done: true }, { label: "SOP" }] });
  await DocumentRequest.create({ user: other.user._id, serviceType: "check", title: "Not mine", status: "needs-info" });

  const res = await request(app).get("/api/dashboard").set("Authorization", me.auth);
  assert.equal(res.status, 200);
  assert.deepEqual(keys(res.body.nextSteps), ["finish", "start"]);
  assert.equal(res.body.nextSteps[0].title, "TU Munich");
  assert.equal(res.body.nextSteps[1].to, `/opportunities/${opp._id}`);

  const theirs = await request(app).get("/api/dashboard").set("Authorization", other.auth);
  assert.deepEqual(keys(theirs.body.nextSteps), ["reply", "save"]);
});
