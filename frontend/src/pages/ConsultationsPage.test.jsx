// "Book a consultation" (Phase 5): pick a free time, say what it is about, book; the booking card
// with the video link, add to calendar and cancel; "someone just took it"; no free times; Bangla.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student, consultation } from "../test/app";
import { formatSlot, formatSlotTime } from "../lib/consultations";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);
const booking = { ...consultation, student: undefined };

describe("Book a consultation", () => {
  it("lists free times by day, then books one with a topic and question", async () => {
    const user = userEvent.setup();
    let booked = false;
    const fake = await renderApp("/consultations", student, {
      routes: {
        "GET /consultations/mine": () => ({ body: { upcoming: booked ? booking : null, past: [] } }),
        "POST /consultations/sl1/book": () => { booked = true; return { status: 201, body: { consultation: booking } }; },
      },
    });
    expect(screen.getByRole("heading", { name: "Book a free consultation" })).toBeInTheDocument();
    const slots = (await screen.findByRole("heading", { name: "Choose a time" })).closest("section");
    const first = within(slots).getAllByRole("button")[0];
    expect(first).toHaveAccessibleName(`Choose ${formatSlot(consultation.startsAt)}`);
    expect(first).toHaveTextContent(formatSlotTime(consultation.startsAt));

    await user.click(first);
    await user.click(screen.getByRole("radio", { name: "Scholarships and funding" }));
    await user.type(screen.getByLabelText("Your question (optional)"), "Which scholarships fit me?");
    await user.click(screen.getByRole("button", { name: "Book this time" }));

    await waitFor(() => expect(sent(fake, "POST", "/consultations/sl1/book")[0]?.body).toEqual({ service: "study", topic: "funding", question: "Which scholarships fit me?" }));
    expect(await screen.findByText(/^Booked!/)).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { name: "Your consultation" })).toBeInTheDocument();
    expect(screen.getByText(/add the video call link here before the call/)).toBeInTheDocument();
  });

  it("choosing a service shows its times and its own topics, and books for that service", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/consultations", student, {
      routes: { "POST /consultations/sl1/book": { status: 201, body: { consultation: { ...booking, service: "medical", topic: "hospital" } } } },
    });
    await user.click(await screen.findByRole("radio", { name: "Medical treatment" }));
    await waitFor(() => expect(fake.calls.some((c) => c.url.includes("/consultations/slots?service=medical"))).toBe(true));
    await user.click((await screen.findAllByRole("button", { name: /^Choose / }))[0]);
    // Medical topics instead of the study ones.
    expect(screen.getByRole("radio", { name: "Choosing a hospital or doctor" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Scholarships and funding" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Choosing a hospital or doctor" }));
    await user.click(screen.getByRole("button", { name: "Book this time" }));
    await waitFor(() => expect(sent(fake, "POST", "/consultations/sl1/book")[0]?.body).toEqual({ service: "medical", topic: "hospital", question: "" }));
  });

  it("a link with ?service=travel opens with travel chosen", async () => {
    await renderApp("/consultations?service=travel", student);
    expect(await screen.findByRole("radio", { name: "Travel" })).toBeChecked();
  });

  it("if someone else was quicker, goes back to the free times with a clear note", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/consultations", student, {
      routes: { "POST /consultations/sl1/book": { status: 409, body: { message: "Sorry, this time was just taken.", code: "SLOT_TAKEN" } } },
    });
    await user.click((await screen.findAllByRole("button", { name: /^Choose / }))[0]);
    await user.click(screen.getByRole("radio", { name: "Visa" }));
    await user.click(screen.getByRole("button", { name: "Book this time" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("someone just booked that time");
    expect(screen.getByRole("heading", { name: "Choose a time" })).toBeInTheDocument();
    // The free times were loaded again.
    await waitFor(() => expect(sent(fake, "GET", "/consultations/slots").length).toBeGreaterThan(1));
  });

  it("with a booking: join the video call, and cancel after confirming", async () => {
    const user = userEvent.setup();
    let cancelled = false;
    const withLink = { ...booking, meetingLink: "https://meet.google.com/abc-defg-hij" };
    const fake = await renderApp("/consultations", student, {
      routes: {
        "GET /consultations/mine": () => ({ body: { upcoming: cancelled ? null : withLink, past: [] } }),
        "POST /consultations/cs1/cancel": () => { cancelled = true; return { body: { message: "Consultation cancelled." } }; },
      },
    });
    expect(await screen.findByText(formatSlot(booking.startsAt))).toBeInTheDocument();
    expect(screen.getByText("Scholarships and funding")).toBeInTheDocument();
    expect(screen.getByText("Which scholarships fit a 3.4 CGPA?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Join video call/ })).toHaveAttribute("href", withLink.meetingLink);
    expect(screen.getByRole("button", { name: "Add to calendar" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel consultation" }));
    const dialog = screen.getByRole("dialog", { name: "Cancel this consultation?" });
    await user.click(within(dialog).getByRole("button", { name: "Cancel consultation" }));
    await waitFor(() => expect(sent(fake, "POST", "/consultations/cs1/cancel")).toHaveLength(1));
    expect(await screen.findByText("Your consultation is cancelled.")).toHaveAttribute("role", "status");
    expect(await screen.findByRole("heading", { name: "Choose a time" })).toBeInTheDocument();
  });

  it("no free times: says so and points to the contact form; shows earlier consultations", async () => {
    await renderApp("/consultations", student, {
      routes: {
        "GET /consultations/slots": { body: { slots: [] } },
        "GET /consultations/mine": { body: { upcoming: null, past: [{ ...booking, _id: "cs9", status: "cancelled", cancelReason: "The advisor is ill" }] } },
      },
    });
    expect(await screen.findByText("No free times for Study abroad right now")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "send us a message" })).toHaveAttribute("href", "/contact");
    const past = screen.getByRole("heading", { name: "Earlier consultations" }).closest("section");
    expect(within(past).getByText("Cancelled")).toBeInTheDocument();
    expect(within(past).getByText(/Reason: The advisor is ill/)).toBeInTheDocument();
    // The banner promises and the three steps, shown while nothing is booked.
    expect(screen.getByText("100% free")).toBeInTheDocument();
    const steps = screen.getByRole("list", { name: "How it works" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(3);
  });

  it("hides the steps once a consultation is booked", async () => {
    await renderApp("/consultations", student, {
      routes: { "GET /consultations/mine": { body: { upcoming: booking, past: [] } } },
    });
    expect(await screen.findByRole("heading", { name: "Your consultation" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "How it works" })).not.toBeInTheDocument();
  });

  it("the dashboard shows the next consultation, or a way to book one", async () => {
    await renderApp("/dashboard", student, {
      routes: { "GET /consultations/mine": { body: { upcoming: { ...booking, meetingLink: "https://meet.google.com/x" }, past: [] } } },
    });
    const panel = (await screen.findByRole("heading", { name: "Talk to an advisor" })).closest("section");
    expect(within(panel).getByText(formatSlot(booking.startsAt))).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /Join video call/ })).toHaveAttribute("href", "https://meet.google.com/x");
    expect(within(panel).getByRole("link", { name: /Your consultation/ })).toHaveAttribute("href", "/consultations");
  });

  it("is in the menu and on the Guidance page, and reads in Bangla", async () => {
    await renderApp("/guidance", student, { lang: "bn" });
    expect(await screen.findByRole("heading", { name: "এখনও প্রশ্ন আছে?" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "পরামর্শ বুক করুন" }).some((a) => a.getAttribute("href") === "/consultations")).toBe(true);
  });
});
