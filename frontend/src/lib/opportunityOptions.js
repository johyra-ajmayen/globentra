// The allowed values, matching the backend model exactly.
// "value" is saved in the database, "label" is what people read on screen.
export const typeOptions = [
  { value: "scholarship", label: "Scholarship" },
  { value: "university", label: "University" },
  { value: "destination", label: "Study destination" },
  { value: "fellowship", label: "Fellowship" },
  { value: "exchange", label: "Exchange program" },
  { value: "course", label: "Online course" },
  { value: "event", label: "Conference" },
];

export const degreeOptions = [
  { value: "bachelor", label: "Bachelor's" },
  { value: "master", label: "Master's" },
  { value: "phd", label: "PhD" },
  { value: "other", label: "Other" },
];

export const fundingOptions = [
  { value: "fully-funded", label: "Fully funded" },
  { value: "partially-funded", label: "Partially funded" },
  { value: "self-funded", label: "Self-funded" },
  { value: "not-applicable", label: "Not applicable" },
];

// Turns a list into a lookup: { scholarship: "Scholarship", ... }
// so we can write typeLabels[item.type] to get the readable name.
const toLabels = (options) => Object.fromEntries(options.map((o) => [o.value, o.label]));
export const typeLabels = toLabels(typeOptions);
export const degreeLabels = toLabels(degreeOptions);
export const fundingLabels = toLabels(fundingOptions);

// Readable names for the status and Bangladesh-eligibility values
export const statusLabels = { draft: "Draft", published: "Published", archived: "Archived" };

export const bdEligibilityLabels = {
  confirmed: "Confirmed for Bangladeshi applicants",
  "not-eligible": "Not open to Bangladeshi applicants",
  "needs-verification": "Needs verification",
};

// "2027-03-31T00:00:00.000Z" -> "31 Mar 2027"
// timeZone "UTC" matters: a deadline date has no time, so every viewer should see the same day.
// Without it, people in some countries would see the day before.
// lang "bn" gives Bangla digits and month names ("৩১ মার্চ, ২০২৭").
export const formatDate = (iso, lang = "en") =>
  new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const DAY = 24 * 60 * 60 * 1000; // one day in milliseconds

// ---------- deadlines: an exact moment + the time zone it was written in (Phase 2, task 11) ----------
// Students see every deadline in Bangladesh time; the provider's own wording ("23:59 Berlin time")
// is shown on hover and read out to screen readers.
export const BANGLADESH_TIME_ZONE = "Asia/Dhaka";
const locale = (lang) => (lang === "bn" ? "bn-BD" : "en-GB");

// "1 Apr 2027, 3:59 am" (Bangladesh time)
export const formatDeadline = (iso, lang = "en") =>
  new Date(iso).toLocaleString(locale(lang), {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true, timeZone: BANGLADESH_TIME_ZONE,
  });

// "1 Apr 2027" (the date in Bangladesh)
export const formatDeadlineDate = (iso, lang = "en") =>
  new Date(iso).toLocaleDateString(locale(lang), { day: "numeric", month: "short", year: "numeric", timeZone: BANGLADESH_TIME_ZONE });

// A time zone name people can read: "Europe/Berlin" -> "Berlin", "America/New_York" -> "New York".
export const zoneName = (timeZone) => (timeZone && timeZone !== "UTC" ? timeZone.split("/").pop().replace(/_/g, " ") : "UTC");

// "31 Mar 2027, 23:59 (Berlin)": the deadline as the provider wrote it.
export function formatOriginal(iso, timeZone, lang = "en") {
  const zone = timeZone || "UTC";
  let text;
  try {
    text = new Date(iso).toLocaleString(locale(lang), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone });
  } catch {
    return ""; // an unknown zone name: show only the Bangladesh time
  }
  return `${text} (${zoneName(zone)})`;
}

// The parts of a moment as written in a time zone, for date and time form fields:
// ("2027-03-31T21:59:00Z", "Europe/Berlin") -> { date: "2027-03-31", time: "23:59" }
export function zonedParts(iso, timeZone) {
  if (!iso) return { date: "", time: "" };
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone || "UTC", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

// Time zones to choose from. Students get a short list of the usual study destinations;
// admins get every zone the browser knows (falling back to the short list).
export const COMMON_TIME_ZONES = [
  "Asia/Dhaka", "UTC", "Europe/London", "Europe/Dublin", "Europe/Paris", "Europe/Berlin", "Europe/Amsterdam",
  "Europe/Brussels", "Europe/Stockholm", "Europe/Budapest", "Europe/Istanbul", "America/New_York", "America/Chicago",
  "America/Los_Angeles", "America/Toronto", "America/Vancouver", "Australia/Sydney", "Australia/Perth", "Pacific/Auckland",
  "Asia/Tokyo", "Asia/Seoul", "Asia/Shanghai", "Asia/Hong_Kong", "Asia/Taipei", "Asia/Singapore", "Asia/Kuala_Lumpur",
];
export const allTimeZones = () => {
  try {
    const zones = Intl.supportedValuesOf("timeZone");
    return zones.includes("UTC") ? zones : ["UTC", ...zones];
  } catch {
    return COMMON_TIME_ZONES;
  }
};

// Closed once the exact moment has passed.
export const isClosed = (deadline, now = Date.now()) =>
  Boolean(deadline) && new Date(deadline).getTime() < now;

// English labels, used when no translator is given (admin pages, older callers).
const ENGLISH = {
  "deadline.none": "No fixed deadline", "deadline.closed": "Closed", "deadline.lastDay": "Last day to apply",
  "deadline.daysLeft": "{n} days left", "deadline.on": "Deadline {date}",
  "deadline.bd": "Bangladesh time", "deadline.hover": "Closes {bd} Bangladesh time. As written by the provider: {original}",
};
const english = (key, vars = {}) => ENGLISH[key].replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);

// The hover text for a deadline: the Bangladesh time and the provider's own wording.
export function deadlineHover(deadline, timeZone, { t = english, lang = "en" } = {}) {
  if (!deadline) return "";
  return t("deadline.hover", { bd: formatDeadline(deadline, lang), original: formatOriginal(deadline, timeZone, lang) || "-" });
}

// Turns a deadline into a short label, a colour tone and a hover text ("title").
// Pass the object from useLanguage() to get the label in the chosen language, and the time zone
// the deadline was written in (opportunity.deadlineTimeZone) for the hover text.
export function deadlineInfo(deadline, { t = english, n = String, lang = "en" } = {}, timeZone = "") {
  if (!deadline) return { label: t("deadline.none"), tone: "muted", title: "" };

  const daysLeft = Math.ceil((new Date(deadline).getTime() - Date.now()) / DAY);
  const title = deadlineHover(deadline, timeZone, { t, lang });

  if (daysLeft <= 0) return { label: t("deadline.closed"), tone: "danger", title };
  if (daysLeft === 1) return { label: t("deadline.lastDay"), tone: "warm", title };
  if (daysLeft <= 30) return { label: t("deadline.daysLeft", { n: n(daysLeft) }), tone: "warm", title };
  return { label: t("deadline.on", { date: formatDeadlineDate(deadline, lang) }), tone: "muted", title };
}