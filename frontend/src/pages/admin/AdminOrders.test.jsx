// Admin -> Orders & payments: the SSLCommerz connection test shows the gateway's own answer.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin } from "../../test/app";

const orders = { orders: [], total: 0, page: 1, pages: 1, counts: { pending: 0, paid: 0, failed: 0, cancelled: 0, refunded: 0 }, revenue: [], testMode: true };
const settings = { store: "test", storeIdSet: true, storePasswordSet: true, publicApiUrl: "https://globentra-api.onrender.com" };

describe("Admin orders: SSLCommerz connection test", () => {
  it("shows the refusal reason and which settings are set", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/orders", admin, {
      routes: {
        "GET /admin/orders": { body: orders },
        "POST /admin/payments/test-gateway": { body: { ok: false, reason: "Store Credential Error Or Store is De-active", settings } },
      },
    });
    await user.click(await screen.findByRole("button", { name: "Test SSLCommerz connection" }));
    expect(await screen.findByText("SSLCommerz refused: Store Credential Error Or Store is De-active")).toBeInTheDocument();
    expect(screen.getByText(/Store: test · Store ID set/)).toHaveTextContent("Callback address: https://globentra-api.onrender.com");
  }, 20000);

  it("asks SSLCommerz about an unpaid order and says what it answered", async () => {
    const user = userEvent.setup();
    const pending = { _id: "o77", itemTitle: "Complete university application file", status: "pending", amount: 12000, currency: "BDT", createdAt: "2026-12-01T05:00:00Z",
      user: { fullName: "Rafi Ahmed", email: "rafi@test.local" }, enquiry: { reference: "STU-1001" } };
    await renderApp("/admin/orders", admin, {
      routes: {
        "GET /admin/orders": { body: { ...orders, orders: [pending], total: 1 } },
        "POST /admin/orders/o77/check-payment": { body: { result: "not-found", order: pending } },
      },
    });
    await user.click(await screen.findByRole("button", { name: "Check with SSLCommerz" }));
    expect(await screen.findByText("SSLCommerz has no completed payment for this order yet.")).toBeInTheDocument();
  }, 20000);
});
