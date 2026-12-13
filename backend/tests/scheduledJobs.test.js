// Phase 0, task 4: the scheduled jobs in one place, started by `npm run jobs`, by the free
// scheduler (POST /api/jobs/run with JOBS_SECRET), or by the server's own timer.
import { test, before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";

const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const SECRET = "test-jobs-secret-0123456789abcdefghijklmnop";
let app, Application, Notification, JobRun, runScheduledJobs, sendDeadlineReminders;

before(async () => {
  process.env.AUTO_LINK_CHECKS = "off"; // no network in tests
  app = await startTestApp();
  ({ default: Application } = await import("../src/models/application.js"));
  ({ default: Notification } = await import("../src/models/notification.js"));
  await Notification.init(); // the "each reminder once" unique index must exist before the first test
  ({ default: JobRun } = await import("../src/models/jobRun.js"));
  ({ runScheduledJobs } = await import("../src/jobs/scheduledJobs.js"));
  ({ sendDeadlineReminders } = await import("../src/utils/notify.js"));
});
after(stopTestApp);
beforeEach(clearDatabase);
afterEach(() => { delete process.env.JOBS_SECRET; });

const reminders = async (user) => (await Notification.find({ user: user._id, type: "application-deadline" }).sort({ createdAt: 1 }).lean()).map((n) => n.title);
const track = (user, deadline, title = "DAAD") => Application.create({ user: user._id, title, status: "preparing", deadline });

test("the scheduler's address: off without JOBS_SECRET, refuses a wrong key, runs with the right one", async () => {
  const run = (key) => request(app).post("/api/jobs/run").set("Authorization", `Bearer ${key}`);
  assert.equal((await run(SECRET)).status, 404); // no JOBS_SECRET set: the address does not exist

  process.env.JOBS_SECRET = SECRET;
  assert.equal((await request(app).post("/api/jobs/run")).status, 401);
  assert.equal((await run("wrong-key")).status, 401);

  const { user } = await createUser();
  await track(user, new Date(Date.now() + 12 * HOUR));
  const ok = await run(SECRET);
  assert.equal(ok.status, 200);
  assert.equal(ok.body.result.remindersSent, 1);
  assert.equal(typeof ok.body.result.dailyCheck, "object");
  assert.ok(!JSON.stringify(ok.body).includes(user.email)); // counts only

  // Safe to call again at once: nothing is sent twice, and the daily check waits 23 hours.
  const again = await run(SECRET);
  assert.equal(again.body.result.remindersSent, 0);
  assert.equal(again.body.result.dailyCheck, null);
  assert.ok((await JobRun.findOne({ name: "scheduled-jobs" })).lastRunAt);
});

test("reminders catch up after missed runs, and each is sent once", async () => {
  const { user } = await createUser();
  const deadline = new Date(Date.UTC(2027, 2, 15, 12));
  await track(user, deadline);
  const at = (ms) => sendDeadlineReminders(new Date(deadline.getTime() - ms));

  await at(6 * DAY);   // a week before: "in about a week"
  await at(5 * DAY);   // nothing new
  // ... the server slept for almost 5 days (no runs): the 3-day and 1-day steps were missed ...
  await at(2 * HOUR);  // the first run afterwards still sends the last call
  await at(1 * HOUR);  // nothing new
  assert.deepEqual(await reminders(user), ["Deadline in about a week: DAAD", "Deadline today, in a few hours: DAAD"]);
});

test("a deadline 25 hours away is not called 'in about a week'; a passed one gets no reminder", async () => {
  const { user } = await createUser();
  const deadline = new Date(Date.UTC(2027, 2, 15, 12));
  await track(user, deadline);
  await sendDeadlineReminders(new Date(deadline.getTime() - 25 * HOUR));
  assert.deepEqual(await reminders(user), ["Deadline tomorrow: DAAD"]);
  await sendDeadlineReminders(new Date(deadline.getTime() - 23 * HOUR)); // sent once only
  assert.deepEqual(await reminders(user), ["Deadline tomorrow: DAAD"]);

  const late = await createUser();
  await track(late.user, deadline, "LATE");
  await sendDeadlineReminders(new Date(deadline.getTime() + HOUR)); // the exact moment has passed
  assert.deepEqual(await reminders(late.user), []);
});

test("runs at least every 48 hours never skip a last-48-hours reminder, whatever the timing", async () => {
  const { user } = await createUser();
  const deadline = new Date(Date.UTC(2027, 2, 15, 12));
  for (let phase = 0; phase < 48; phase += 5) {
    await Notification.deleteMany({});
    await Application.deleteMany({});
    await track(user, deadline, `P${phase}`);
    for (let t = -72 * HOUR + phase * HOUR; t < 72 * HOUR; t += 48 * HOUR) {
      await sendDeadlineReminders(new Date(deadline.getTime() + t));
    }
    // One of the last-48-hours reminders ("in 2 days", "tomorrow" or "today") always arrives.
    const last = [`Deadline in 2 days: P${phase}`, `Deadline tomorrow: P${phase}`, `Deadline today, in a few hours: P${phase}`];
    assert.ok((await reminders(user)).some((title) => last.includes(title)), `phase ${phase}h`);
  }
});

test("a failed job is reported (and makes `npm run jobs` exit with an error)", async () => {
  const { describeJobResult, hadFailure } = await import("../src/jobs/scheduledJobs.js");
  const good = { startedAt: "x", unusedUploadsRemoved: 0, remindersSent: 2, dailyCheck: null };
  assert.equal(hadFailure(good), false);
  assert.match(describeJobResult(good), /2 reminder\(s\) sent, 0 unused upload\(s\) removed, daily check already done/);
  const bad = { ...good, remindersSent: { error: "database down" } };
  assert.equal(hadFailure(bad), true);
  assert.match(describeJobResult(bad), /FAILED reminder/);
  // Phase 5: consultation reminders are part of the run, and of the summary line.
  assert.match(describeJobResult({ ...good, consultationReminders: 1 }), /daily check already done in the last 23 hours, 1 consultation reminder\(s\)$/);
  assert.equal(hadFailure({ ...good, consultationReminders: { error: "x" } }), true);
});

test("JOBS_SECRET must be long", async () => {
  const { validateEnv } = await import("../src/config/env.js");
  process.env.MONGODB_URI = "mongodb://127.0.0.1:1/x";
  process.env.JOBS_SECRET = "short";
  assert.throws(() => validateEnv(), /JOBS_SECRET must be at least 32 characters/);
  process.env.JOBS_SECRET = SECRET;
  assert.doesNotThrow(() => validateEnv());
  delete process.env.MONGODB_URI;
});

test("`npm run jobs` runs everything once against the database and exits", async () => {
  const { execFile } = await import("node:child_process");
  const mongoose = (await import("mongoose")).default;
  const { user } = await createUser();
  await track(user, new Date(Date.now() + 12 * HOUR));
  const { host, port, name } = mongoose.connection;
  assert.equal(host, "127.0.0.1"); // only ever the in-memory test database
  const env = {
    PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
    DOTENV_CONFIG_PATH: "does-not-exist.env", // never load the real backend/.env here
    MONGODB_URI: `mongodb://127.0.0.1:${port}/${name}`,
    JWT_SECRET: "x".repeat(40), JWT_EXPIRES_IN: "1h", CLIENT_URL: "http://localhost:5173",
    AUTO_LINK_CHECKS: "off", UPLOADS_DIR: process.env.UPLOADS_DIR, PRIVATE_UPLOADS_DIR: process.env.PRIVATE_UPLOADS_DIR,
  };
  const out = await new Promise((resolve, reject) => {
    execFile(process.execPath, ["src/jobs.js"], { env, timeout: 60000 }, (error, stdout, stderr) =>
      error ? reject(new Error(`${error.message}\n${stdout}\n${stderr}`)) : resolve(stdout));
  });
  assert.match(out, /Scheduled jobs: 1 reminder\(s\) sent/);
  assert.deepEqual(await reminders(user), ["Deadline today, in a few hours: DAAD"]);
});
