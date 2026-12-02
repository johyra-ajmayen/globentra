// Module 20: saved Explorer searches + alerts when a matching opportunity is published.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let app, Notification, SavedSearch, User, getMockOutbox, clearMockOutbox, describeFilters;
before(async () => {
  app = await startTestApp();
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: SavedSearch } = await import("../src/models/savedSearch.js"));
  ({ default: User } = await import("../src/models/user.js"));
  ({ getMockOutbox, clearMockOutbox } = await import("../src/utils/email.js"));
  ({ describeFilters } = await import("../src/utils/searchAlerts.js"));
  await Notification.init(); // the "alert only once" unique index must exist
});
after(stopTestApp);
beforeEach(async () => {
  await clearDatabase();
  clearMockOutbox();
});

const DAY = 24 * 60 * 60 * 1000;
const inDays = (d) => new Date(Date.now() + d * DAY).toISOString().slice(0, 10);

const as = (who) => ({
  list: () => request(app).get("/api/saved-searches").set("Authorization", who.auth),
  save: (body) => request(app).post("/api/saved-searches").set("Authorization", who.auth).send(body),
  edit: (id, body) => request(app).patch(`/api/saved-searches/${id}`).set("Authorization", who.auth).send(body),
  remove: (id) => request(app).delete(`/api/saved-searches/${id}`).set("Authorization", who.auth),
  notifications: async () => (await request(app).get("/api/notifications").set("Authorization", who.auth)).body.notifications,
});

const germanMasters = { funding: "fully-funded", degree: "master", country: "Germany" };
const opportunityBody = (extra = {}) => ({
  title: "DAAD Master Scholarship", type: "scholarship", country: "Germany",
  description: "A long enough description for testing.", officialLink: "https://example.com/daad",
  degreeLevels: ["master"], fundingType: "fully-funded", deadline: inDays(60), status: "published",
  ...extra,
});
const createOpp = (admin, extra) =>
  request(app).post("/api/admin/opportunities").set("Authorization", admin.auth).send(opportunityBody(extra));
const updateOpp = (admin, id, body) =>
  request(app).put(`/api/admin/opportunities/${id}`).set("Authorization", admin.auth).send(body);

test("saved searches need a login", async () => {
  assert.equal((await request(app).get("/api/saved-searches")).status, 401);
  assert.equal((await request(app).post("/api/saved-searches").send({ filters: germanMasters })).status, 401);
});

test("save, list, rename, pause and delete my own search; a readable name is made for me", async () => {
  const a = await createUser();
  const created = await as(a).save({ filters: { ...germanMasters, ielts: "6.5", ignored: "x" } });
  assert.equal(created.status, 201);
  const search = created.body.search;
  assert.equal(search.name, "Fully funded · Master's · Germany · IELTS 6.5 or less");
  assert.equal(search.alertsEnabled, true);
  assert.equal(search.filters.ielts, 6.5);
  assert.equal(search.filters.ignored, undefined); // unknown filters are dropped

  const listed = (await as(a).list()).body;
  assert.equal(listed.max, 10);
  assert.deepEqual(listed.searches.map((s) => s._id), [search._id]);

  const renamed = await as(a).edit(search._id, { name: "  My dream  ", alertsEnabled: false });
  assert.equal(renamed.status, 200);
  assert.equal(renamed.body.search.name, "My dream");
  assert.equal(renamed.body.search.alertsEnabled, false);

  await as(a).remove(search._id).expect(200);
  assert.equal((await as(a).list()).body.searches.length, 0);
});

test("people cannot see or change each other's searches", async () => {
  const a = await createUser();
  const b = await createUser();
  const { body } = await as(a).save({ filters: germanMasters });
  assert.equal((await as(b).list()).body.searches.length, 0);
  assert.equal((await as(b).edit(body.search._id, { name: "Mine now" })).status, 404);
  assert.equal((await as(b).remove(body.search._id)).status, 404);
  assert.equal((await as(a).list()).body.searches[0].name, body.search.name); // untouched
});

test("bad input is refused", async () => {
  const a = await createUser();
  assert.equal((await as(a).save({ filters: {} })).status, 400); // nothing to search for
  assert.equal((await as(a).save({ filters: { country: "  " } })).status, 400);
  assert.equal((await as(a).save({ filters: { type: "party" } })).status, 400);
  assert.equal((await as(a).save({ filters: { ielts: "6.3" } })).status, 400);
  assert.equal((await as(a).save({ filters: { ielts: "12" } })).status, 400);
  assert.equal((await as(a).save({ filters: { country: { $ne: "x" } } })).status, 400); // no operators
  assert.equal((await as(a).save({ filters: { search: "x".repeat(101) } })).status, 400);
  // An empty IELTS means "no IELTS filter", not 0.
  const ok = await as(a).save({ filters: { country: "Japan", ielts: "" } });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.search.filters.ielts, undefined);

  const id = ok.body.search._id;
  assert.equal((await as(a).edit(id, {})).status, 400);
  assert.equal((await as(a).edit(id, { name: "" })).status, 400);
  assert.equal((await as(a).edit("not-an-id", { name: "x" })).status, 400);
});

