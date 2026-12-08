// The .ics calendar file for "Add to calendar".
import { describe, it, expect } from "vitest";
import { buildDeadlineIcs, icsFileName } from "./calendar";

describe("buildDeadlineIcs", () => {
  const ics = buildDeadlineIcs({
    title: "DAAD Scholarship, Master's; 2027",
    // 31 March 2027, 23:59 in Berlin (summer time, UTC+2) = 21:59 UTC
    deadline: "2027-03-31T21:59:00.000Z",
    details: "German Academic Exchange Service · Germany",
    url: "https://www.daad.de/example",
    uid: "opportunity-123",
  });
  const lines = ics.split("\r\n");

  it("is a valid calendar with an event ending at the exact closing moment (in UTC)", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("DTSTART:20270331T212900Z"); // half an hour before
    expect(lines).toContain("DTEND:20270331T215900Z");
    expect(lines.some((line) => line.includes("VALUE=DATE"))).toBe(false); // no all-day event any more
    expect(lines).toContain("UID:opportunity-123@globentra");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("reminds one week and one day before", () => {
    expect(lines).toContain("TRIGGER:-P7D");
    expect(lines).toContain("TRIGGER;RELATED=END:-P1D");
    expect(lines.filter((line) => line === "BEGIN:VALARM")).toHaveLength(2);
  });

  it("escapes commas and semicolons in text, and keeps the official link", () => {
    // Calendar apps first "unfold" long lines (a line break followed by a space continues the line).
    const unfolded = ics.replace(/\r\n /g, "");
    expect(unfolded).toContain("SUMMARY:Deadline: DAAD Scholarship\\, Master's\\; 2027");
    expect(lines).toContain("URL:https://www.daad.de/example");
    expect(unfolded).toContain("Always confirm the deadline on the official page.");
  });

  it("folds long lines to at most 75 characters", () => {
    const long = buildDeadlineIcs({ title: "A".repeat(200), deadline: "2027-01-01T00:00:00Z" });
    for (const line of long.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
  });
});

describe("icsFileName", () => {
  it("makes a safe file name", () => {
    expect(icsFileName("DAAD Scholarship 2027/28!")).toBe("daad-scholarship-2027-28-deadline.ics");
    expect(icsFileName("***")).toBe("deadline-deadline.ics");
  });
});
