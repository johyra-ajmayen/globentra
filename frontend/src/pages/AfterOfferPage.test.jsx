// "After your offer" (Phase 3, task 14): the checklists, ticking, Bangla, and the link from My Applications.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AfterOfferPage from "./AfterOfferPage";
import ApplicationsPage from "./ApplicationsPage";
import { fakeBackend, renderWithRouter, renderWithRoutes } from "../test/utils";
import { afterOffer, renderApp, student } from "../test/app";

const renderPage = () =>
  renderWithRoutes(<AfterOfferPage />, { route: "/applications/ap1/after-offer", path: "/applications/:id/after-offer" });

describe("AfterOfferPage", () => {
  it("shows the three parts, where each comes from, the progress and the sources", async () => {
    fakeBackend({ "GET /applications/ap1/after-offer": { body: afterOffer } });
    renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: "After your offer" })).toBeInTheDocument();
    expect(screen.getByText(/Congratulations on your offer for DAAD Master Scholarship/)).toBeInTheDocument();
    expect(screen.getByText("1 of 3 done")).toBeInTheDocument();

    const visa = screen.getByRole("region", { name: "Visa checklist" });
    expect(within(visa).getByText(/From our Germany guide\. Last checked/)).toBeInTheDocument();
    expect(within(visa).getByRole("checkbox", { name: "Open a blocked account" })).toBeChecked();
    expect(within(visa).getByRole("checkbox", { name: "Book a visa appointment" })).not.toBeChecked();

    const housing = screen.getByRole("region", { name: "Housing tips" });
    expect(within(housing).getByText(/General advice that fits most countries: we have no Germany-specific list/)).toBeInTheDocument();
    expect(within(housing).queryByRole("checkbox")).not.toBeInTheDocument(); // tips are not ticked

    expect(screen.getByRole("region", { name: "Before you fly" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Federal Foreign Office/ })).toHaveAttribute("href", "https://www.auswaertiges-amt.de/");
    expect(screen.getByRole("link", { name: "Read the full Germany guide" })).toHaveAttribute("href", "/destinations/Germany");
    expect(screen.getByText(/Always confirm with the embassy/)).toBeInTheDocument();
  });

  it("ticking saves at once; a failed save puts the tick back and says why", async () => {
    const user = userEvent.setup();
    let fail = false;
    const fake = fakeBackend({
      "GET /applications/ap1/after-offer": { body: afterOffer },
      "PATCH /applications/ap1/after-offer": ({ body }) =>
        fail ? { status: 500, body: { message: "Could not save the tick" } } : { body: { done: ["visa-aaaaaaaaaa", body.item], progress: { done: 2, total: 3 } } },
    });
    renderPage();
    const flight = await screen.findByRole("checkbox", { name: "Book your flight" });
    await user.click(flight);
    expect(flight).toBeChecked();
    await waitFor(() => expect(fake.calls.find((c) => c.method === "PATCH")?.body).toEqual({ item: "departure-dddddddddd", done: true }));
    expect(await screen.findByText("2 of 3 done")).toBeInTheDocument();

    fail = true;
    const visa = screen.getByRole("checkbox", { name: "Book a visa appointment" });
    await user.click(visa);
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the tick");
    expect(visa).not.toBeChecked();
    expect(screen.getByText("2 of 3 done")).toBeInTheDocument();
  });

  it("explains when the application has no offer yet", async () => {
    fakeBackend({ "GET /applications/ap1/after-offer": { status: 409, body: { message: "These checklists open once the application's status is Offer" } } });
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/open once the application's status is Offer. Change the status/);
    expect(screen.getByRole("link", { name: "Back to My Applications" })).toHaveAttribute("href", "/applications");
  });

  it("in Bangla: Bangla items, and English (marked as English) where no Bangla was written", async () => {
    await renderApp("/applications/ap1/after-offer", student, { lang: "bn" });
    expect(await screen.findByRole("heading", { level: 1, name: "অফার পাওয়ার পর" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "ব্লকড অ্যাকাউন্ট খুলুন" })).toBeChecked();
    const english = screen.getByText("Book a visa appointment");
    expect(english).toHaveAttribute("lang", "en");
  });
});

describe("the link from My Applications", () => {
  it("appears only on applications with an offer", async () => {
    const base = { notes: "", link: "", opportunity: null, organization: "", country: "Germany", submittedAt: null, checklist: [], deadline: null, updatedAt: "2026-12-01T10:00:00Z" };
    fakeBackend({ "GET /applications": { body: { applications: [
      { ...base, _id: "a1", title: "Got in", status: "offer" },
      { ...base, _id: "a2", title: "Still waiting", status: "submitted" },
    ], counts: {}, total: 2 } } });
    renderWithRouter(<ApplicationsPage />);
    const links = await screen.findAllByRole("link", { name: /Next steps after your offer/ });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute("href", "/applications/a1/after-offer");
  });
});
