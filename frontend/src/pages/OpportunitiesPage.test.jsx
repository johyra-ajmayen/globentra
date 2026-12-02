// Opportunity Explorer: the new student filters are sent to the backend and shown as chips.
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OpportunitiesPage from "./OpportunitiesPage";
import { fakeBackend, renderWithRouter } from "../test/utils";

const routes = {
  "GET /opportunities": { body: { opportunities: [], total: 0, page: 1, pages: 1 } },
  "GET /opportunities/filters": { body: { countries: ["Germany", "Japan"] } },
  "GET /categories": { body: { categories: [] } },
};
const lastListCall = (fake) => fake.calls.filter((c) => c.path === "/opportunities").at(-1).url;

describe("OpportunitiesPage filters", () => {
  it("sends IELTS, still-open, subject and sort to the backend and shows removable chips", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend(routes);
    renderWithRouter(<OpportunitiesPage />, { route: "/opportunities" });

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
    renderWithRouter(<OpportunitiesPage />, { route: "/opportunities?subject=physics&ielts=7&open=1&sort=deadline" });
    await waitFor(() => expect(lastListCall(fake)).toMatch(/subject=physics.*ielts=7.*open=1.*sort=deadline/));
    expect(screen.getByLabelText("Subject")).toHaveValue("physics");
    expect(screen.getByLabelText("My IELTS score")).toHaveValue("7");
    expect(screen.getByLabelText("Only still open")).toBeChecked();
  });

  it("'Clear all filters' keeps the chosen order", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend(routes);
    renderWithRouter(<OpportunitiesPage />, { route: "/opportunities?ielts=6&sort=deadline" });
    await user.click(await screen.findByRole("button", { name: "Clear all filters" }));
    await waitFor(() => expect(lastListCall(fake)).not.toContain("ielts"));
    expect(lastListCall(fake)).toContain("sort=deadline");
  });
});
