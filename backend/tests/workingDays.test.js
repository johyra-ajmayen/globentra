// The business calendar for the "reply within 2 working days" target: Sunday to Thursday in
// Bangladesh time, minus the built-in fixed-date holidays and the holidays an admin adds.
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { startTestApp, stopTestApp, clearDatabase, createUser } from "./helpers.js";
import { dhakaDay, isWorkingDay, overdueCutoff, replyDueAt } from "../src/utils/workingDays.js";

const dhaka = (text) => new Date(`${text}+06:00`);
const dueDay = (sent, holidays) => dhakaDay(replyDueAt(dhaka(sent), holidays));

test("weekly days off are Friday and Saturday; fixed national holidays are not working days", () => {
  assert.equal(isWorkingDay("2027-01-03"), true);  // Sunday
  assert.equal(isWorkingDay("2027-01-07"), true);  // Thursday
  assert.equal(isWorkingDay("2027-01-08"), false); // Friday
  assert.equal(isWorkingDay("2027-01-09"), false); // Saturday
  assert.equal(isWorkingDay("2026-12-16"), false); // Victory Day (a Wednesday)
  assert.equal(isWorkingDay("2027-03-10", new Set(["2027-03-10"])), false); // added by an admin
});

test("a reply is due at the end of the 2nd working day after the day the enquiry arrived", () => {
  assert.equal(dueDay("2027-01-03T09:00:00"), "2027-01-05"); // Sunday -> Tuesday
  assert.equal(dueDay("2027-01-07T16:00:00"), "2027-01-11"); // Thursday -> Monday
  assert.equal(dueDay("2027-01-08T11:00:00"), "2027-01-11"); // Friday -> Monday
  assert.equal(dueDay("2026-12-14T09:00:00"), "2026-12-17"); // Victory Day (Wed 16th) is skipped
  assert.equal(dueDay("2027-03-08T09:00:00", new Set(["2027-03-09", "2027-03-10"])), "2027-03-14"); // two holidays added
  // Late at night in Dhaka is already the next day in Bangladesh (UTC+6).
  assert.equal(dueDay("2027-01-06T23:30:00"), "2027-01-10"); // Wednesday night -> Sunday
  assert.equal(replyDueAt(dhaka("2027-01-03T09:00:00")).toISOString(), "2027-01-05T17:59:59.999Z"); // 23:59:59 Dhaka
});

test("the overdue cut-off agrees with the due time for every hour of two weeks", () => {
  const holidays = new Set(["2027-01-12"]);
  const start = dhaka("2027-01-01T00:00:00").getTime();
  const now = dhaka("2027-01-14T12:00:00");
  const cutoff = overdueCutoff(now, holidays).getTime();
  for (let t = start; t < now.getTime(); t += 60 * 60 * 1000) {
    const overdue = replyDueAt(new Date(t), holidays).getTime() < now.getTime();
    assert.equal(t < cutoff, overdue, new Date(t).toISOString());
  }
});

let app;
before(async () => { app = await startTestApp(); });
after(stopTestApp);
beforeEach(clearDatabase);

test("admins keep the holiday list in Site & contact info; bad dates are refused", async () => {
  const admin = await createUser({ role: "admin" });
  const put = (body) => request(app).put("/api/admin/site-info").set("Authorization", admin.auth).send(body);
  const saved = await put({ holidays: [{ date: "2027-03-11", name: "Eid-ul-Fitr" }, { date: "2027-03-10", name: "Eid-ul-Fitr (eve)" }] });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.deepEqual(saved.body.holidays.map((h) => h.date), ["2027-03-10", "2027-03-11"]); // sorted
  assert.deepEqual(saved.body.calendar.weeklyDaysOff, [5, 6]);
  assert.ok(saved.body.calendar.fixedHolidays.some((h) => h.name === "Victory Day"));

  // Saving without the list (an older page) keeps it.
  await put({ officeHours: "Sun–Thu, 10am–6pm" });
  const got = await request(app).get("/api/admin/site-info").set("Authorization", admin.auth);
  assert.equal(got.body.holidays.length, 2);
  // The public contact details never include the calendar.
  assert.equal((await request(app).get("/api/site-info")).body.holidays, undefined);

  assert.equal((await put({ holidays: [{ date: "11/03/2027", name: "x" }] })).status, 400);
  assert.equal((await put({ holidays: [{ date: "2027-02-30x", name: "x" }] })).status, 400);
  assert.equal((await put({ holidays: [{ date: "2027-03-11", name: "x", extra: 1 }] })).status, 400);
  const student = await createUser();
  assert.equal((await request(app).put("/api/admin/site-info").set("Authorization", student.auth).send({ holidays: [] })).status, 403);
});
