// ============================================================================
// Deadlines with a time and a time zone (Phase 2, task 11).
//
// A deadline is stored as ONE exact moment (a normal Date, in UTC) plus the time zone the
// provider wrote it in, e.g. "23:59 on 31 March in Europe/Berlin". Students see it in Bangladesh
// time; the original wording stays available ("Berlin time") so they can check it.
// Uses the time zone data built into Node (Intl): no extra package.
// ============================================================================

export const BANGLADESH_TIME_ZONE = "Asia/Dhaka";
export const DEFAULT_TIME_ZONE = "UTC";
export const END_OF_DAY = "23:59"; // a deadline given as a date only closes at the end of that day

// The usual time zone for a listing's country (the capital's, or where most deadlines are set).
// Countries with several zones get a sensible default; admins can choose another one.
const COUNTRY_TIME_ZONES = {
  "united kingdom": "Europe/London", uk: "Europe/London", england: "Europe/London", scotland: "Europe/London", wales: "Europe/London",
  ireland: "Europe/Dublin", germany: "Europe/Berlin", france: "Europe/Paris", italy: "Europe/Rome", spain: "Europe/Madrid",
  portugal: "Europe/Lisbon", netherlands: "Europe/Amsterdam", belgium: "Europe/Brussels", switzerland: "Europe/Zurich",
  austria: "Europe/Vienna", sweden: "Europe/Stockholm", norway: "Europe/Oslo", denmark: "Europe/Copenhagen",
  finland: "Europe/Helsinki", iceland: "Atlantic/Reykjavik", poland: "Europe/Warsaw", "czech republic": "Europe/Prague",
  czechia: "Europe/Prague", hungary: "Europe/Budapest", romania: "Europe/Bucharest", greece: "Europe/Athens",
  "türkiye": "Europe/Istanbul", turkey: "Europe/Istanbul", russia: "Europe/Moscow", estonia: "Europe/Tallinn",
  latvia: "Europe/Riga", lithuania: "Europe/Vilnius", slovakia: "Europe/Bratislava", slovenia: "Europe/Ljubljana",
  croatia: "Europe/Zagreb", cyprus: "Asia/Nicosia", malta: "Europe/Malta", luxembourg: "Europe/Luxembourg",
  "united states": "America/New_York", usa: "America/New_York", "united states of america": "America/New_York",
  canada: "America/Toronto", mexico: "America/Mexico_City", brazil: "America/Sao_Paulo",
  australia: "Australia/Sydney", "new zealand": "Pacific/Auckland",
  japan: "Asia/Tokyo", "south korea": "Asia/Seoul", korea: "Asia/Seoul", china: "Asia/Shanghai", "hong kong": "Asia/Hong_Kong",
  taiwan: "Asia/Taipei", singapore: "Asia/Singapore", malaysia: "Asia/Kuala_Lumpur", indonesia: "Asia/Jakarta",
  brunei: "Asia/Brunei", thailand: "Asia/Bangkok", vietnam: "Asia/Ho_Chi_Minh", philippines: "Asia/Manila",
  india: "Asia/Kolkata", bangladesh: "Asia/Dhaka", pakistan: "Asia/Karachi", nepal: "Asia/Kathmandu", "sri lanka": "Asia/Colombo",
  "saudi arabia": "Asia/Riyadh", "united arab emirates": "Asia/Dubai", uae: "Asia/Dubai", qatar: "Asia/Qatar",
  israel: "Asia/Jerusalem", egypt: "Africa/Cairo", "south africa": "Africa/Johannesburg", kenya: "Africa/Nairobi",
  nigeria: "Africa/Lagos", ghana: "Africa/Accra", morocco: "Africa/Casablanca",
};

