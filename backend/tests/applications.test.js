// My Applications tracker: private per user, created from an opportunity or by hand.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Opportunity, Application;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: Application } = await import("../src/models/application.js"));
  await Application.init(); // make sure the "track once" unique index exists before testing it
});
after(stopTestApp);
beforeEach(clearDatabase);

const DAY = 24 * 60 * 60 * 1000;
const makeOpportunity = (overrides = {}) =>
  Opportunity.create({
    title: "DAAD Master Scholarship", type: "scholarship", country: "Germany", organization: "DAAD",
    status: "published", description: "A long enough description for testing.",
    officialLink: "https://www.daad.de/example", deadline: new Date(Date.now() + 20 * DAY),
    requiredDocuments: ["CV", "Statement of purpose", "Two references"],
    ...overrides,
  });
const create = (who, body) => request(app).post("/api/applications").set("Authorization", who.auth).send(body);
const patch = (who, id, body) => request(app).patch(`/api/applications/${id}`).set("Authorization", who.auth).send(body);

test("the tracker needs a login", async () => {
  assert.equal((await request(app).get("/api/applications")).status, 401);
  assert.equal((await request(app).post("/api/applications").send({ title: "X" })).status, 401);
});

test("tracking an opportunity copies its details and turns required documents into a checklist", async () => {
  const a = await createUser();
  const opp = await makeOpportunity();
  const res = await create(a, { opportunityId: String(opp._id) });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const appl = res.body.application;
  assert.equal(appl.title, "DAAD Master Scholarship");
  assert.equal(appl.organization, "DAAD");
  assert.equal(appl.country, "Germany");
  assert.equal(appl.link, "https://www.daad.de/example");
  assert.equal(new Date(appl.deadline).getTime(), opp.deadline.getTime());
  assert.equal(appl.status, "planning");
  assert.deepEqual(appl.checklist.map((c) => c.label), ["CV", "Statement of purpose", "Two references"]);
  assert.equal(appl.user, String(a.user._id));
});

test("an opportunity can be tracked only once per user, and drafts cannot be tracked", async () => {
  const a = await createUser();
  const b = await createUser();
  const opp = await makeOpportunity();
  const draft = await makeOpportunity({ title: "Draft", status: "draft" });

  const first = await create(a, { opportunityId: String(opp._id) });
  const again = await create(a, { opportunityId: String(opp._id) });
  assert.equal(again.status, 409);
  assert.equal(again.body.applicationId, first.body.application._id); // the page can link to it
  assert.equal((await create(b, { opportunityId: String(opp._id) })).status, 201); // others can track it too
  assert.equal((await create(a, { opportunityId: String(draft._id) })).status, 404);
});

test("a custom application needs a title and only accepts safe links", async () => {
  const a = await createUser();
  assert.equal((await create(a, {})).status, 400);
  assert.equal((await create(a, { title: "Uni X", link: "javascript:alert(1)" })).status, 400);
  const ok = await create(a, { title: "University of Tokyo MEXT", country: "Japan", link: "https://example.jp", deadline: "2027-05-31" });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.equal(ok.body.application.opportunity, null);
});

test("the owner cannot be faked through the request body", async () => {
  const a = await createUser();
  const b = await createUser();
  const res = await create(a, { title: "Mine", user: String(b.user._id) });
  assert.equal(res.body.application.user, String(a.user._id));
});

test("updating: status, notes, checklist; 'submitted' stamps today's date once", async () => {
  const a = await createUser();
  const { body } = await create(a, { title: "Chevening" });
  const id = body.application._id;

  const prep = await patch(a, id, { status: "preparing", notes: "Ask Dr. Rahman for a reference", checklist: [{ label: "CV", done: true }, { label: "SOP" }] });
  assert.equal(prep.status, 200, JSON.stringify(prep.body));
  assert.equal(prep.body.application.checklist[1].done, false);
  assert.equal(prep.body.application.submittedAt, null);

  const sent = await patch(a, id, { status: "submitted" });
  assert.ok(sent.body.application.submittedAt);
  const stampedAt = sent.body.application.submittedAt;

  const interview = await patch(a, id, { status: "interview" });
  assert.equal(interview.body.application.submittedAt, stampedAt); // not overwritten later
  assert.equal(interview.body.application.notes, "Ask Dr. Rahman for a reference"); // untouched fields stay

  assert.equal((await patch(a, id, { status: "won-the-lottery" })).status, 400);
  assert.equal((await patch(a, id, {})).status, 400);
});

