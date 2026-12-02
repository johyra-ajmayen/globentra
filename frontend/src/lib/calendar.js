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

// "2027-03-31T00:00:00.000Z" -> "20270331" (deadlines are dates without a time, stored in UTC)
const dateOnly = (iso) => new Date(iso).toISOString().slice(0, 10).replace(/-/g, "");
const nextDay = (iso) => dateOnly(new Date(new Date(iso).getTime() + 24 * 60 * 60 * 1000).toISOString());
const stamp = (date = new Date()) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

// title: what the deadline is for; deadline: ISO date; details: extra text; url: official page
export function buildDeadlineIcs({ title, deadline, details = "", url = "", uid }) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GLOBENTRA//Deadlines//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid || `${dateOnly(deadline)}-${Math.random().toString(36).slice(2)}`}@globentra`,
    `DTSTAMP:${stamp()}`,
    `DTSTART;VALUE=DATE:${dateOnly(deadline)}`,
    `DTEND;VALUE=DATE:${nextDay(deadline)}`, // all-day event: ends at the start of the next day
    `SUMMARY:${escapeText(`Deadline: ${title}`)}`,
    `DESCRIPTION:${escapeText([details, "Always confirm the deadline on the official page.", url].filter(Boolean).join("\n"))}`,
    ...(url ? [`URL:${url}`] : []),
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(`One week left: ${title}`)}`,
    "TRIGGER:-P7D", // remind one week before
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
