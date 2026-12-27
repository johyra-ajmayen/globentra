// Admin -> Consultations (Phase 5): add free times (with a preview), add the video link to a
// booking, cancel with a reason, remove a free time.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin, consultation } from "../../test/app";
import { previewSlots, clockLabel, formatSlot } from "../../lib/consultations";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Admin consultations", () => {
  it("adds free times, after showing which times it will make", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/consultations", admin, {
      routes: { "POST /admin/consultations": { status: 201, body: { created: 3, skipped: 1 } } },
    });
    expect(screen.getByRole("heading", { name: "Consultations" })).toBeInTheDocument();
    // Default 16:00-18:00, 30 minutes: 4 times.
    expect(screen.getByText("Makes 4 times: 4:00 pm, 4:30 pm, 5:00 pm, 5:30 pm.")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Each consultation"), "60");
    expect(screen.getByText("Makes 2 times: 4:00 pm, 5:00 pm.")).toBeInTheDocument();

    const date = screen.getByLabelText("Date");
    await user.type(date, "2027-01-09");
    await user.click(screen.getByRole("button", { name: "Add these times" }));
    expect(await screen.findByText("Added 3 free times (1 already existed).")).toBeInTheDocument();
    expect(sent(fake, "POST", "/admin/consultations")[0].body).toEqual({ date: "2027-01-09", from: "16:00", to: "18:00", minutes: 60, service: "" });
  });

  it("filters by service and keeps new times for one service", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/consultations", admin, {
      routes: {
        "GET /admin/consultations": ({ url }) => ({ body: {
          view: "upcoming", service: url.includes("service=medical") ? "medical" : "",
          consultations: [{ ...consultation, service: "medical", topic: "hospital" }],
          counts: { upcoming: 1, open: 0, needsLink: 0 }, byService: { study: 0, medical: 1, travel: 0, jobs: 0, academic: 0, relocation: 0 },
        } }),
        "POST /admin/consultations": { status: 201, body: { created: 2, skipped: 0 } },
      },
    });
    expect(await screen.findByText("Choosing a hospital or doctor", { exact: false })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Medical treatment/ }));
    expect(screen.getByRole("button", { name: /^Medical treatment/ })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(fake.calls.some((c) => c.url.includes("service=medical"))).toBe(true));

    await user.selectOptions(screen.getByLabelText("For"), "medical");
    await user.type(screen.getByLabelText("Date"), "2027-01-09");
    await user.click(screen.getByRole("button", { name: "Add these times" }));
    await waitFor(() => expect(sent(fake, "POST", "/admin/consultations")[0]?.body.service).toBe("medical"));
  });

  it("shows a booking that needs its link; saving the link sends it to the student", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/consultations", admin, {
      routes: { "PATCH /admin/consultations/cs1": ({ body }) => ({ body: { consultation: { ...consultation, ...body } } }) },
    });
    expect(screen.getByText("1 upcoming consultation needs a video link.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Upcoming bookings\s*\(1\)/ })).toHaveAttribute("aria-pressed", "true");
    const row = screen.getByText(/Amina Rahman/).closest("li");
    expect(within(row).getByText(/Scholarships and funding/)).toBeInTheDocument();
    expect(within(row).getByText("Which scholarships fit a 3.4 CGPA?")).toBeInTheDocument();
    expect(within(row).getByText("Needs link")).toBeInTheDocument();

    await user.type(within(row).getByLabelText(/Video-call link/), "https://meet.google.com/abc-defg-hij");
    await user.click(within(row).getByRole("button", { name: "Save and send to student" }));
    await waitFor(() => expect(sent(fake, "PATCH", "/admin/consultations/cs1")[0]?.body).toEqual({ meetingLink: "https://meet.google.com/abc-defg-hij" }));
  });

  it("cancelling asks for a reason and tells what the student will get", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/consultations", admin, {
      routes: { "PATCH /admin/consultations/cs1": ({ body }) => ({ body: { consultation: { ...consultation, ...body } } }) },
    });
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this consultation?" });
    expect(dialog).toHaveTextContent(/student is emailed/);
    await user.type(within(dialog).getByLabelText("Reason (optional)"), "The advisor is ill");
    await user.click(within(dialog).getByRole("button", { name: "Cancel consultation" }));
    await waitFor(() => expect(sent(fake, "PATCH", "/admin/consultations/cs1")[0]?.body).toEqual({ status: "cancelled", cancelReason: "The advisor is ill" }));
  });

  it("free times can be removed", async () => {
    const user = userEvent.setup();
    const freeTime = { _id: "cs2", startsAt: consultation.startsAt, durationMinutes: 30, status: "open", student: null };
    const fake = await renderApp("/admin/consultations", admin, {
      routes: {
        "GET /admin/consultations": ({ url }) => ({
          body: url.includes("view=open")
            ? { consultations: [freeTime], view: "open", counts: { upcoming: 1, open: 1, needsLink: 1 } }
            : { consultations: [consultation], view: "upcoming", counts: { upcoming: 1, open: 1, needsLink: 1 } },
        }),
        "DELETE /admin/consultations/cs2": { body: { message: "Time removed." } },
      },
    });
    await user.click(screen.getByRole("button", { name: /Free times/ }));
    await user.click(await screen.findByRole("button", { name: `Remove the free time ${formatSlot(freeTime.startsAt)}` }));
    await user.click(within(screen.getByRole("dialog", { name: "Remove this free time?" })).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(sent(fake, "DELETE", "/admin/consultations/cs2")).toHaveLength(1));
  });

  it("times are shown in Bangladesh time, and the preview matches the backend's rule", () => {
    expect(formatSlot("2027-01-09T10:00:00.000Z")).toBe("Sat, 9 Jan 2027, 4:00 pm"); // 16:00 in Dhaka
    expect(previewSlots("16:00", "16:20", "30")).toEqual([]);
    expect(previewSlots("09:00", "10:00", "20")).toEqual(["09:00", "09:20", "09:40"]);
    expect(clockLabel("00:15")).toBe("12:15 am");
    expect(clockLabel("12:00")).toBe("12:00 pm");
  });
});