test("other users can never see, change or delete my applications", async () => {
  const a = await createUser();
  const b = await createUser();
  const { body } = await create(a, { title: "Private plan" });
  const id = body.application._id;

  const list = await request(app).get("/api/applications").set("Authorization", b.auth);
  assert.equal(list.body.total, 0);
  assert.equal((await request(app).get(`/api/applications/${id}`).set("Authorization", b.auth)).status, 404);
  assert.equal((await patch(b, id, { status: "withdrawn" })).status, 404);
  assert.equal((await request(app).delete(`/api/applications/${id}`).set("Authorization", b.auth)).status, 404);

  const mine = await request(app).get(`/api/applications/${id}`).set("Authorization", a.auth);
  assert.equal(mine.body.application.status, "planning");
});

test("the list returns my applications with counts per status, and can filter", async () => {
  const a = await createUser();
  const opp = await makeOpportunity();
  await create(a, { title: "One", status: "planning" });
  await create(a, { title: "Two", status: "submitted" });
  await create(a, { opportunityId: String(opp._id) });

  const all = await request(app).get("/api/applications").set("Authorization", a.auth);
  assert.equal(all.body.total, 3);
  assert.equal(all.body.counts.planning, 2);
  assert.equal(all.body.counts.submitted, 1);
  assert.equal(all.body.counts.offer, 0);

  const byOpp = await request(app).get(`/api/applications?opportunity=${opp._id}`).set("Authorization", a.auth);
  assert.equal(byOpp.body.applications.length, 1);
  const byStatus = await request(app).get("/api/applications?status=submitted").set("Authorization", a.auth);
  assert.deepEqual(byStatus.body.applications.map((x) => x.title), ["Two"]);
  assert.equal((await request(app).get("/api/applications?opportunity=bad").set("Authorization", a.auth)).status, 400);
});

test("deleting an opportunity keeps students' applications but removes the broken link", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  const opp = await makeOpportunity();
  const { body } = await create(a, { opportunityId: String(opp._id) });

  await request(app).delete(`/api/admin/opportunities/${opp._id}`).set("Authorization", admin.auth).expect(200);
  const after = await request(app).get(`/api/applications/${body.application._id}`).set("Authorization", a.auth);
  assert.equal(after.status, 200);
  assert.equal(after.body.application.opportunity, null);
  assert.equal(after.body.application.title, "DAAD Master Scholarship");
});

test("the dashboard summarises my applications", async () => {
  const a = await createUser();
  await create(a, { title: "Soon", status: "preparing", deadline: new Date(Date.now() + 5 * DAY).toISOString(), checklist: [{ label: "CV", done: true }, { label: "SOP" }] });
  await create(a, { title: "Sent", status: "submitted" });
  await create(a, { title: "Won", status: "offer" });

  const { body } = await request(app).get("/api/dashboard").set("Authorization", a.auth);
  assert.equal(body.applications.total, 3);
  assert.equal(body.applications.active, 1);
  assert.equal(body.applications.waiting, 1);
  assert.equal(body.applications.offers, 1);
  assert.equal(body.applications.upcomingDeadlines.length, 1);
  assert.equal(body.applications.upcomingDeadlines[0].checklistDone, 1);
  assert.equal(body.applications.upcomingDeadlines[0].checklistTotal, 2);
});

test("automatic progress: the first ticked checklist item moves Planning to Preparing (only then)", async () => {
  const a = await createUser();
  const { body } = await create(a, { title: "Erasmus Mundus", checklist: [{ label: "CV" }, { label: "SOP" }] });
  const id = body.application._id;
  assert.equal(body.application.status, "planning");

  // Editing notes alone does not move it.
  assert.equal((await patch(a, id, { notes: "Read the FAQ" })).body.autoStatus, null);

  const ticked = await patch(a, id, { checklist: [{ label: "CV", done: true }, { label: "SOP" }] });
  assert.equal(ticked.status, 200);
  assert.equal(ticked.body.application.status, "preparing");
  assert.equal(ticked.body.autoStatus, "preparing"); // the page shows "Moved to Preparing"

  // The student can put it back by hand; later ticks then do not move it again.
  assert.equal((await patch(a, id, { status: "planning" })).body.application.status, "planning");
  const more = await patch(a, id, { checklist: [{ label: "CV", done: true }, { label: "SOP", done: true }] });
  assert.equal(more.body.application.status, "planning");
  assert.equal(more.body.autoStatus, null);

  // A status chosen in the same change always wins.
  const other = await create(a, { title: "Chevening", checklist: [{ label: "CV" }] });
  const chosen = await patch(a, other.body.application._id, { status: "submitted", checklist: [{ label: "CV", done: true }] });
  assert.equal(chosen.body.application.status, "submitted");
  assert.equal(chosen.body.autoStatus, null);
});
