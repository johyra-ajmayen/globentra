// Admin -> Orders & payments: the SSLCommerz connection test shows the gateway's own answer.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin } from "../../test/app";

const orders = { orders: [], total: 0, page: 1, pages: 1, counts: { pending: 0, paid: 0, failed: 0, cancelled: 0, refunded: 0 }, revenue: [], testMode: true };
const settings = { provider: "sslcommerz", store: "test", storeIdSet: true, storePasswordSet: true, publicApiUrl: "https://globentra-api.onrender.com" };

describe("Admin orders: SSLCommerz connection test", () => {
  it("is only offered when payments go through SSLCommerz", async () => {
    await renderApp("/admin/orders", admin, { routes: { "GET /admin/orders": { body: { ...orders, checkout: "simulated" } } } });
    expect(await screen.findByRole("heading", { level: 1, name: "Orders & payments" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Test SSLCommerz connection" })).not.toBeInTheDocument();
  }, 20000);

  it("shows the refusal reason and which settings are set", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/orders", admin, {
      routes: {
        "GET /admin/orders": { body: { ...orders, checkout: "sslcommerz" } },
        "POST /admin/payments/test-gateway": { body: { ok: false, reason: "Store Credential Error Or Store is De-active", settings } },
      },
    });
    await user.click(await screen.findByRole("button", { name: "Test SSLCommerz connection" }));
    expect(await screen.findByText("SSLCommerz refused: Store Credential Error Or Store is De-active")).toBeInTheDocument();
    expect(screen.getByText(/Store: test \(sandbox\)/)).toHaveTextContent("Callback address: https://globentra-api.onrender.com");
  }, 20000);
});
