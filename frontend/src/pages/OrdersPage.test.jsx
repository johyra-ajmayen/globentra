// Orders & payments: counts in the banner, the "waiting for payment" note, Pay now / Receipt,
// and the first-visit explanation.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp, student } from "../test/app";

const now = new Date().toISOString();
const order = (id, extra = {}) => ({
  _id: id, itemTitle: `Document Check: ${id}`, status: "pending", amount: 500, currency: "BDT",
  createdAt: now, paymentRef: "", documentRequest: { _id: `r-${id}` }, ...extra,
});

describe("Orders", () => {
  it("counts the orders, explains what is waiting, and offers Pay now or the receipt", async () => {
    await renderApp("/orders", student, {
      routes: {
        "GET /orders": { body: { orders: [order("o1"), order("o2", { status: "paid", paidAt: now, paymentRef: "TX123", discountAmount: 100 })], testMode: true } },
      },
    });
    expect(await screen.findByText("1 order is waiting for payment. Our team starts once it is paid.")).toBeInTheDocument();
    const tile = (label) => screen.getByText(label, { selector: "span.block" }).previousSibling;
    expect(tile("All orders")).toHaveTextContent("2");
    expect(tile("To pay")).toHaveTextContent("1");
    expect(tile("Paid")).toHaveTextContent("1");

    const first = screen.getByText("Document Check: o1").closest("li");
    expect(within(first).getByRole("link", { name: "Pay now" })).toHaveAttribute("href", "/checkout/o1");
    const second = screen.getByText("Document Check: o2").closest("li");
    expect(within(second).getByRole("link", { name: "Receipt" })).toHaveAttribute("href", "/orders/o2/receipt");
    expect(within(second).getByText(/You saved/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request another service" })).toHaveAttribute("href", "/document-studio");
  });

  it("with no orders, explains how one is made in three steps", async () => {
    await renderApp("/orders", student, { routes: { "GET /orders": { body: { orders: [], testMode: true } } } });
    expect(await screen.findByRole("heading", { name: "No orders yet" })).toBeInTheDocument();
    expect(screen.getByText("Pay at checkout; our team starts once it is paid.")).toBeInTheDocument();
    expect(screen.queryByText("All orders")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open Document Studio/ })).toHaveAttribute("href", "/document-studio");
  });
});
