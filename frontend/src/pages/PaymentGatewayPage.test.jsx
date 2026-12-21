// GLOBENTRA's payment page (/pay/:orderId): method, payer details, confirm, processing, success.
// It must never ask for a card number, PIN or one-time code.
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PaymentGatewayPage from "./PaymentGatewayPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { findA11yProblems } from "../test/a11y";

const order = {
  _id: "6b28e39683434d3d4229aedb", itemTitle: "REL-1006: Relocation document plan", status: "pending", baseAmount: 5000, surchargeAmount: 0,
  amount: 5000, currency: "BDT", createdAt: "2026-12-02T10:00:00Z", paymentRef: "", attempts: 0,
};
const id = order._id;
const renderGateway = () => renderWithRoutes(<PaymentGatewayPage />, { route: `/pay/${id}`, path: "/pay/:orderId" });

describe("PaymentGatewayPage", () => {
  it("shows the merchant, invoice, amount and timer; checks the wallet number before going on", async () => {
    const user = userEvent.setup();
    fakeBackend({ [`GET /orders/${id}`]: { body: { order, testMode: true, checkout: "simulated" } } });
    renderGateway();
    expect(await screen.findByText("GLOBENTRA")).toBeInTheDocument();
    expect(screen.getByText("GLB-4229AEDB")).toBeInTheDocument();
    expect(screen.getAllByText("BDT 5,000").length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Time left to pay: 10:00|Time left to pay: 09:5\d/)).toBeInTheDocument();
    expect(screen.queryByText(/test mode|simulat|sandbox|demo/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/card number|PIN|OTP|password|CVV/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Wallet number"), "12345");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("alert")).toHaveTextContent("valid Bangladeshi mobile number");
  });

  it("mobile banking: number, confirm, processing, success with the masked number; sends no secrets", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      [`GET /orders/${id}`]: { body: { order, testMode: true, checkout: "simulated" } },
      [`POST /orders/${id}/pay`]: () => ({ body: { order: {
        ...order, status: "paid", paymentRef: "TXN-MJ3K2Z-4F2A1B", paymentMethod: "mobile", paymentAccount: "017•••••678", paidAt: "2026-12-22T08:30:00Z",
      } } }),
    });
    renderGateway();
    await user.type(await screen.findByLabelText("Wallet number"), "01712345678");
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(screen.getByRole("heading", { name: "Confirm your payment" })).toBeInTheDocument();
    expect(screen.getByText("017•••••678")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Pay BDT 5,000" }));
    expect(await screen.findByText("Connecting securely…")).toBeInTheDocument();
    expect(await screen.findByText("Payment successful", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText("TXN-MJ3K2Z-4F2A1B")).toBeInTheDocument();
    expect(screen.getByText("017•••••678")).toBeInTheDocument();
    expect(screen.getByText("22 Dec 2026, 14:30")).toBeInTheDocument(); // Bangladesh time
    expect(screen.getByRole("link", { name: "View receipt" })).toHaveAttribute("href", `/orders/${id}/receipt`);
    expect(screen.getByRole("link", { name: "Return to GLOBENTRA" })).toHaveAttribute("href", `/checkout/${id}?payment=success`);

    const sent = fake.calls.filter((c) => c.method === "POST").map((c) => c.body);
    expect(sent).toEqual([{ outcome: "success", method: "mobile", account: "01712345678" }]);
  }, 15000);

  it("card: asks only for the name on the card; a server error returns to the confirm step", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      [`GET /orders/${id}`]: { body: { order, testMode: true, checkout: "simulated" } },
      [`POST /orders/${id}/pay`]: { status: 409, body: { message: "This order is already paid." } },
    });
    renderGateway();
    await user.click(await screen.findByRole("radio", { name: /Debit \/ credit card/ }));
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    await user.type(screen.getByLabelText("Name on card"), "Kamrul Hasan");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.click(screen.getByRole("button", { name: "Pay BDT 5,000" }));
    expect(await screen.findByRole("alert", {}, { timeout: 5000 })).toHaveTextContent("already paid");
    expect(fake.calls.find((c) => c.method === "POST").body).toEqual({ outcome: "success", method: "card", account: "Kamrul Hasan" });
  }, 15000);

  it("an order that is already paid goes back to the checkout page", async () => {
    fakeBackend({ [`GET /orders/${id}`]: { body: { order: { ...order, status: "paid" }, testMode: true, checkout: "simulated" } } });
    renderGateway();
    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent(`/checkout/${id}`));
  });

  it("cancelling returns to the checkout page with ?payment=cancelled", async () => {
    fakeBackend({ [`GET /orders/${id}`]: { body: { order, testMode: true, checkout: "simulated" } } });
    renderGateway();
    expect(await screen.findByRole("link", { name: "Cancel payment and return" })).toHaveAttribute("href", `/checkout/${id}?payment=cancelled`);
  });

  it("has no axe problems", async () => {
    fakeBackend({ [`GET /orders/${id}`]: { body: { order, testMode: true, checkout: "simulated" } } });
    renderGateway();
    await screen.findByLabelText("Wallet number");
    const problems = await findA11yProblems(document.querySelector("main").parentElement);
    expect(problems, problems.join("\n")).toEqual([]);
  }, 20000);
});
