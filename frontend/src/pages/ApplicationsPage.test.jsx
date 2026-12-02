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
    await screen.findByText("Due soon");
    const titles = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(["Due soon", "Due later", "Waiting for answer", "Offer received"]);
    expect(screen.getByText("1/2 ready")).toBeInTheDocument();
  });

  it("changing the status saves straight away", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /applications": { body: { applications, counts: {}, total: 4 } },
      "PATCH /applications/a4": ({ body }) => ({ body: { application: { ...applications[3], ...body, submittedAt: "2026-12-02T00:00:00Z" } } }),
    });
    renderWithRouter(<ApplicationsPage />);
    await user.selectOptions(await screen.findByLabelText("Status of Due soon"), "submitted");
    await waitFor(() => expect(fake.calls.find((c) => c.method === "PATCH")?.body).toEqual({ status: "submitted" }));
    expect(await screen.findByText(/Submitted 2 Dec 2026/)).toBeInTheDocument();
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
    expect(await screen.findByText("1/3 ready")).toBeInTheDocument();
  });

  it("the status filter shows only matching applications", async () => {
    const user = userEvent.setup();
    fakeBackend({ "GET /applications": { body: { applications, counts: {}, total: 4 } } });
    renderWithRouter(<ApplicationsPage />);
    const filters = within(await screen.findByRole("group", { name: "Filter by status" }));
    await user.click(filters.getByRole("button", { name: /Submitted/ }));
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Waiting for answer"]);
  });

  it("explains what to do when there are no applications yet", async () => {
    fakeBackend({ "GET /applications": { body: { applications: [], counts: {}, total: 0 } } });
    renderWithRouter(<ApplicationsPage />);
    expect(await screen.findByText("No applications yet")).toBeInTheDocument();
  });
});