test("the same search twice is refused, ignoring capital letters", async () => {
  const a = await createUser();
  await as(a).save({ filters: germanMasters }).expect(201);
  const again = await as(a).save({ filters: { ...germanMasters, country: "germany" } });
  assert.equal(again.status, 409);
  assert.match(again.body.message, /already saved/);
});

test("at most 10 saved searches per person", async () => {
  const a = await createUser();
  for (let i = 0; i < 10; i += 1) await as(a).save({ filters: { search: `topic ${i}` } }).expect(201);
  const eleventh = await as(a).save({ filters: { search: "one more" } });
  assert.equal(eleventh.status, 400);
  assert.match(eleventh.body.message, /up to 10/);
});

test("publishing a matching opportunity alerts the student once, in-app and by email", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  await as(a).save({ filters: germanMasters });
  await as(a).save({ filters: { country: "Germany" } }); // a second matching search: still ONE alert

  const { body } = await createOpp(admin).expect(201);
  const notes = await as(a).notifications();
  assert.equal(notes.length, 1);
  assert.equal(notes[0].type, "opportunity-match");
  assert.equal(notes[0].title, "New match: DAAD Master Scholarship");
  assert.match(notes[0].message, /matches your saved search "Fully funded · Master's · Germany"/);
  assert.equal(notes[0].link, `/opportunities/${body.opportunity._id}`);

  const emails = getMockOutbox().filter((e) => e.to === a.user.email);
  assert.equal(emails.length, 1);
  assert.match(emails[0].subject, /New match: DAAD Master Scholarship/);

  const searches = (await as(a).list()).body.searches;
  assert.ok(searches.some((s) => s.lastMatchedAt)); // "last match" date recorded

  // Unpublish and publish again: no second alert.
  await updateOpp(admin, body.opportunity._id, { status: "draft" }).expect(200);
  await updateOpp(admin, body.opportunity._id, { status: "published" }).expect(200);
  assert.equal((await as(a).notifications()).length, 1);
});

test("no alert for drafts, non-matches, closed deadlines, paused searches or blocked accounts", async () => {
  const admin = await createUser({ role: "admin" });
  const matcher = await createUser();
  const paused = await createUser();
  const blocked = await createUser();
  const other = await createUser();
  await as(matcher).save({ filters: germanMasters });
  const p = await as(paused).save({ filters: germanMasters });
  await as(paused).edit(p.body.search._id, { alertsEnabled: false }).expect(200);
  await as(blocked).save({ filters: germanMasters });
  await User.updateOne({ _id: blocked.user._id }, { isActive: false });
  await as(other).save({ filters: { country: "Canada" } });

  await createOpp(admin, { status: "draft", title: "Draft one" }).expect(201);
  await createOpp(admin, { deadline: inDays(-10), title: "Already closed" }).expect(201);
  await createOpp(admin, { degreeLevels: ["phd"], title: "PhD only" }).expect(201);
  assert.equal(await Notification.countDocuments(), 0);

  await createOpp(admin, { title: "Real match" }).expect(201);
  assert.equal((await as(matcher).notifications()).length, 1);
  assert.equal(await Notification.countDocuments({ user: { $ne: matcher.user._id } }), 0);
});

test("a draft becomes published: alert then, but not for later edits", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  await as(a).save({ filters: { search: "daad" } }); // free-text search, ignoring capital letters

  const { body } = await createOpp(admin, { status: "draft" }).expect(201);
  assert.equal((await as(a).notifications()).length, 0);
  await updateOpp(admin, body.opportunity._id, { status: "published" }).expect(200);
  assert.equal((await as(a).notifications()).length, 1);
  await updateOpp(admin, body.opportunity._id, { fundingDetails: "Monthly stipend" }).expect(200);
  assert.equal((await as(a).notifications()).length, 1);
});

test("students who turned off emails still get the in-app alert", async () => {
  const a = await createUser();
  const admin = await createUser({ role: "admin" });
  await User.updateOne({ _id: a.user._id }, { emailNotifications: false });
  await as(a).save({ filters: germanMasters });
  await createOpp(admin).expect(201);
  assert.equal((await as(a).notifications()).length, 1);
  assert.equal(getMockOutbox().filter((e) => e.to === a.user.email).length, 0);
});

test("deleting my account deletes my saved searches; my data export includes them", async () => {
  const a = await createUser();
  await as(a).save({ filters: germanMasters });
  const exported = await request(app).get("/api/account/export").set("Authorization", a.auth).buffer(true)
    .parse((res, cb) => { let d = ""; res.on("data", (c) => { d += c; }); res.on("end", () => cb(null, d)); });
  const data = JSON.parse(exported.body);
  assert.equal(data.savedSearches.length, 1);
  assert.equal(data.savedSearches[0].user, undefined);

  await request(app).delete("/api/account").set("Authorization", a.auth)
    .send({ password: a.password, confirm: "DELETE" }).expect(200);
  assert.equal(await SavedSearch.countDocuments(), 0);
});

test("search names read naturally", () => {
  assert.equal(describeFilters({ type: "scholarship", country: "Japan" }), "Scholarship · Japan");
  assert.equal(describeFilters({ search: "data science", subject: "Computing" }), 'Computing · "data science"');
  assert.equal(describeFilters({ category: "none" }), "No category");
  assert.ok(describeFilters({ search: "x".repeat(100) }).length <= 80);
});
