import SiteInfo from "../models/siteInfo.js";

// GLOBENTRA's business calendar for the "reply within 2 working days" target.
// Working days are Sunday to Thursday in Bangladesh time (Friday and Saturday are the weekly days
// off), except public holidays. The fixed-date national holidays below are built in; holidays whose
// date changes every year (Eid, Puja, Ashura and others follow the moon) are added by an admin in
// Admin -> Site & contact info from the government's yearly list.
//
// A reply is due by the end (23:59, Bangladesh time) of the 2nd working day after the day the
// enquiry arrived. Example: sent on Thursday -> due Monday night; sent on Friday -> due Monday night.

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const DHAKA_OFFSET = 6 * HOUR; // Bangladesh time is UTC+6 all year (no daylight saving)

export const REPLY_TARGET_WORKING_DAYS = 2;
export const WEEKLY_DAYS_OFF = [5, 6]; // Friday, Saturday (0 = Sunday)
export const FIXED_HOLIDAYS = [
  { monthDay: "02-21", name: "Shaheed Day and International Mother Language Day" },
  { monthDay: "03-26", name: "Independence Day" },
  { monthDay: "04-14", name: "Pohela Boishakh (Bangla New Year)" },
  { monthDay: "05-01", name: "May Day" },
  { monthDay: "12-16", name: "Victory Day" },
  { monthDay: "12-25", name: "Christmas Day" },
];
const FIXED = new Set(FIXED_HOLIDAYS.map((h) => h.monthDay));

// "YYYY-MM-DD" of a moment, in Bangladesh time.
export const dhakaDay = (date) => new Date(new Date(date).getTime() + DHAKA_OFFSET).toISOString().slice(0, 10);
const startOf = (day) => Date.parse(`${day}T00:00:00Z`) - DHAKA_OFFSET; // midnight in Dhaka, as UTC ms
const shift = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

export function isWorkingDay(day, holidays = new Set()) {
  const weekday = new Date(`${day}T00:00:00Z`).getUTCDay();
  return !WEEKLY_DAYS_OFF.includes(weekday) && !FIXED.has(day.slice(5)) && !holidays.has(day);
}

// The end (23:59:59.999, Bangladesh time) of the n-th working day after the day of `from`.
export function endOfWorkingDays(from, n, holidays = new Set()) {
  let day = dhakaDay(from);
  for (let counted = 0, guard = 0; counted < n && guard < 400; guard++) {
    day = shift(day, 1);
    if (isWorkingDay(day, holidays)) counted++;
  }
  return new Date(startOf(shift(day, 1)) - 1);
}

// The moment the first reply to an enquiry sent at `createdAt` is due.
export const replyDueAt = (createdAt, holidays = new Set()) => endOfWorkingDays(createdAt, REPLY_TARGET_WORKING_DAYS, holidays);

// Whole working days from `from` to `to` (0 on the same day or earlier).
export function workingDaysBetween(from, to, holidays = new Set()) {
  let day = dhakaDay(from);
  const last = dhakaDay(to);
  let count = 0;
  for (let guard = 0; day < last && guard < 400; guard++) {
    day = shift(day, 1);
    if (isWorkingDay(day, holidays)) count++;
  }
  return count;
}

// For database queries: enquiries created BEFORE the returned moment are past their reply target
// at `now`. (The due time only depends on the day an enquiry arrived, and later days are never
// due earlier, so one cut-off is exact.)
export function overdueCutoff(now = new Date(), holidays = new Set()) {
  let day = dhakaDay(now);
  for (let guard = 0; guard < 120; guard++, day = shift(day, -1)) {
    if (replyDueAt(startOf(day), holidays).getTime() < new Date(now).getTime()) return new Date(startOf(shift(day, 1)));
  }
  return new Date(startOf(day));
}

// The holidays an admin added (cached for a minute; saving the site info clears it).
let cache = { at: 0, holidays: null };
export function clearHolidayCache() { cache = { at: 0, holidays: null }; }
export async function loadHolidays() {
  if (cache.holidays && Date.now() - cache.at < 60 * 1000) return cache.holidays;
  const doc = await SiteInfo.findOne({ key: "main" }).select("holidays").lean();
  const holidays = new Set((doc?.holidays || []).map((h) => h.date));
  cache = { at: Date.now(), holidays };
  return holidays;
}
