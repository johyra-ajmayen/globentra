// The .ics calendar file for "Add to calendar".
import { describe, it, expect } from "vitest";
import { buildDeadlineIcs, icsFileName } from "./calendar";

describe("buildDeadlineIcs", () => {
  const ics = buildDeadlineIcs({
    title: "DAAD Scholarship, Master's; 2027",
    deadline: "2027-03-31T00:00:00.000Z",
    details: "German Academic Exchange Service · Germany",
    url: "https://www.daad.de/example",
    uid: "opportunity-123",
  });
  const lines = ics.split("\r\n");

  it("is a valid calendar with one all-day event on the deadline date", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("DTSTART;VALUE=DATE:20270331");
    expect(lines).toContain("DTEND;VALUE=DATE:20270401"); // all-day: ends the next day
    expect(lines).toContain("UID:opportunity-123@globentra");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("reminds one week before", () => {
    expect(lines).toContain("TRIGGER:-P7D");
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
