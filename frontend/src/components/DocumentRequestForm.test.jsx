// The Document Studio request form: prices, urgent handling, validation, and what happens on submit.
import { describe, it, expect, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DocumentRequestForm from "./DocumentRequestForm";
import { fakeBackend, renderWithRouter } from "../test/utils";

const prices = {
  prices: [
    { serviceType: "make", amount: 3000, urgentSurcharge: 1000, currency: "BDT" },
    { serviceType: "check", amount: 500, urgentSurcharge: 0, currency: "BDT" },
  ],
  testMode: true,
};

describe("DocumentRequestForm", () => {
  it("shows 'Free' for every service when no prices are set", async () => {
    fakeBackend({ "GET /pricing": { body: { prices: [], testMode: true } } });
    renderWithRouter(<DocumentRequestForm onSuccess={() => {}} />);
    await waitFor(() => expect(screen.getAllByText("Free")).toHaveLength(3));
    expect(screen.getByRole("button", { name: "Submit request" })).toBeInTheDocument();
    expect(screen.queryByText(/Total to pay/)).not.toBeInTheDocument();
  });

  it("shows prices, offers urgent only when a surcharge exists, and adds it to the total", async () => {
    const user = userEvent.setup();
    fakeBackend({ "GET /pricing": { body: prices } });
    renderWithRouter(<DocumentRequestForm onSuccess={() => {}} />);
    expect(await screen.findByText("BDT 3,000")).toBeInTheDocument();

    // "Document Check" (selected first) has no surcharge: no urgent choice.
    expect(screen.queryByText("Turnaround")).not.toBeInTheDocument();
    expect(screen.getByText("Total to pay after submitting").nextSibling).toHaveTextContent("BDT 500");

    await user.click(screen.getByRole("radio", { name: /Make One/ }));
    expect(screen.getByText("Turnaround")).toBeInTheDocument();
    expect(screen.getByText("Total to pay after submitting").nextSibling).toHaveTextContent("BDT 3,000");

    await user.click(screen.getByRole("radio", { name: /Urgent/ }));
    expect(screen.getByText("Total to pay after submitting").nextSibling).toHaveTextContent("BDT 4,000");
    expect(screen.getByRole("button", { name: "Submit & continue to payment" })).toBeInTheDocument();
  });

  it("shows a running offer: the offer price on the service and a discounted total", async () => {
    const user = userEvent.setup();
    fakeBackend({ "GET /pricing": { body: { ...prices, offers: [{ _id: "o1", title: "Winter offer", percentOff: 20, services: ["make"], startsAt: "2026-01-01", endsAt: "2099-01-01" }] } } });
    renderWithRouter(<DocumentRequestForm onSuccess={() => {}} />);
    expect(await screen.findByText("BDT 2,400")).toBeInTheDocument(); // 3,000 - 20%
    await user.click(screen.getByRole("radio", { name: /Make One/ }));
    expect(screen.getByText(/Winter offer: 20% off, applied automatically/)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /Urgent/ }));
    expect(screen.getByText(/Total to pay after submitting/).nextSibling).toHaveTextContent("BDT 4,000"); // the usual price, crossed out
    expect(screen.getByText(/Total to pay after submitting/).nextSibling).toHaveTextContent("BDT 3,200"); // 4,000 - 20%
  });

  it("asks for a draft before sending a check request", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({ "GET /pricing": { body: { prices: [] } } });
    renderWithRouter(<DocumentRequestForm onSuccess={() => {}} />);
    await user.type(screen.getByLabelText(/Request title/), "My Harvard SOP");
    await user.click(screen.getByRole("button", { name: "Submit request" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please upload your document draft.");
    expect(fake.calls.some((c) => c.method === "POST")).toBe(false); // nothing was sent
  });

  it("a paid service goes straight to checkout; the browser never sends a price", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /pricing": { body: prices },
      "POST /document-requests": { status: 201, body: { request: { _id: "r1" }, order: { _id: "order123" } } },
    });
    const onSuccess = vi.fn();
    renderWithRouter(<DocumentRequestForm onSuccess={onSuccess} />, { route: "/document-studio" });
    await screen.findByText("BDT 3,000");

    await user.click(screen.getByRole("radio", { name: /Make One/ }));
    await user.click(screen.getByRole("radio", { name: /Urgent/ }));
    await user.type(screen.getByLabelText(/Request title/), "My SOP");
    await user.click(screen.getByRole("button", { name: "Submit & continue to payment" }));

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("/checkout/order123"));
    expect(onSuccess).not.toHaveBeenCalled();
    const sent = fake.calls.find((c) => c.method === "POST").body;
    expect(sent).toMatchObject({ serviceType: "make", title: "My SOP", priority: "urgent", userFile: null });
    expect(sent).not.toHaveProperty("amount");
    expect(sent).not.toHaveProperty("price");
  });

  it("a free service just closes the form", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /pricing": { body: { prices: [] } },
      "POST /document-requests": { status: 201, body: { request: { _id: "r1" }, order: null } },
    });
    const onSuccess = vi.fn();
    renderWithRouter(<DocumentRequestForm onSuccess={onSuccess} />);
    await user.click(screen.getByRole("radio", { name: /Make One/ }));
    await user.type(screen.getByLabelText(/Request title/), "My SOP");
    await user.click(screen.getByRole("button", { name: "Submit request" }));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
  });

  it("shows the server's error message", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /pricing": { body: { prices: [] } },
      "POST /document-requests": { status: 400, body: { message: "Title must be at least 3 characters" } },
    });
    renderWithRouter(<DocumentRequestForm onSuccess={() => {}} />);
    await user.click(screen.getByRole("radio", { name: /Make One/ }));
    await user.type(screen.getByLabelText(/Request title/), "Hi");
    await user.click(screen.getByRole("button", { name: "Submit request" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Title must be at least 3 characters");
  });
});
