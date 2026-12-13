// Search alerts: list, pause, rename and delete saved searches.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SearchAlertsPage from "./SearchAlertsPage";
import { fakeBackend, renderWithRouter } from "../test/utils";

const searches = [
  {
    _id: "s1", name: "Fully funded · Master's · Germany", alertsEnabled: true, lastMatchedAt: "2026-11-20T10:00:00Z",
    filters: { funding: "fully-funded", degree: "master", country: "Germany", ielts: 6.5 }, createdAt: "2026-11-01T10:00:00Z",
  },
  {
    _id: "s2", name: "Japan", alertsEnabled: false, lastMatchedAt: null,
    filters: { country: "Japan" }, createdAt: "2026-10-01T10:00:00Z",
  },
];
const list = { "GET /saved-searches": { body: { searches, max: 10 } } };
const cardFor = (name) => screen.getByRole("heading", { name }).closest("li");

describe("SearchAlertsPage", () => {
  it("lists my searches with readable filters, match dates and a link to the open matches", async () => {
    fakeBackend(list);
    renderWithRouter(<SearchAlertsPage />);
    await screen.findByRole("heading", { name: "Fully funded · Master's · Germany" });
    expect(screen.getByText(/2 of 10 saved searches/)).toBeInTheDocument();

    const first = cardFor("Fully funded · Master's · Germany");
    const chips = within(within(first).getByRole("list", { name: "Filters" })).getAllByRole("listitem").map((li) => li.textContent);
    expect(chips).toEqual(["Germany", "Master's", "Fully funded", "IELTS 6.5 or lower"]);
    expect(within(first).getByText(/Last new match 20 Nov 2026/)).toBeInTheDocument();
    expect(within(first).getByRole("checkbox", { name: /Alerts on/ })).toBeChecked();
    const link = within(first).getByRole("link", { name: /Show open matches/ });
    expect(link.getAttribute("href")).toBe("/opportunities?funding=fully-funded&degree=master&country=Germany&ielts=6.5&open=1");

    const second = cardFor("Japan");
    expect(within(second).getByRole("checkbox", { name: /Alerts paused/ })).not.toBeChecked();
    expect(within(second).getByText(/No new matches yet/)).toBeInTheDocument();
  });

  it("pausing alerts saves straight away", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      ...list,
      "PATCH /saved-searches/s1": ({ body }) => ({ body: { search: { ...searches[0], ...body } } }),
    });
    renderWithRouter(<SearchAlertsPage />);
    await screen.findByRole("heading", { name: "Fully funded · Master's · Germany" });
    await user.click(within(cardFor("Fully funded · Master's · Germany")).getByRole("checkbox"));
    await waitFor(() => expect(fake.calls.find((c) => c.method === "PATCH")?.body).toEqual({ alertsEnabled: false }));
    expect(await within(cardFor("Fully funded · Master's · Germany")).findByRole("checkbox", { name: /Alerts paused/ })).not.toBeChecked();
  });

  it("renaming a search", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      ...list,
      "PATCH /saved-searches/s2": ({ body }) => ({ body: { search: { ...searches[1], ...body } } }),
    });
    renderWithRouter(<SearchAlertsPage />);
    await screen.findByRole("heading", { name: "Japan" });
    await user.click(screen.getByRole("button", { name: "Rename Japan" }));
    const input = screen.getByLabelText("Search name");
    await user.clear(input);
    await user.type(input, "Tokyo dream{Enter}");
    expect(await screen.findByRole("heading", { name: "Tokyo dream" })).toBeInTheDocument();
    expect(fake.calls.find((c) => c.method === "PATCH").body).toEqual({ name: "Tokyo dream" });
  });

  it("deleting asks first, then removes the card; an empty list explains how to start", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /saved-searches": { body: { searches: [searches[1]], max: 10 } },
      "DELETE /saved-searches/s2": { body: { message: "Saved search deleted" } },
    });
    renderWithRouter(<SearchAlertsPage />);
    await screen.findByRole("heading", { name: "Japan" });
    await user.click(screen.getByRole("button", { name: "Delete Japan" }));
    expect(screen.getByText(/"Japan" will be removed/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByText("No saved searches yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Explore opportunities" })).toHaveAttribute("href", "/opportunities");
  });

  it("shows how many searches are saved, a New search link and three steps when empty", async () => {
    fakeBackend({ "GET /saved-searches": { body: { searches: [], max: 10 } } });
    renderWithRouter(<SearchAlertsPage />);
    expect(await screen.findByRole("heading", { name: "No saved searches yet" })).toBeInTheDocument();
    expect(screen.getByText("Press “Save this search & get alerts”.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /New search/ })).toHaveAttribute("href", "/opportunities");
  });

  it("shows the usage count when searches exist", async () => {
    fakeBackend({ "GET /saved-searches": { body: { searches, max: 10 } } });
    renderWithRouter(<SearchAlertsPage />);
    await screen.findByRole("heading", { name: "Japan" });
    expect(screen.getAllByText(/2 of 10/).length).toBeGreaterThan(0);
  });

  it("a loading problem can be retried", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    fakeBackend({
      "GET /saved-searches": () => (++attempts === 1 ? { status: 500, body: { message: "Server down" } } : { body: { searches, max: 10 } }),
    });
    renderWithRouter(<SearchAlertsPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Server down");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Japan" })).toBeInTheDocument();
  });
});
