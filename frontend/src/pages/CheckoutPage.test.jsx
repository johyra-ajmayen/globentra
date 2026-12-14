// The checkout page: the simulated checkout (no card fields, both outcomes) and SSLCommerz (Module 28).
import { describe, it, expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CheckoutPage from "./CheckoutPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { findA11yProblems } from "../test/a11y";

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
    expect(screen.queryByText(/test mode/i)).not.toBeInTheDocument(); // no "test mode" wording
    expect(screen.getByText("Urgent handling")).toBeInTheDocument();
    expect(screen.getByText("BDT 4,000")).toBeInTheDocument();
    expect(container.querySelectorAll("input, textarea, select")).toHaveLength(0);
    expect(screen.getByRole("button", { name: /Simulate successful payment · BDT 4,000/ })).toBeInTheDocument();
  });

  it("an order for an accepted enquiry estimate leads back to that enquiry", async () => {
    const enquiryOrder = { ...order, itemTitle: "TRV-1002: Bangkok family itinerary", baseAmount: 8000, surchargeAmount: 0, amount: 8000, enquiry: { _id: "e1", reference: "TRV-1002", service: "travel" } };
    fakeBackend({ "GET /orders/o1": { body: { order: enquiryOrder, testMode: true } } });
    renderCheckout();
    expect(await screen.findByText("TRV-1002: Bangkok family itinerary")).toBeInTheDocument();
    expect(screen.queryByText("Urgent handling")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to enquiry TRV-1002" })).toHaveAttribute("href", "/enquiries/TRV-1002");
    expect(screen.queryByRole("link", { name: "Go to my requests" })).not.toBeInTheDocument();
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

// Real payments through SSLCommerz (Module 28): billing details, then SSLCommerz's own page.
describe("CheckoutPage with SSLCommerz", () => {
  const renderAt = (route) => renderWithRoutes(<CheckoutPage />, { route, path: "/checkout/:orderId" });

  it("asks only for billing details (never card details) and goes to SSLCommerz's page", async () => {
    const user = userEvent.setup();
    const assign = vi.fn();
    const realLocation = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { ...realLocation, assign } });
    try {
      const fake = fakeBackend({
        "GET /orders/o1": { body: { order, testMode: true, checkout: "sslcommerz" } },
        "POST /orders/o1/checkout": { body: { url: "https://sandbox.sslcommerz.com/EasyCheckOut/abc" } },
      });
      renderAt("/checkout/o1");
      expect(await screen.findByLabelText("Mobile number")).toBeInTheDocument();
      expect(screen.queryByText(/test system|test mode/i)).not.toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /Simulate/ })).not.toBeInTheDocument();
      expect(screen.queryByLabelText(/card/i)).not.toBeInTheDocument();

      await user.type(screen.getByLabelText("Mobile number"), "01700000000");
      await user.type(screen.getByLabelText("City"), "Dhaka");
      await user.type(screen.getByLabelText("Address"), "House 1, Road 2");
      await user.type(screen.getByLabelText("Postcode"), "1207");
      await user.click(screen.getByRole("button", { name: "Pay BDT 4,000 securely" }));

      await waitFor(() => expect(assign).toHaveBeenCalledWith("https://sandbox.sslcommerz.com/EasyCheckOut/abc"));
      const sent = fake.calls.find((c) => c.method === "POST").body;
      expect(sent).toEqual({ phone: "01700000000", city: "Dhaka", address: "House 1, Road 2", postcode: "1207" });
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: realLocation });
    }
  });

  it("shows the server's reason when the payment page cannot be opened", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /orders/o1": { body: { order, testMode: false, checkout: "sslcommerz" } },
      "POST /orders/o1/checkout": { status: 502, body: { message: "The payment page could not be opened. Please try again in a moment." } },
    });
    renderAt("/checkout/o1");
    // The live store: no test-mode notice at all.
    await screen.findByText("Make One (Drafting): My SOP");
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Mobile number"), "01700000000");
    await user.type(screen.getByLabelText("City"), "Dhaka");
    await user.type(screen.getByLabelText("Address"), "House 1");
    await user.type(screen.getByLabelText("Postcode"), "1207");
    await user.click(screen.getByRole("button", { name: /securely/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be opened");
  });

  it("after a 'pending' return it checks with the server, then shows the receipt", async () => {
    const fake = fakeBackend({
      "GET /orders/o1": { body: { order, testMode: false, checkout: "sslcommerz" } },
      "POST /orders/o1/check-payment": { body: { order: { ...order, status: "paid", paymentRef: "BANK-77", paymentMethod: "BKASH-BKash", paidAt: "2026-12-02T10:05:00Z" } } },
    });
    renderAt("/checkout/o1?payment=pending");
    expect(await screen.findByRole("status")).toHaveTextContent("Payment received");
    expect(screen.getByText("BANK-77")).toBeInTheDocument();
    expect(screen.getByText(/Paid with BKASH-BKash/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile number")).not.toBeInTheDocument();
    expect(fake.calls.filter((c) => c.method === "POST")).toHaveLength(1);
  });

  it("still unconfirmed: says so and offers 'Check again'", async () => {
    const user = userEvent.setup();
    let checks = 0;
    fakeBackend({
      "GET /orders/o1": { body: { order, testMode: false, checkout: "sslcommerz" } },
      "POST /orders/o1/check-payment": () => {
        checks += 1;
        return { body: { order: checks < 2 ? order : { ...order, status: "paid", paymentRef: "BANK-78", paidAt: "2026-12-02T10:06:00Z" } } };
      },
    });
    renderAt("/checkout/o1?payment=pending");
    expect(await screen.findByRole("status")).toHaveTextContent("still confirming");
    await user.click(screen.getByRole("button", { name: "Check again" }));
    expect(await screen.findByText("BANK-78")).toBeInTheDocument();
    expect(checks).toBe(2);
  });

  it("a cancelled payment says so and the form is there to try again", async () => {
    fakeBackend({ "GET /orders/o1": { body: { order: { ...order, status: "failed", failureReason: "Payment cancelled" }, testMode: false, checkout: "sslcommerz" } } });
    renderAt("/checkout/o1?payment=cancelled");
    expect(await screen.findByRole("alert")).toHaveTextContent("You cancelled the payment");
    expect(screen.getByLabelText("Mobile number")).toBeInTheDocument();
  });
});

describe("CheckoutPage with SSLCommerz: accessibility", () => {
  it("the billing form and a return message have no axe problems", async () => {
    fakeBackend({ "GET /orders/o1": { body: { order: { ...order, status: "failed" }, testMode: true, checkout: "sslcommerz" } } });
    renderWithRoutes(<CheckoutPage />, { route: "/checkout/o1?payment=failed", path: "/checkout/:orderId" });
    await screen.findByLabelText("Mobile number");
    // "region": drawn without the app layout, so there is no <main> around it here (the real app has one).
    const problems = await findA11yProblems(document.body, ["region"]);
    expect(problems, problems.join("\n")).toEqual([]);
  }, 20000);
});
