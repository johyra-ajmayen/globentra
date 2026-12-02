// Opportunity Explorer: the new student filters are sent to the backend and shown as chips.
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OpportunitiesPage from "./OpportunitiesPage";
import { AuthProvider } from "../context/AuthContext";
import { fakeBackend, renderWithRouter } from "../test/utils";

const routes = {
  "GET /opportunities": { body: { opportunities: [], total: 0, page: 1, pages: 1 } },
  "GET /opportunities/filters": { body: { countries: ["Germany", "Japan"] } },
  "GET /categories": { body: { categories: [] } },
};
// The page reads who is signed in (for "Save this search"), so it needs the AuthProvider.
const renderPage = (route) => renderWithRouter(<AuthProvider><OpportunitiesPage /></AuthProvider>, { route });
const lastListCall = (fake) => fake.calls.filter((c) => c.path === "/opportunities").at(-1).url;

describe("OpportunitiesPage filters", () => {
  it("sends IELTS, still-open, subject and sort to the backend and shows removable chips", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend(routes);
    renderPage("/opportunities");

    await user.selectOptions(await screen.findByLabelText("My IELTS score"), "6.5");
    await waitFor(() => expect(lastListCall(fake)).toContain("ielts=6.5"));
    expect(screen.getByText("IELTS 6.5 or lower")).toBeInTheDocument();
    expect(screen.getByText(/plus those that don't state a single minimum/)).toBeInTheDocument();

    await user.click(screen.getByLabelText("Only still open"));
    await waitFor(() => expect(lastListCall(fake)).toContain("open=1"));

    await user.type(screen.getByLabelText("Subject"), "engineering");
    await waitFor(() => expect(lastListCall(fake)).toContain("subject=engineering"));

    await user.selectOptions(screen.getByLabelText("Sort by"), "deadline");
    await waitFor(() => expect(lastListCall(fake)).toContain("sort=deadline"));
    expect(screen.getByTestId("location")).toHaveTextContent("sort=deadline");

    // Removing a chip removes that filter only.
    await user.click(screen.getByRole("button", { name: "Remove Still open filter" }));
    await waitFor(() => expect(lastListCall(fake)).not.toContain("open=1"));
    expect(lastListCall(fake)).toContain("ielts=6.5");
  });

  it("reads filters from the address, so a filtered search can be shared", async () => {
    const fake = fakeBackend(routes);
    renderPage("/opportunities?subject=physics&ielts=7&open=1&sort=deadline");
    await waitFor(() => expect(lastListCall(fake)).toMatch(/subject=physics.*ielts=7.*open=1.*sort=deadline/));
    expect(screen.getByLabelText("Subject")).toHaveValue("physics");
    expect(screen.getByLabelText("My IELTS score")).toHaveValue("7");
    expect(screen.getByLabelText("Only still open")).toBeChecked();
  });

  it("'Clear all filters' keeps the chosen order", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend(routes);
    renderPage("/opportunities?ielts=6&sort=deadline");
    await user.click(await screen.findByRole("button", { name: "Clear all filters" }));
    await waitFor(() => expect(lastListCall(fake)).not.toContain("ielts"));
    expect(lastListCall(fake)).toContain("sort=deadline");
  });
});

describe("Save this search", () => {
  const student = { id: "u1", fullName: "Test Student", email: "student@test.local", role: "applicant" };
  const signedIn = (extra = {}) => {
    localStorage.setItem("globentra_token", "saved");
    return fakeBackend({ ...routes, "GET /auth/me": { body: { user: student } }, ...extra });
  };

  it("is offered only when there is something to save (not for 'still open' or the order alone)", async () => {
    localStorage.clear();
    fakeBackend(routes);
    renderPage("/opportunities?open=1&sort=deadline");
    await screen.findByText("Still open");
    expect(screen.queryByRole("button", { name: /Save this search/ })).toBeNull();
  });

  it("visitors are sent to sign in first, and come back to the same search", async () => {
    localStorage.clear();
    const user = userEvent.setup();
    fakeBackend(routes);
    renderPage("/opportunities?country=Germany");
    await user.click(await screen.findByRole("button", { name: /Save this search/ }));
    expect(screen.getByTestId("location")).toHaveTextContent("/login");
  });

  it("saves only the filters (not 'still open' or the order) and confirms", async () => {
    const user = userEvent.setup();
    const fake = signedIn({
      "POST /saved-searches": ({ body }) => ({ status: 201, body: { search: { _id: "s1", name: "Master's · Germany", filters: body.filters } } }),
    });
    renderPage("/opportunities?country=Germany&degree=master&open=1&sort=deadline");
    await user.click(await screen.findByRole("button", { name: /Save this search/ }));
    await screen.findByText("Search saved");
    expect(fake.calls.find((c) => c.method === "POST").body).toEqual({ filters: { country: "Germany", degree: "master" } });
    expect(screen.getByRole("status")).toHaveTextContent(`Saved as "Master's · Germany"`);
    expect(screen.getByRole("link", { name: "Manage alerts" })).toHaveAttribute("href", "/alerts");
  });

  it("an already-saved search is not an error", async () => {
    const user = userEvent.setup();
    signedIn({ "POST /saved-searches": { status: 409, body: { message: 'You already saved this search as "Germany"' } } });
    renderPage("/opportunities?country=Germany");
    await user.click(await screen.findByRole("button", { name: /Save this search/ }));
    await screen.findByText("Search saved");
    expect(screen.getByRole("status")).toHaveTextContent("already saved");
  });

  it("other problems are shown, and the button stays available", async () => {
    const user = userEvent.setup();
    signedIn({ "POST /saved-searches": { status: 400, body: { message: "You can save up to 10 searches. Delete one to save another." } } });
    renderPage("/opportunities?country=Germany");
    await user.click(await screen.findByRole("button", { name: /Save this search/ }));
    expect(await screen.findByText(/up to 10 searches/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save this search/ })).toBeEnabled();
  });
});
