// The allowed values, matching the backend model exactly.
// "value" is saved in the database, "label" is what people read on screen.
export const typeOptions = [
  { value: "scholarship", label: "Scholarship" },
  { value: "university", label: "University" },
  { value: "destination", label: "Study destination" },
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

// "2027-03-31T00:00:00.000Z" -> "31 Mar 2027"
// timeZone "UTC" matters: a deadline date has no time, so every viewer should see the same day.
// Without it, people in some countries would see the day before.
export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// A deadline counts as closed once its whole day has passed
export const isClosed = (deadline) =>
  Boolean(deadline) && new Date(deadline).getTime() + 24 * 60 * 60 * 1000 < Date.now();

const DAY = 24 * 60 * 60 * 1000; // one day in milliseconds

// Turns a deadline into a short label and a colour tone.
// A deadline is a date without a time, so it counts until the end of that day (UTC).
export function deadlineInfo(deadline) {
  if (!deadline) return { label: "No fixed deadline", tone: "muted" };

  const daysLeft = Math.ceil((new Date(deadline).getTime() + DAY - Date.now()) / DAY);

  if (daysLeft <= 0) return { label: "Closed", tone: "danger" };
  if (daysLeft === 1) return { label: "Last day to apply", tone: "warm" };
  if (daysLeft <= 30) return { label: `${daysLeft} days left`, tone: "warm" };
  return { label: `Deadline ${formatDate(deadline)}`, tone: "muted" };
}