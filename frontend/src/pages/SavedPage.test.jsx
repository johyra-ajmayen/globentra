// Saved opportunities: counts, filters (closing soon / still open / closed), order, empty states.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student } from "../test/app";

const inDays = (d) => new Date(Date.now() + d * 86400000).toISOString();
const opp = (id, title, deadline, savedAt) => ({
  _id: id, title, organization: "Org", country: "Germany", type: "scholarship", fundingType: "fully-funded",
  deadline, savedAt, status: "published", categories: [], verified: true,
});
const items = [
  opp("s1", "Later one", inDays(90), "2026-12-01T00:00:00Z"),
  opp("s2", "Soon one", inDays(10), "2026-11-01T00:00:00Z"),
  opp("s3", "Closed one", inDays(-5), "2026-12-10T00:00:00Z"),
  opp("s4", "Rolling one", null, "2026-10-01T00:00:00Z"),
];
const titles = () => screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);

describe("Saved opportunities", () => {
  it("counts what is closing soon, still open and closed, and orders by deadline", async () => {
    await renderApp("/saved", student, { routes: {
      "GET /saved": { body: { opportunities: items } },
      "GET /saved/ids": { body: { ids: items.map((i) => i._id) } },
    } });
    expect(await screen.findByRole("heading", { level: 1, name: "Saved opportunities" })).toBeInTheDocument();
    expect(await screen.findByText("Soon one")).toBeInTheDocument();
    const tile = (label) => screen.getAllByText(label)[0].parentElement; // the tile comes before the filter button
    expect(within(tile("Closing in the next 30 days")).getByText("1")).toBeInTheDocument();
    expect(within(tile("Still open")).getByText("2")).toBeInTheDocument();
    expect(within(tile("Deadline passed")).getByText("1")).toBeInTheDocument();

    // Deadline order: soonest open first, then no fixed deadline, then closed.
    expect(titles()).toEqual(["Soon one", "Later one", "Rolling one", "Closed one"]);
  });

  it("filters and changes the order", async () => {
    const user = userEvent.setup();
    await renderApp("/saved", student, { routes: {
      "GET /saved": { body: { opportunities: items } },
      "GET /saved/ids": { body: { ids: items.map((i) => i._id) } },
    } });
    await screen.findByText("Soon one");
    const filters = screen.getByRole("group", { name: "Show" });
    await user.click(within(filters).getByRole("button", { name: /Closing soon/ }));
    expect(titles()).toEqual(["Soon one"]);
    await user.click(within(filters).getByRole("button", { name: /Closed/ }));
    expect(titles()).toEqual(["Closed one"]);

    await user.click(within(filters).getByRole("button", { name: /All/ }));
    await user.selectOptions(screen.getByLabelText("Order"), "saved");
    expect(titles()).toEqual(["Closed one", "Later one", "Soon one", "Rolling one"]);
  });

  it("explains how saving works when nothing is saved", async () => {
    await renderApp("/saved", student, { routes: { "GET /saved": { body: { opportunities: [] } }, "GET /saved/ids": { body: { ids: [] } } } });
    expect(await screen.findByRole("heading", { name: "Nothing saved yet" })).toBeInTheDocument();
    expect(screen.getByText(/Tap the bookmark on the ones you like/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find more" })).toHaveAttribute("href", "/opportunities");
  });
});
