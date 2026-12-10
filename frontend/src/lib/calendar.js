// Builds a standard calendar file (.ics, RFC 5545) for a deadline, so students can add it to
// Google Calendar, Outlook or Apple Calendar. Everything happens in the browser: nothing is sent anywhere.

// Text in .ics files must escape backslashes, semicolons, commas and new lines.
const escapeText = (value) =>
  String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");

// Lines longer than 75 characters must be "folded": continued on the next line after a space.
function fold(line) {
  const parts = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = " " + rest.slice(74);
  }
  parts.push(rest);
  return parts.join("\r\n");
}

// A moment in the calendar format, in UTC: "2027-03-31T21:59:00Z" -> "20270331T215900Z".
// Calendar apps then show it in the person's own time (Bangladesh time for most students).
const stamp = (date = new Date()) => new Date(date).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const HALF_HOUR = 30 * 60 * 1000;

// title: what the deadline is for; deadline: the exact closing moment (task 11); details: extra
// text (e.g. the closing time in Bangladesh time and as the provider wrote it); url: official page.
// The event is the last half hour before the deadline, ending exactly when applications close.
export function buildDeadlineIcs({ title, deadline, details = "", url = "", uid }) {
  const end = new Date(deadline);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GLOBENTRA//Deadlines//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid || `${stamp(end)}-${Math.random().toString(36).slice(2)}`}@globentra`,
    `DTSTAMP:${stamp()}`,
    `DTSTART:${stamp(new Date(end.getTime() - HALF_HOUR))}`,
    `DTEND:${stamp(end)}`, // ends exactly when applications close
    `SUMMARY:${escapeText(`Deadline: ${title}`)}`,
    `DESCRIPTION:${escapeText([details, "Always confirm the deadline on the official page.", url].filter(Boolean).join("\n"))}`,
    ...(url ? [`URL:${url}`] : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(`One week left: ${title}`)}`,
    "TRIGGER:-P7D", // remind one week before
    "END:VALARM",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(`One day left: ${title}`)}`,
    "TRIGGER;RELATED=END:-P1D", // and one day before it closes
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

// A plain event with a start and an end, e.g. a consultation (Phase 5), with one reminder an
// hour before. title/details/url as above.
export function buildEventIcs({ title, start, end, details = "", url = "", uid }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GLOBENTRA//Events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid || `${stamp(start)}-${Math.random().toString(36).slice(2)}`}@globentra`,
    `DTSTAMP:${stamp()}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText([details, url].filter(Boolean).join("\n"))}`,
    ...(url ? [`URL:${url}`] : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(title)}`,
    "TRIGGER:-PT1H", // one hour before
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

// Lets the browser save the .ics file ("Add to calendar").
export function downloadIcs(fileName, content) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName.endsWith(".ics") ? fileName : `${fileName}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A safe file name from a title: "DAAD Scholarship 2027" -> "daad-scholarship-2027-deadline.ics"
export const icsFileName = (title) =>
  `${String(title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "deadline"}-deadline.ics`;
