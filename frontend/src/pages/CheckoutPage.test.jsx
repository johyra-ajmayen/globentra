// The checkout page: paying through SSLCommerz (Module 28; billing details only, never card fields) and refund requests.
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
  it("shows the order, the ways to pay and the billing form, with no card fields and no test wording", async () => {
    fakeBackend({ "GET /orders/o1": { body: { order, testMode: true } } });
    const { container } = renderCheckout();
    expect(await screen.findByText("Make One (Drafting): My SOP")).toBeInTheDocument();
    expect(screen.queryByText(/test mode|simulat|sandbox|demo/i)).not.toBeInTheDocument();
    expect(screen.getByText("Urgent handling")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Ways to pay" })).toBeInTheDocument();
    // The Refund Policy in short, and the pay button waits for "I have read and agree".
    expect(screen.getByRole("heading", { name: "Refund Policy in short" })).toBeInTheDocument();
    expect(screen.getByText(/Full refund if you change your mind before our team starts/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Refund Policy" })).toHaveAttribute("href", "/refund-policy");
    expect(screen.getByRole("button", { name: "Pay BDT 4,000 securely" })).toBeDisabled();
    // Only the four billing fields SSLCommerz needs, plus the agree tick.
    expect(container.querySelectorAll("input:not([type=checkbox]), textarea, select")).toHaveLength(4);
    expect(screen.getByRole("checkbox", { name: /I have read and agree to the Refund Policy/ })).not.toBeChecked();
    expect(screen.queryByLabelText(/card|pin|otp|cvv/i)).not.toBeInTheDocument();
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

  it("a paid order shows its receipt, no pay button, and lets the customer ask for a refund", async () => {
    const user = userEvent.setup();
    const paid = { ...order, status: "paid", paymentRef: "BANK-OK", paymentMethod: "NAGAD-Nagad", paidAt: "2026-12-02T10:05:00Z", refundCheck: "full" };
    const fake = fakeBackend({
      "GET /orders/o1": { body: { order: paid, testMode: true } },
      "POST /orders/o1/refund-request": ({ body }) => ({ body: { order: { ...paid, refundRequest: { status: "requested", reason: body.reason, requestedAt: "2026-12-03T10:00:00Z" } } } }),
    });
    renderCheckout();
    expect(await screen.findByText("BANK-OK")).toBeInTheDocument();
    expect(screen.getByText(/Paid with Nagad/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Pay / })).not.toBeInTheDocument();
    expect(screen.getByText(/has not started on this yet, so the Refund Policy gives you a full refund/)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Request a refund" }));
    await user.type(screen.getByLabelText("Why would you like a refund?"), "I no longer need it");
    await user.click(screen.getByRole("button", { name: "Send refund request" }));
    // The steps: requested (with its date), approval in progress, money not sent yet.
    const steps = await screen.findByRole("list", { name: "Refund progress" });
    expect(steps).toHaveTextContent(/Requested3 Dec 2026/);
    expect(screen.getByText("Approved").closest("li")).toHaveAttribute("aria-current", "step");
    expect(screen.getByText(/reply within 2 working days/)).toBeInTheDocument();
    expect(fake.calls.find((c) => c.method === "POST").body).toEqual({ reason: "I no longer need it" });
  });

  it("an approved refund shows the team's note; a sent one shows SSLCommerz's refund reference", async () => {
    const approved = {
      ...order, status: "paid", paymentRef: "BANK-OK", paidAt: "2026-12-02T10:05:00Z", refundCheck: "full",
      refundRequest: { status: "approved", reason: "No longer needed", requestedAt: "2026-12-03T10:00:00Z", decidedAt: "2026-12-04T10:00:00Z", approvalNote: "Sorry we could not help" },
    };
    fakeBackend({ "GET /orders/o1": { body: { order: approved, testMode: true } } });
    const { unmount } = renderCheckout();
    expect(await screen.findByText(/Your refund is approved/)).toBeInTheDocument();
    expect(screen.getByText("Note from our team: Sorry we could not help")).toBeInTheDocument();
    expect(screen.getByText("Money sent").closest("li")).toHaveAttribute("aria-current", "step");
    expect(screen.queryByRole("button", { name: "Request a refund" })).not.toBeInTheDocument();
    unmount();

    const refunded = { ...approved, status: "refunded", refundedAt: "2026-12-05T10:00:00Z", refundRef: "RFD-5F3A91C2" };
    fakeBackend({ "GET /orders/o1": { body: { order: refunded, testMode: true } } });
    renderCheckout();
    expect(await screen.findByText(/The money was sent back through SSLCommerz \(refund reference RFD-5F3A91C2\)/)).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Refund progress" })).toHaveTextContent(/Money sent5 Dec 2026/);
  });

  it("after the team has started, the policy note says a refund is not normally given", async () => {
    const paid = { ...order, status: "paid", paymentRef: "BANK-OK", paidAt: "2026-12-02T10:05:00Z", refundCheck: "review" };
    fakeBackend({ "GET /orders/o1": { body: { order: paid, testMode: true } } });
    renderCheckout();
    expect(await screen.findByText(/already started on this, so under the Refund Policy it is normally not refunded/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request a refund" })).toBeInTheDocument();
  });

  it("a declined refund request shows the reason and can be asked again", async () => {
    const paid = { ...order, status: "paid", paymentRef: "TXN-OK", paidAt: "2026-12-02T10:05:00Z", refundRequest: { status: "declined", declineReason: "The document was already delivered" } };
    fakeBackend({ "GET /orders/o1": { body: { order: paid, testMode: true } } });
    renderCheckout();
    expect(await screen.findByText(/declined: The document was already delivered/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Request a refund" })).toBeInTheDocument();
  });

  it("explains when the order cannot be loaded", async () => {
    fakeBackend({ "GET /orders/o1": { status: 404, body: { message: "Order not found" } } });
    renderCheckout();
    expect(await screen.findByRole("alert")).toHaveTextContent("Order not found");
  });
});

// Paying through SSLCommerz (Module 28): billing details, then SSLCommerz's own page.
describe("CheckoutPage with SSLCommerz", () => {
  const renderAt = (route) => renderWithRoutes(<CheckoutPage />, { route, path: "/checkout/:orderId" });

  it("asks only for billing details (never card details) and goes to SSLCommerz's page", async () => {
    const user = userEvent.setup();
    const assign = vi.fn();
    const realLocation = window.location;
    Object.defineProperty(window, "location", { configurable: true, value: { ...realLocation, assign } });
    try {
      const fake = fakeBackend({
        "GET /orders/o1": { body: { order, testMode: true } },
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
      await user.click(screen.getByRole("checkbox", { name: /I have read and agree/ }));
      await user.click(screen.getByRole("button", { name: "Pay BDT 4,000 securely" }));

      await waitFor(() => expect(assign).toHaveBeenCalledWith("https://sandbox.sslcommerz.com/EasyCheckOut/abc"));
      const sent = fake.calls.find((c) => c.method === "POST").body;
      expect(sent).toEqual({ phone: "01700000000", city: "Dhaka", address: "House 1, Road 2", postcode: "1207", acceptRefundPolicy: true });
    } finally {
      Object.defineProperty(window, "location", { configurable: true, value: realLocation });
    }
  });

  it("shows the server's reason when the payment page cannot be opened", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /orders/o1": { body: { order, testMode: false } },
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
    await user.click(screen.getByRole("checkbox", { name: /I have read and agree/ }));
    await user.click(screen.getByRole("button", { name: /securely/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be opened");
  });

  it("after a 'pending' return it checks with the server, then shows the receipt", async () => {
    const fake = fakeBackend({
      "GET /orders/o1": { body: { order, testMode: false } },
      "POST /orders/o1/check-payment": { body: { order: { ...order, status: "paid", paymentRef: "BANK-77", paymentMethod: "BKASH-BKash", paidAt: "2026-12-02T10:05:00Z" } } },
    });
    renderAt("/checkout/o1?payment=pending");
    expect(await screen.findByRole("status")).toHaveTextContent("Payment received");
    expect(screen.getByText("BANK-77")).toBeInTheDocument();
    expect(screen.getByText(/Paid with bKash/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Mobile number")).not.toBeInTheDocument();
    expect(fake.calls.filter((c) => c.method === "POST")).toHaveLength(1);
  });

  it("still unconfirmed: says so and offers 'Check again'", async () => {
    const user = userEvent.setup();
    let checks = 0;
    fakeBackend({
      "GET /orders/o1": { body: { order, testMode: false } },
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
    fakeBackend({ "GET /orders/o1": { body: { order: { ...order, status: "failed", failureReason: "Payment cancelled" }, testMode: false } } });
    renderAt("/checkout/o1?payment=cancelled");
    expect(await screen.findByRole("alert")).toHaveTextContent("You cancelled the payment");
    expect(screen.getByLabelText("Mobile number")).toBeInTheDocument();
  });
});

describe("CheckoutPage with SSLCommerz: accessibility", () => {
  it("the billing form and a return message have no axe problems", async () => {
    fakeBackend({ "GET /orders/o1": { body: { order: { ...order, status: "failed" }, testMode: true } } });
    renderWithRoutes(<CheckoutPage />, { route: "/checkout/o1?payment=failed", path: "/checkout/:orderId" });
    await screen.findByLabelText("Mobile number");
    // "region": drawn without the app layout, so there is no <main> around it here (the real app has one).
    const problems = await findA11yProblems(document.body, ["region"]);
    expect(problems, problems.join("\n")).toEqual([]);
  }, 20000);
});
