// The sandbox checkout page: clearly test mode, no card fields, and both outcomes work.
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CheckoutPage from "./CheckoutPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";

const order = {
  _id: "o1", itemTitle: "Make One (Drafting): My SOP", status: "pending", baseAmount: 3000, surchargeAmount: 1000,
  amount: 4000, currency: "BDT", createdAt: "2026-12-02T10:00:00Z", paymentRef: "", attempts: 0,
};
const renderCheckout = () => renderWithRoutes(<CheckoutPage />, { route: "/checkout/o1", path: "/checkout/:orderId" });

describe("CheckoutPage", () => {
  it("shows the order, the test-mode notice, and NO card or text fields", async () => {
    fakeBackend({ "GET /orders/o1": { body: { order, testMode: true } } });
    const { container } = renderCheckout();
    expect(await screen.findByText("Make One (Drafting): My SOP")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/Test mode/);
    expect(screen.getByText("Urgent handling")).toBeInTheDocument();
    expect(screen.getByText("BDT 4,000")).toBeInTheDocument();
    expect(container.querySelectorAll("input, textarea, select")).toHaveLength(0);
    expect(screen.getByRole("button", { name: /Simulate successful payment · BDT 4,000/ })).toBeInTheDocument();
  });

  it("a failed attempt shows why, and a retry can succeed", async () => {
    const user = userEvent.setup();
    let current = { ...order };
    const fake = fakeBackend({
      "GET /orders/o1": () => ({ body: { order: current, testMode: true } }),
      "POST /orders/o1/pay": ({ body }) => {
        if (body.outcome === "fail") {
          current = { ...current, status: "failed", attempts: 1 };
          return { status: 402, body: { message: "Test payment declined (sandbox)", order: current } };
        }
        current = { ...current, status: "paid", paymentRef: "SBX-TEST-1", paidAt: "2026-12-02T10:05:00Z" };
        return { body: { message: "Payment successful (test mode)", order: current } };
      },
    });
    renderCheckout();

    await user.click(await screen.findByRole("button", { name: "Simulate failed payment" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Test payment declined (sandbox)");
    expect(await screen.findByText("Payment failed")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Simulate successful payment/ }));
    expect(await screen.findByRole("status")).toHaveTextContent("Payment successful");
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("SBX-TEST-1")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: /Simulate/ })).not.toBeInTheDocument());

    // Only the chosen outcome was sent: never any card data.
    const sent = fake.calls.filter((c) => c.method === "POST").map((c) => c.body);
    expect(sent).toEqual([{ outcome: "fail" }, { outcome: "success" }]);
  });

  it("a paid order shows its receipt and no pay buttons", async () => {
    fakeBackend({ "GET /orders/o1": { body: { order: { ...order, status: "paid", paymentRef: "SBX-OK", paidAt: "2026-12-02T10:05:00Z" }, testMode: true } } });
    renderCheckout();
    expect(await screen.findByText("SBX-OK")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Simulate/ })).not.toBeInTheDocument();
  });

  it("explains when the order cannot be loaded", async () => {
    fakeBackend({ "GET /orders/o1": { status: 404, body: { message: "Order not found" } } });
    renderCheckout();
    expect(await screen.findByRole("alert")).toHaveTextContent("Order not found");
  });
});
