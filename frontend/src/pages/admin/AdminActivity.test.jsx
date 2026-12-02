// Admin activity log page: list, details, filters.
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AdminActivity from "./AdminActivity";
import { fakeBackend, renderWithRouter } from "../../test/utils";

const entries = [
  { _id: "e2", action: "price.update", targetType: "price", summary: "Changed the Make One price: BDT 3,000 → BDT 3,500",
    actorName: "Rahim Admin", actorEmail: "rahim@test.local", createdAt: "2026-12-02T10:00:00Z",
    details: { amountBefore: 3000, amountAfter: 3500, currency: "BDT" } },
  { _id: "e1", action: "order.refund", targetType: "order", summary: 'Refunded BDT 500 for "Check: My CV"',
    actorName: "Sadia Admin", actorEmail: "sadia@test.local", createdAt: "2026-12-01T09:00:00Z", details: { reason: "Customer asked" } },
];

describe("AdminActivity", () => {
  it("lists entries newest first with who and when, and shows details on demand", async () => {
    const user = userEvent.setup();
    fakeBackend({ "GET /admin/activity": { body: { entries, total: 2, page: 1, pages: 1 } } });
    renderWithRouter(<AdminActivity />);

    expect(await screen.findByText("Changed the Make One price: BDT 3,000 → BDT 3,500")).toBeInTheDocument();
    expect(screen.getByText(/Rahim Admin \(rahim@test\.local\)/)).toBeInTheDocument();
    expect(screen.queryByText("amount before")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Changed the Make One price/ }));
    expect(screen.getByText("amount before")).toBeInTheDocument();
    expect(screen.getByText("3000")).toBeInTheDocument();
  });

  it("filters by type and by admin", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({ "GET /admin/activity": { body: { entries, total: 2, page: 1, pages: 1 } } });
    renderWithRouter(<AdminActivity />);
    await screen.findByText(/Refunded BDT 500/);

    await user.click(screen.getByRole("button", { name: "Order" }));
    await waitFor(() => expect(fake.calls.at(-1).url).toContain("targetType=order"));

    await user.type(screen.getByLabelText("Search by admin name or email"), "sadia");
    await waitFor(() => expect(fake.calls.at(-1).url).toContain("actor=sadia"));
  });

  it("explains an empty log", async () => {
    fakeBackend({ "GET /admin/activity": { body: { entries: [], total: 0, page: 1, pages: 1 } } });
    renderWithRouter(<AdminActivity />);
    expect(await screen.findByText("No activity found")).toBeInTheDocument();
  });
});