export function isValidTimeZone(timeZone) {
  if (typeof timeZone !== "string" || !timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

// "Germany" -> "Europe/Berlin"; "Europe (multiple countries)" -> "Europe/Brussels" (EU deadlines
// are usually Brussels time); online, international or unknown -> UTC.
export function timeZoneForCountry(country) {
  const name = String(country || "").trim().toLowerCase();
  if (COUNTRY_TIME_ZONES[name]) return COUNTRY_TIME_ZONES[name];
  if (name.startsWith("europe")) return "Europe/Brussels";
  return DEFAULT_TIME_ZONE;
}

// The wall-clock parts of a moment in a time zone, as numbers.
function wallParts(instant, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(instant);
  const get = (type) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

// How far the time zone's clock is ahead of UTC at that moment, in milliseconds.
function offsetAt(instant, timeZone) {
  const p = wallParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isDateOnly = (value) => typeof value === "string" && DATE_ONLY.test(value);
export const isTime = (value) => typeof value === "string" && TIME.test(value);

// "2027-03-31", "23:59", "Europe/Berlin" -> the exact moment (a Date).
// Daylight-saving changes are handled by checking the offset twice.
export function zonedToUtc(date, time, timeZone) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, min] = (time || END_OF_DAY).split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, h, min);
  let guess = wall - offsetAt(new Date(wall), timeZone);
  guess = wall - offsetAt(new Date(guess), timeZone);
  return new Date(guess);
}

// The exact moment -> { date: "2027-03-31", time: "23:59" } as written in that time zone.
export function zonedParts(instant, timeZone) {
  const p = wallParts(new Date(instant), timeZone);
  const two = (n) => String(n).padStart(2, "0");
  return { date: `${p.year}-${two(p.month)}-${two(p.day)}`, time: `${two(p.hour)}:${two(p.minute)}` };
}

// A date-only value saved before task 11 is midnight UTC of that day ("2027-03-31T00:00:00Z").
export const looksDateOnly = (instant) => instant instanceof Date && instant.getUTCHours() === 0 && instant.getUTCMinutes() === 0 && instant.getUTCSeconds() === 0;

// Turns what an admin or student sent into { deadline, deadlineTimeZone }:
//  - "" or null                     -> no deadline
//  - "2027-03-31" (+ optional time) -> that day at that time (default 23:59) in the time zone
//  - a full date-time ("...T...Z")  -> that exact moment
// timeZone: the chosen zone, or the fallback (the country's, or the listing's for applications).
export function resolveDeadline({ deadline, deadlineTime, deadlineTimeZone }, fallbackTimeZone = DEFAULT_TIME_ZONE) {
  const timeZone = isValidTimeZone(deadlineTimeZone) ? deadlineTimeZone : fallbackTimeZone;
  if (deadline === null || deadline === "") return { deadline: null, deadlineTimeZone: timeZone };
  if (isDateOnly(deadline)) return { deadline: zonedToUtc(deadline, deadlineTime || END_OF_DAY, timeZone), deadlineTimeZone: timeZone };
  return { deadline: new Date(deadline), deadlineTimeZone: timeZone };
}

// Applies the deadline fields of a create/update request (deadline, deadlineTime,
// deadlineTimeZone) and returns the data to save: deadlineTime is never stored, it only builds
// the exact moment. When an edit changes only the time or the zone, the written date is kept.
// existing: the saved record when updating (or null); fallbackTimeZone: used when no zone is chosen.
export function applyDeadlineInput(data, existing, fallbackTimeZone) {
  const { deadlineTime, ...rest } = data;
  if (data.deadline === undefined && deadlineTime === undefined && data.deadlineTimeZone === undefined) return rest;
  const fallback = existing?.deadlineTimeZone || fallbackTimeZone;
  let input = { deadline: data.deadline, deadlineTime, deadlineTimeZone: data.deadlineTimeZone };
  if (input.deadline === undefined) {
    if (!existing?.deadline) return rest; // nothing to move: keep just the chosen zone (if any)
    const old = zonedParts(existing.deadline, existing.deadlineTimeZone || fallback);
    input = { deadline: old.date, deadlineTime: deadlineTime || old.time, deadlineTimeZone: data.deadlineTimeZone };
  }
  return { ...rest, ...resolveDeadline(input, fallback) };
}

// A real calendar date in the "2027-03-31" form (refuses "2027-02-31").
export const isCalendarDate = (value) =>
  isDateOnly(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

// For emails, notifications and AI answers: "31 Mar 2027, 11:59 pm (Bangladesh time)".
const SUFFIX = { en: "Bangladesh time", bn: "বাংলাদেশ সময়" };
export function formatDeadline(instant, lang = "en") {
  const bn = lang === "bn";
  const text = new Date(instant).toLocaleString(bn ? "bn-BD" : "en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: BANGLADESH_TIME_ZONE,
  });
  return `${text} (${SUFFIX[bn ? "bn" : "en"]})`;
}

// The same moment as the provider wrote it, e.g. "31 Mar 2027, 23:59 Europe/Berlin" (for AI tools).
export function formatOriginal(instant, timeZone) {
  const { date, time } = zonedParts(instant, timeZone || DEFAULT_TIME_ZONE);
  return `${date} ${time} ${timeZone || DEFAULT_TIME_ZONE}`;
}
