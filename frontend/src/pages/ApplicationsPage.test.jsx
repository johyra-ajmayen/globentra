// "My Applications": order on screen, instant status changes, and the checklist.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ApplicationsPage from "./ApplicationsPage";
import { fakeBackend, renderWithRouter } from "../test/utils";

const base = { notes: "", link: "", opportunity: null, organization: "", country: "", submittedAt: null, checklist: [] };
const applications = [
  { ...base, _id: "a1", title: "Offer received", status: "offer", deadline: null, updatedAt: "2026-12-01T10:00:00Z" },
  { ...base, _id: "a2", title: "Due later", status: "planning", deadline: "2027-03-01T00:00:00Z", updatedAt: "2026-11-01T10:00:00Z" },
  { ...base, _id: "a3", title: "Waiting for answer", status: "submitted", deadline: null, updatedAt: "2026-12-01T09:00:00Z" },
  { ...base, _id: "a4", title: "Due soon", status: "preparing", deadline: "2027-01-10T00:00:00Z", updatedAt: "2026-10-01T10:00:00Z",
    checklist: [{ label: "CV", done: true }, { label: "SOP", done: false }] },
];

describe("ApplicationsPage", () => {
  it("lists work in progress first (nearest deadline first), then waiting, then finished", async () => {
    fakeBackend({ "GET /applications": { body: { applications, counts: {}, total: 4 } } });
    renderWithRouter(<ApplicationsPage />);
    await screen.findByRole("heading", { name: "Due soon" });
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Due soon", "Due later", "Waiting for answer", "Offer received"]);
    expect(screen.queryByText(/ready$/)).not.toBeInTheDocument();
  });

  it("changing the status saves straight away", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /applications": { body: { applications, counts: {}, total: 4 } },
      "PATCH /applications/a4": ({ body }) => ({ body: { application: { ...applications[3], ...body, submittedAt: "2026-12-02T00:00:00Z" } } }),
    });
    renderWithRouter(<ApplicationsPage />);
    const picker = await screen.findByRole("button", { name: "Status of Due soon Preparing" });
    expect(picker).toHaveAttribute("aria-haspopup", "listbox");
    await user.click(picker);
    const list = screen.getByRole("listbox", { name: "Status of Due soon" });
    expect(within(list).getByRole("option", { name: /Preparing/ })).toHaveAttribute("aria-selected", "true");
    await user.click(within(list).getByRole("option", { name: /Submitted/ }));
    await waitFor(() => expect(fake.calls.find((c) => c.method === "PATCH")?.body).toEqual({ status: "submitted" }));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(await screen.findByText(/Submitted 2 Dec 2026/)).toBeInTheDocument();
  });

  it("the status menu works with the keyboard, and Escape closes it without saving", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /applications": { body: { applications: [applications[3]], counts: {}, total: 1 } },
      "PATCH /applications/a4": ({ body }) => ({ body: { application: { ...applications[3], ...body } } }),
    });
    renderWithRouter(<ApplicationsPage />);
    const picker = await screen.findByRole("button", { name: "Status of Due soon Preparing" });
    picker.focus();
    await user.keyboard("{ArrowDown}");
    const list = screen.getByRole("listbox");
    expect(list).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(picker).toHaveFocus();
    expect(fake.calls.some((c) => c.method === "PATCH")).toBe(false);

    await user.keyboard("{Enter}"); // opens on the current status (Preparing)
    await user.keyboard("{ArrowDown}{Enter}"); // -> Submitted
    await waitFor(() => expect(fake.calls.find((c) => c.method === "PATCH")?.body).toEqual({ status: "submitted" }));
  });

  it("adding a checklist item saves it immediately", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /applications": { body: { applications: [applications[3]], counts: {}, total: 1 } },
      "PATCH /applications/a4": ({ body }) => ({ body: { application: { ...applications[3], ...body } } }),
    });
    renderWithRouter(<ApplicationsPage />);
    await user.click(await screen.findByRole("button", { name: "Show details" }));
    await user.type(screen.getByLabelText("New checklist item"), "Passport copy{Enter}");
    await waitFor(() => expect(fake.calls.find((c) => c.method === "PATCH")?.body.checklist).toEqual([
      { label: "CV", done: true }, { label: "SOP", done: false }, { label: "Passport copy", done: false },
    ]));
    expect(await screen.findByText("Passport copy")).toBeInTheDocument();
  });

  it("the status filter shows only matching applications", async () => {
    const user = userEvent.setup();
    fakeBackend({ "GET /applications": { body: { applications, counts: {}, total: 4 } } });
    renderWithRouter(<ApplicationsPage />);
    const filters = within(await screen.findByRole("group", { name: "Filter by status" }));
    await user.click(filters.getByRole("button", { name: /Submitted/ }));
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Waiting for answer"]);
  });

  it("shows the deadline in Bangladesh time and saves a time and time zone (task 11)", async () => {
    const user = userEvent.setup();
    // 31 March 2027, 23:59 in Berlin = 21:59 UTC = 1 April, 3:59 am in Bangladesh
    const app = { ...applications[3], deadline: "2027-03-31T21:59:00Z", deadlineTimeZone: "Europe/Berlin" };
    const fake = fakeBackend({
      "GET /applications": { body: { applications: [app], counts: {}, total: 1 } },
      "PATCH /applications/a4": ({ body }) => ({ body: { application: { ...app, ...body } } }),
    });
    renderWithRouter(<ApplicationsPage />);
    await screen.findByRole("heading", { name: "Due soon" });
    const time = document.querySelector(`time[datetime="2027-03-31T21:59:00.000Z"]`);
    expect(time).toHaveTextContent("1 Apr 2027, 3:59 am (Bangladesh time)");
    expect(time).toHaveAttribute("title", expect.stringContaining("31 Mar 2027, 23:59 (Berlin)"));

    await user.click(screen.getByRole("button", { name: "Show details" }));
    const field = (name) => document.getElementById(`deadline-a4-${name}`);
    // The form shows the deadline as the provider wrote it.
    expect(field("deadline")).toHaveValue("2027-03-31");
    expect(field("time")).toHaveValue("23:59");
    expect(field("zone")).toHaveValue("Europe/Berlin");

    await user.clear(field("time"));
    await user.type(field("time"), "17:00");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(fake.calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
      deadline: "2027-03-31", deadlineTime: "17:00", deadlineTimeZone: "Europe/Berlin",
    }));
  });

  it("explains what to do when there are no applications yet", async () => {
    fakeBackend({ "GET /applications": { body: { applications: [], counts: {}, total: 0 } } });
    renderWithRouter(<ApplicationsPage />);
    expect(await screen.findByText("No applications yet")).toBeInTheDocument();
  });

  it("shows a summary and each application's progress steps", async () => {
    fakeBackend({ "GET /applications": { body: { applications, counts: {}, total: 4 } } });
    renderWithRouter(<ApplicationsPage />);
    const summary = await screen.findByRole("list", { name: "Summary of your applications" });
    // 2 in progress (Due soon, Due later), 1 waiting, 1 offer; the next deadline is "Due soon".
    const tile = (label) => within(summary).getByText(label).closest("li");
    expect(tile("In progress")).toHaveTextContent("2");
    expect(tile("Waiting for an answer")).toHaveTextContent("1");
    expect(tile("Offers")).toHaveTextContent("1");
    expect(tile("Next deadline")).toHaveTextContent("Due soon");
    // Each card shows the road; the current step is marked for screen readers.
    const steps = screen.getAllByRole("list", { name: "Progress" });
    expect(steps).toHaveLength(4);
    expect(within(steps[0]).getByText(/current step/).closest("li")).toHaveAttribute("aria-current", "step");
  });

  it("ticking the first item says the application moved to Preparing", async () => {
    const user = userEvent.setup();
    const planning = { ...base, _id: "p1", title: "Erasmus", status: "planning", deadline: "2030-01-01T00:00:00Z", updatedAt: "2026-12-01T10:00:00Z", checklist: [{ label: "CV", done: false }] };
    fakeBackend({
      "GET /applications": { body: { applications: [planning], counts: {}, total: 1 } },
      "PATCH /applications/p1": ({ body }) => ({ body: { application: { ...planning, ...body, status: "preparing" }, autoStatus: "preparing" } }),
    });
    renderWithRouter(<ApplicationsPage />);
    await user.click(await screen.findByRole("button", { name: "Show details" }));
    await user.click(screen.getByRole("button", { name: "Mark as ready: CV" }));
    expect(await screen.findByText(/Moved to Preparing/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Status of Erasmus Preparing" })).toBeInTheDocument();
  });

  it("asks 'Did you apply?' after the deadline, and one tap saves the answer", async () => {
    const user = userEvent.setup();
    const late = { ...base, _id: "l1", title: "Late one", status: "preparing", deadline: "2020-01-01T00:00:00Z", updatedAt: "2026-12-01T10:00:00Z" };
    const fake = fakeBackend({
      "GET /applications": { body: { applications: [late], counts: {}, total: 1 } },
      "PATCH /applications/l1": ({ body }) => ({ body: { application: { ...late, ...body } } }),
    });
    renderWithRouter(<ApplicationsPage />);
    expect(await screen.findByText(/The deadline has passed/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Yes, I applied" }));
    await waitFor(() => expect(fake.calls.find((c) => c.method === "PATCH")?.body).toEqual({ status: "submitted" }));
    await waitFor(() => expect(screen.queryByText(/The deadline has passed/)).not.toBeInTheDocument());
  });

  it("suggests 'Mark as submitted' when the whole checklist is ready", async () => {
    const ready = { ...base, _id: "r1", title: "All set", status: "preparing", deadline: "2030-01-01T00:00:00Z", updatedAt: "2026-12-01T10:00:00Z", checklist: [{ label: "CV", done: true }] };
    fakeBackend({ "GET /applications": { body: { applications: [ready], counts: {}, total: 1 } } });
    renderWithRouter(<ApplicationsPage />);
    expect(await screen.findByText(/Everything on your checklist is ready/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mark as submitted" })).toBeInTheDocument();
  });
});
