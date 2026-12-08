// Phase 2, task 11: deadlines have a time and a time zone. A date-only deadline closes at 23:59 in
// the listing's time zone; students see Bangladesh time; old date-only values are migrated.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import {
  applyDeadlineInput, formatDeadline, resolveDeadline, timeZoneForCountry, zonedParts, zonedToUtc,
} from "../src/utils/timeZones.js";

let app, Opportunity, Application, Notification, migration, sendDeadlineReminders;
before(async () => {
  app = await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  migration = await import("../src/utils/migrateDeadlines.js");
  ({ sendDeadlineReminders } = await import("../src/utils/notify.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);

const iso = (date) => new Date(date).toISOString();
const listing = (title, overrides = {}) =>
  Opportunity.create({
    title, type: "scholarship", country: "Germany", status: "published", description: "A long enough description for testing.",
    officialLink: `https://example.com/${encodeURIComponent(title)}`, ...overrides,
  });

// ---------- the time zone helper ----------

test("a written date and time in a time zone becomes the right moment, also across daylight saving", () => {
  assert.equal(iso(zonedToUtc("2027-03-31", "23:59", "Europe/Berlin")), "2027-03-31T21:59:00.000Z"); // summer time (UTC+2)
  assert.equal(iso(zonedToUtc("2027-01-15", "23:59", "Europe/Berlin")), "2027-01-15T22:59:00.000Z"); // winter time (UTC+1)
  assert.equal(iso(zonedToUtc("2027-11-01", "17:00", "America/New_York")), "2027-11-01T21:00:00.000Z");
  assert.equal(iso(zonedToUtc("2027-03-31", "23:59", "Asia/Dhaka")), "2027-03-31T17:59:00.000Z");
  assert.deepEqual(zonedParts("2027-03-31T21:59:00Z", "Europe/Berlin"), { date: "2027-03-31", time: "23:59" });

  assert.equal(timeZoneForCountry("Germany"), "Europe/Berlin");
  assert.equal(timeZoneForCountry("Türkiye"), "Europe/Istanbul");
  assert.equal(timeZoneForCountry("Europe (multiple countries)"), "Europe/Brussels");
  assert.equal(timeZoneForCountry("Online"), "UTC");

  // Shown in Bangladesh time (UTC+6), in English and Bangla.
  assert.equal(formatDeadline("2027-03-31T21:59:00Z", "en"), "1 Apr 2027, 3:59 am (Bangladesh time)");
  assert.match(formatDeadline("2027-03-31T21:59:00Z", "bn"), /বাংলাদেশ সময়/);
});

test("form input: date only = 23:59; a time and a zone can be chosen; changing only the time keeps the date", () => {
  assert.deepEqual(resolveDeadline({ deadline: "2027-03-31" }, "Europe/Berlin"), { deadline: new Date("2027-03-31T21:59:00Z"), deadlineTimeZone: "Europe/Berlin" });
  assert.equal(iso(resolveDeadline({ deadline: "2027-03-31", deadlineTime: "12:00", deadlineTimeZone: "Asia/Tokyo" }, "Europe/Berlin").deadline), "2027-03-31T03:00:00.000Z");
  assert.deepEqual(resolveDeadline({ deadline: "" }, "Europe/Berlin"), { deadline: null, deadlineTimeZone: "Europe/Berlin" });
  assert.equal(iso(resolveDeadline({ deadline: "2027-03-31T10:00:00Z" }, "Europe/Berlin").deadline), "2027-03-31T10:00:00.000Z");

  const existing = { deadline: new Date("2027-03-31T21:59:00Z"), deadlineTimeZone: "Europe/Berlin" };
  assert.deepEqual(applyDeadlineInput({ deadlineTime: "17:00" }, existing, "UTC"), { deadline: new Date("2027-03-31T15:00:00Z"), deadlineTimeZone: "Europe/Berlin" });
  assert.deepEqual(applyDeadlineInput({ title: "x" }, existing, "UTC"), { title: "x" }); // deadline not touched
});

// ---------- admin form ----------

test("admin: a date-only deadline closes at 23:59 in the country's zone; time, zone and bad input are handled", async () => {
  const admin = await createUser({ role: "admin" });
  const api = (method, url, body) => request(app)[method](url).set("Authorization", admin.auth).send(body);
  const base = { title: "DAAD Scholarship", type: "scholarship", country: "Germany", description: "A long enough description for testing.", officialLink: "https://example.com/daad" };

  const created = await api("post", "/api/admin/opportunities", { ...base, deadline: "2027-03-31" });
  assert.equal(created.status, 201);
  assert.equal(created.body.opportunity.deadline, "2027-03-31T21:59:00.000Z");
  assert.equal(created.body.opportunity.deadlineTimeZone, "Europe/Berlin");
  assert.equal(created.body.opportunity.deadlineTime, undefined); // only used to build the moment
  const id = created.body.opportunity._id;

  const moved = await api("put", `/api/admin/opportunities/${id}`, { deadlineTime: "12:00" });
  assert.equal(moved.body.opportunity.deadline, "2027-03-31T10:00:00.000Z"); // same date, noon Berlin time

  const tokyo = await api("put", `/api/admin/opportunities/${id}`, { deadline: "2027-04-15", deadlineTime: "17:00", deadlineTimeZone: "Asia/Tokyo" });
  assert.equal(tokyo.body.opportunity.deadline, "2027-04-15T08:00:00.000Z");
  assert.equal(tokyo.body.opportunity.deadlineTimeZone, "Asia/Tokyo");

  assert.match((await api("put", `/api/admin/opportunities/${id}`, { deadlineTimeZone: "Mars/Olympus" })).body.message, /valid time zone/);
  assert.match((await api("put", `/api/admin/opportunities/${id}`, { deadline: "2027-02-31" })).body.message, /valid date/);
  assert.match((await api("put", `/api/admin/opportunities/${id}`, { deadline: "2027-02-01", deadlineTime: "25:00" })).body.message, /23:59/);

  const cleared = await api("put", `/api/admin/opportunities/${id}`, { deadline: null });
  assert.equal(cleared.body.opportunity.deadline, null);
});

test("closing is exact: open until the moment itself, closed a minute after", async () => {
  const opp = await listing("Exact", { deadline: new Date(Date.now() + 60 * 60 * 1000), deadlineTimeZone: "Europe/Berlin" });
  assert.equal(opp.deadlineState, "closing-soon");
  const closed = await listing("Closed", { deadline: new Date(Date.now() - 60 * 1000), deadlineTimeZone: "Europe/Berlin" });
  assert.equal(closed.deadlineState, "expired");
});

// ---------- student tracker ----------

test("tracking copies the listing's moment and zone; a student's own entry defaults to the country's zone or Bangladesh", async () => {
  const student = await createUser();
  const api = (method, url, body) => request(app)[method](url).set("Authorization", student.auth).send(body);
  const opp = await listing("DAAD", { deadline: new Date("2027-03-31T21:59:00Z"), deadlineTimeZone: "Europe/Berlin" });

  const tracked = await api("post", "/api/applications", { opportunityId: String(opp._id) });
  assert.equal(tracked.body.application.deadline, "2027-03-31T21:59:00.000Z");
  assert.equal(tracked.body.application.deadlineTimeZone, "Europe/Berlin");

  const own = await api("post", "/api/applications", { title: "Local programme", deadline: "2027-05-10" });
  assert.equal(own.body.application.deadlineTimeZone, "Asia/Dhaka");
  assert.equal(own.body.application.deadline, "2027-05-10T17:59:00.000Z"); // 23:59 Bangladesh time

  const japan = await api("post", "/api/applications", { title: "MEXT", country: "Japan", deadline: "2027-05-10", deadlineTime: "12:00" });
  assert.equal(japan.body.application.deadline, "2027-05-10T03:00:00.000Z");

  const edited = await api("patch", `/api/applications/${own.body.application._id}`, { deadlineTime: "09:30" });
  assert.equal(edited.body.application.deadline, "2027-05-10T03:30:00.000Z"); // same date, 09:30 Bangladesh time
});

test("reminders give the deadline in Bangladesh time", async () => {
  const { user } = await createUser();
  const deadline = new Date("2027-03-31T21:59:00Z"); // 23:59 Berlin = 03:59 next day in Dhaka
  await Application.create({ user: user._id, title: "DAAD", status: "preparing", deadline, deadlineTimeZone: "Europe/Berlin" });
  await sendDeadlineReminders(new Date(deadline.getTime() - 5 * 60 * 60 * 1000));
  const [note] = await Notification.find({ user: user._id }).lean();
  assert.match(note.message, /1 Apr 2027, 3:59 am \(Bangladesh time\)/);
});

// ---------- migrating old date-only deadlines ----------

test("migration: old date-only deadlines become 23:59 in the right zone; twice is safe; it can be undone", async () => {
  const oldDay = new Date("2027-03-31T00:00:00Z"); // how a date-only deadline was saved before
  const germany = await listing("Germany listing", { deadline: oldDay });
  const japan = await listing("Japan listing", { country: "Japan", deadline: oldDay });
  const online = await listing("Online course", { country: "Online", deadline: oldDay });
  const already = await listing("Already has a zone", { deadline: new Date("2027-03-31T10:00:00Z"), deadlineTimeZone: "Asia/Tokyo" });
  const rolling = await listing("Rolling");
  // The Mongoose default fills the new field on create; old records simply do not have it.
  await Opportunity.collection.updateMany({ _id: { $in: [germany._id, japan._id, online._id, rolling._id] } }, { $unset: { deadlineTimeZone: "" } });

  const { user } = await createUser();
  const linked = await Application.create({ user: user._id, opportunity: germany._id, title: "Linked", deadline: oldDay });
  const own = await Application.create({ user: user._id, title: "Own entry", deadline: oldDay });
  const ownJapan = await Application.create({ user: user._id, title: "Own Japan", country: "Japan", deadline: oldDay });
  await Application.collection.updateMany({}, { $unset: { deadlineTimeZone: "" } });

  const plan = await migration.planDeadlineMigration();
  assert.equal(plan.length, 6); // 3 listings + 3 applications (not the zoned one, not the rolling one)
  const log = await migration.applyDeadlineMigration(plan);
  assert.ok(log.every((e) => e.status === "migrated"));

  const after = async (Model, doc) => Model.findById(doc._id).lean();
  assert.deepEqual([iso((await after(Opportunity, germany)).deadline), (await after(Opportunity, germany)).deadlineTimeZone], ["2027-03-31T21:59:00.000Z", "Europe/Berlin"]);
  assert.equal(iso((await after(Opportunity, japan)).deadline), "2027-03-31T14:59:00.000Z");
  assert.equal(iso((await after(Opportunity, online)).deadline), "2027-03-31T23:59:00.000Z");
  assert.equal(iso((await after(Opportunity, already)).deadline), "2027-03-31T10:00:00.000Z"); // untouched
  assert.equal((await after(Application, linked)).deadlineTimeZone, "Europe/Berlin");
  assert.deepEqual([iso((await after(Application, own)).deadline), (await after(Application, own)).deadlineTimeZone], ["2027-03-31T17:59:00.000Z", "Asia/Dhaka"]);
  assert.equal((await after(Application, ownJapan)).deadlineTimeZone, "Asia/Tokyo");

  assert.equal((await migration.planDeadlineMigration()).length, 0); // running it again finds nothing

  assert.equal(await migration.rollbackDeadlineMigration(log), 6);
  const back = await after(Opportunity, germany);
  assert.deepEqual([iso(back.deadline), back.deadlineTimeZone], ["2027-03-31T00:00:00.000Z", ""]);
});
