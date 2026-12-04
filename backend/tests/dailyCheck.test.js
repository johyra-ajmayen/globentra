// Feature 3: the daily check (official links + archiving expired listings). The link checker is
// FAKED here (no network): each test decides what every link "returns".
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

let Opportunity, Notification, AuditLog, JobRun, linkChecker, daily, realCheck;
const DAY = 24 * 60 * 60 * 1000;
let answers, visited;

before(async () => {
  await startTestApp();
  ({ default: Opportunity } = await import("../src/models/opportunity.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  ({ default: AuditLog } = await import("../src/models/auditLog.js"));
  ({ default: JobRun } = await import("../src/models/jobRun.js"));
  ({ linkChecker } = await import("../src/utils/linkCheck.js"));
  daily = await import("../src/utils/dailyCheck.js");
  realCheck = linkChecker.check;
  await JobRun.init(); // the "once a day" unique index must exist
});
after(async () => {
  linkChecker.check = realCheck;
  await stopTestApp();
});
beforeEach(async () => {
  await clearDatabase();
  answers = {};
  visited = [];
  linkChecker.check = async (url) => { visited.push(url); return { status: answers[url] || "ok", httpStatus: answers[url] === "broken" ? 404 : 200, finalUrl: url, note: "", checkedAt: new Date() }; };
});
afterEach(() => { delete process.env.AUTO_ARCHIVE_AFTER_DAYS; delete process.env.AUTO_LINK_CHECKS; });

const make = (title, overrides = {}) => Opportunity.create({
  title, type: "scholarship", country: "Germany", status: "published", fundingType: "fully-funded",
  degreeLevels: ["master"], description: "A long enough description for testing.", organization: "DAAD",
  officialLink: `https://example.com/${encodeURIComponent(title)}`, deadline: new Date(Date.now() + 30 * DAY), ...overrides,
});
const status = async (o) => (await Opportunity.findById(o._id).lean()).status;

test("listings whose deadline passed more than 30 days ago are archived; nothing else is", async () => {
  const old = await make("Long expired", { deadline: new Date(Date.now() - 40 * DAY) });
  const recent = await make("Just expired", { deadline: new Date(Date.now() - 5 * DAY) });
  const rolling = await make("Rolling", { deadline: null });
  const draft = await make("Old draft", { status: "draft", deadline: new Date(Date.now() - 90 * DAY) });
  const open = await make("Open");
  const archived = await daily.archiveExpired();
  assert.deepEqual(archived.map((o) => o.title), ["Long expired"]);
  assert.equal(await status(old), "archived");
  for (const o of [recent, rolling, open]) assert.equal(await status(o), "published");
  assert.equal(await status(draft), "draft");
  const entry = await AuditLog.findOne({ action: "opportunity.auto-archive" }).lean();
  assert.equal(entry.actor, null);
  assert.equal(entry.actorName, "Automatic daily check");
  assert.match(entry.summary, /Long expired/);

  process.env.AUTO_ARCHIVE_AFTER_DAYS = "0"; // turned off
  await make("Also expired", { deadline: new Date(Date.now() - 400 * DAY) });
  assert.deepEqual(await daily.archiveExpired(), []);
});

test("links not checked in a week are checked; only NEWLY broken ones count", async () => {
  const fresh = await make("Checked yesterday");
  await Opportunity.updateOne({ _id: fresh._id }, { $set: { linkCheck: { status: "ok", checkedAt: new Date(Date.now() - DAY) } } });
  const stillBroken = await make("Already broken");
  await Opportunity.updateOne({ _id: stillBroken._id }, { $set: { linkCheck: { status: "broken", checkedAt: new Date(Date.now() - 8 * DAY) } } });
  const newly = await make("Newly broken");
  await make("Never checked");
  await make("A draft", { status: "draft" });
  answers[stillBroken.officialLink] = "broken";
  answers[newly.officialLink] = "broken";

  const before = (await Opportunity.findById(newly._id).lean()).updatedAt;
  const result = await daily.checkDueLinks();
  assert.equal(result.checked, 3); // already-broken (8 days), newly broken, never checked
  assert.deepEqual(result.newlyBroken.map((o) => o.title), ["Newly broken"]);
  assert.equal(visited.includes(fresh.officialLink), false);
  const saved = await Opportunity.findById(newly._id).select("+linkCheck").lean();
  assert.equal(saved.linkCheck.status, "broken");
  assert.equal(saved.updatedAt.getTime(), before.getTime()); // checking is not editing

  process.env.AUTO_LINK_CHECKS = "off";
  assert.deepEqual(await daily.checkDueLinks(), { checked: 0, newlyBroken: [] });
});

test("the daily check runs once a day and tells admins only when something needs them", async () => {
  const admin = await createUser({ role: "admin" });
  const student = await createUser();
  const broken = await make("Broken link");
  answers[broken.officialLink] = "broken";
  await make("Expired", { deadline: new Date(Date.now() - 60 * DAY) });

  const first = await daily.runDailyCheck();
  assert.deepEqual(first, { archived: 1, checked: 2, newlyBroken: 1 });
  const notes = await Notification.find({ type: "maintenance" }).lean();
  assert.equal(notes.length, 1); // the admin only, not the student
  assert.equal(String(notes[0].user), String(admin.user._id));
  assert.match(notes[0].title, /1 official link\(s\) newly broken, 1 expired listing\(s\) archived/);
  assert.equal(notes[0].link, "/admin/opportunities?link=problems");
  assert.equal(await Notification.countDocuments({ user: student.user._id }), 0);

  // Again the same day (e.g. after a restart): nothing runs.
  assert.equal(await daily.runDailyCheck(), null);
  // A day later it runs again; nothing new -> no notification.
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const second = await daily.runDailyCheck(tomorrow);
  assert.equal(second.newlyBroken, 0);
  assert.equal(second.archived, 0);
  assert.equal(await Notification.countDocuments({ type: "maintenance" }), 1);
});

test("two copies of the server cannot run it twice at the same moment", async () => {
  await make("Some listing");
  const runs = await Promise.all([daily.runDailyCheck(), daily.runDailyCheck(), daily.runDailyCheck()]);
  assert.equal(runs.filter(Boolean).length, 1);
});
