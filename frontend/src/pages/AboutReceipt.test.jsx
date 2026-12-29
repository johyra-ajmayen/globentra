// The About page and payment receipts (Phase 4).
import { describe, it, expect, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AboutPage from "./AboutPage";
import ReceiptPage from "./ReceiptPage";
import OrdersPage from "./OrdersPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { renderApp } from "../test/app";

const INFO = { operatorName: "GLOBENTRA Education Services", email: "support@globentra.example", phone: "+880 1700-000000", address: "House 1, Road 2, Dhaka", officeHours: "", tradeLicense: "", facebookUrl: "", linkedinUrl: "" };
const paid = {
  _id: "6750a1b2c3d4e5f6a7b8c9d0", itemTitle: "Make One (Drafting): My SOP", status: "paid", baseAmount: 3000, surchargeAmount: 1000,
  amount: 4000, currency: "BDT", createdAt: "2026-12-01T10:00:00Z", paidAt: "2026-12-02T10:00:00Z", paymentRef: "BANK789", paymentMethod: "BKASH-BKash",
};

describe("About page", () => {
  it("explains GLOBENTRA, links to every tool, and names who runs it", async () => {
    fakeBackend({ "GET /site-info": { body: { info: INFO, complete: true } } });
    renderWithRoutes(<AboutPage />, { route: "/about", path: "/about" });
    expect(screen.getByRole("heading", { level: 1, name: "Your gateway to global opportunities." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Explore opportunities.*Explore/ })).toHaveAttribute("href", "/opportunities");
    expect(screen.getByRole("link", { name: /Ask the AI guide/ })).toHaveAttribute("href", "/assistant");
    expect(screen.getByRole("link", { name: /Prepare your documents/ })).toHaveAttribute("href", "/document-templates");
    expect(screen.getByRole("link", { name: /Stay organised/ })).toHaveAttribute("href", "/applications");
    expect(await screen.findByText("GLOBENTRA is run by GLOBENTRA Education Services.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a free account" })).toBeInTheDocument(); // visitors only
  });

  it("is shown in Bangla when the site is in Bangla", async () => {
    await renderApp("/about", null, { lang: "bn" });
    expect(await screen.findByRole("heading", { level: 1, name: "বিশ্বজুড়ে সুযোগের পথে আপনার প্রবেশদ্বার।" })).toBeInTheDocument();
  });
});

describe("Receipt", () => {
  const renderReceipt = (id) => renderWithRoutes(<ReceiptPage />, { route: `/orders/${id}/receipt`, path: "/orders/:orderId/receipt" });

  it("shows the seller, the price breakdown and the payment, and prints as a PDF", async () => {
    const user = userEvent.setup();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    fakeBackend({
      [`GET /orders/${paid._id}`]: { body: { order: paid, testMode: false } },
      "GET /site-info": { body: { info: INFO, complete: true } },
    });
    renderReceipt(paid._id);
    expect(await screen.findByRole("heading", { name: "Payment receipt" })).toBeInTheDocument();
    expect(screen.getByText("Receipt no. GLB-A7B8C9D0")).toBeInTheDocument();
    expect(screen.getByText("BDT 3,000")).toBeInTheDocument();
    expect(screen.getByText("BDT 1,000")).toBeInTheDocument(); // urgent handling
    expect(screen.getByText("BDT 4,000")).toBeInTheDocument();
    expect(screen.getByText("BANK789")).toBeInTheDocument();
    expect(screen.getByText("bKash")).toBeInTheDocument();
    expect(await screen.findByText("GLOBENTRA Education Services")).toBeInTheDocument();
    expect(screen.queryByText(/Test payment/)).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Download PDF" }));
    expect(print).toHaveBeenCalled();
  });

  it("a receipt has no test-mode wording; a refunded one says it was refunded", async () => {
    fakeBackend({ [`GET /orders/${paid._id}`]: { body: { order: { ...paid, status: "refunded", refundedAt: "2026-12-04T10:00:00Z" }, testMode: true } } });
    renderReceipt(paid._id);
    expect(await screen.findByRole("heading", { name: "Payment receipt" })).toBeInTheDocument();
    expect(screen.queryByText(/test payment|no real money/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Refunded on/)).toBeInTheDocument();
  });

  it("an unpaid order is an invoice with the amount due and a Pay now link", async () => {
    fakeBackend({ [`GET /orders/${paid._id}`]: { body: { order: { ...paid, status: "pending", paidAt: null }, testMode: true } } });
    renderReceipt(paid._id);
    expect(await screen.findByRole("heading", { level: 1, name: "Invoice" })).toBeInTheDocument();
    expect(screen.getByText(/^Invoice no\. INV-/)).toBeInTheDocument();
    expect(screen.getByText("Amount due")).toBeInTheDocument();
    expect(screen.getByText("Not paid yet")).toBeInTheDocument();
    expect(screen.getByText(/This invoice is not a receipt/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pay now" })).toHaveAttribute("href", `/checkout/${paid._id}`);
  });

  it("a cancelled order has no receipt", async () => {
    fakeBackend({ [`GET /orders/${paid._id}`]: { body: { order: { ...paid, status: "cancelled", paidAt: null }, testMode: true } } });
    renderReceipt(paid._id);
    expect(await screen.findByText("A receipt is available once this is paid.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Download PDF" })).not.toBeInTheDocument();
  });

  it("the orders list links paid orders to their receipt", async () => {
    fakeBackend({ "GET /orders": { body: { orders: [paid, { ...paid, _id: "x2", status: "cancelled", paidAt: null }], testMode: false } } });
    renderWithRoutes(<OrdersPage />, { route: "/orders", path: "/orders" });
    expect(await screen.findByRole("link", { name: "Receipt" })).toHaveAttribute("href", `/orders/${paid._id}/receipt`);
    expect(screen.getByRole("link", { name: "Details" })).toHaveAttribute("href", "/checkout/x2");
  });
});
