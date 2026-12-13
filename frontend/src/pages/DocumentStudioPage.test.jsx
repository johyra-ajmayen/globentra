// Document Studio, "My Requests": a summary that also filters, and the Pricing page's
// "Request this service" opening the form with that service chosen.
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DocumentStudioPage from "./DocumentStudioPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";

const req = (id, title, extra = {}) => ({
  _id: id, title, serviceType: "check", documentType: "cv", purpose: "masters", status: "pending",
  priority: "normal", paymentStatus: "not-required", replies: [], checklist: [], createdAt: "2026-12-01T10:00:00Z", ...extra,
});
const summary = { action: 1, progress: 1, ready: 0, all: 2 };

describe("My Requests", () => {
  it("shows a summary, filters by it, and explains an empty group", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /documents": { body: { documents: [], total: 0 } },
      "GET /document-requests": ({ url }) => {
        const view = new URL(url).searchParams.get("view");
        const all = [req("a", "Needs my answer", { status: "needs-info" }), req("b", "Waiting for the team")];
        const requests = view === "action" ? [all[0]] : view === "ready" ? [] : all;
        return { body: { requests, total: requests.length, summary } };
      },
    });
    renderWithRoutes(<DocumentStudioPage />, { route: "/document-studio?tab=requests", path: "/document-studio" });

    const actionChip = await screen.findByRole("button", { name: /1\s*Need your action/ });
    expect(screen.getByRole("button", { name: /2\s*All requests/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Waiting for the team")).toBeInTheDocument();

    await user.click(actionChip);
    await waitFor(() => expect(screen.queryByText("Waiting for the team")).not.toBeInTheDocument());
    expect(screen.getByText("Needs my answer")).toBeInTheDocument();
    expect(actionChip).toHaveAttribute("aria-pressed", "true");
    expect(fake.calls.some((c) => c.url.includes("view=action"))).toBe(true);

    await user.click(screen.getByRole("button", { name: /0\s*Ready/ }));
    expect(await screen.findByText("No finished documents yet.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Show all requests" }));
    expect(await screen.findByText("Waiting for the team")).toBeInTheDocument();
  });

  it("the draft has a View button (PDF) next to Download", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /documents": { body: { documents: [], total: 0 } },
      "GET /document-requests": { body: { requests: [req("a", "My CV check", { userFile: { fileUrl: "/private/x.pdf", fileName: "cv.pdf", fileType: "application/pdf" } })], total: 1, summary: { action: 0, progress: 1, ready: 0, all: 1 } } },
    });
    renderWithRoutes(<DocumentStudioPage />, { route: "/document-studio?tab=requests", path: "/document-studio" });
    await user.click(await screen.findByRole("button", { name: "Show details" }));
    expect(screen.getByRole("button", { name: "View" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /cv\.pdf/ })).toBeInTheDocument(); // the download
  });
});

describe("the banner and a first visit", () => {
  it("lists the services, links to prices, and with no requests explains three steps with a New request button", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /documents": { body: { documents: [], total: 0 } },
      "GET /document-requests": { body: { requests: [], total: 0, summary: { action: 0, progress: 0, ready: 0, all: 0 } } },
      "GET /pricing": { body: { prices: [], testMode: true } },
    });
    renderWithRoutes(<DocumentStudioPage />, { route: "/document-studio", path: "/document-studio" });
    const services = screen.getByRole("list", { name: "Our services" });
    expect(services).toHaveTextContent("Document Check");
    expect(screen.getByRole("link", { name: "See prices" })).toHaveAttribute("href", "/pricing");
    expect(await screen.findByRole("heading", { name: "No requests yet" })).toBeInTheDocument();
    expect(screen.getByText(/Add your draft or explain what you need/)).toBeInTheDocument();
    const buttons = screen.getAllByRole("button", { name: "New request" });
    expect(buttons).toHaveLength(2); // the banner's and the empty state's
    await user.click(buttons[1]);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });
});

describe("coming from the Pricing page", () => {
  it("?service=make opens the request form with that service chosen", async () => {
    fakeBackend({
      "GET /documents": { body: { documents: [], total: 0 } },
      "GET /pricing": { body: { prices: [], testMode: true } },
    });
    renderWithRoutes(<DocumentStudioPage />, { route: "/document-studio?service=make", path: "/document-studio" });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(await screen.findByRole("radio", { name: /Make One/ })).toBeChecked();
  });
});
