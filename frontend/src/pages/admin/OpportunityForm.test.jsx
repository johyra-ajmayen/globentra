// Admin opportunity form: the deadline's time and time zone (Phase 2, task 11).
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OpportunityForm from "./OpportunityForm";
import { fakeBackend, renderWithRoutes } from "../../test/utils";

const opportunity = {
  _id: "o1",
  title: "Example Scholarship",
  type: "scholarship",
  organization: "Example University",
  country: "Germany",
  description: "A test listing with enough words to pass the form checks.",
  officialLink: "https://example.org/scholarship",
  fundingType: "fully-funded",
  degreeLevels: ["masters"],
  // 31 March 2027, 23:59 in Berlin (summer time) = 21:59 UTC
  deadline: "2027-03-31T21:59:00.000Z",
  deadlineTimeZone: "Europe/Berlin",
  status: "draft",
};

const renderEdit = (routes) => {
  const fake = fakeBackend({ "GET /categories": { body: { categories: [] } }, ...routes });
  renderWithRoutes(<OpportunityForm />, {
    route: "/admin/opportunities/o1/edit",
    path: "/admin/opportunities/:id/edit",
    routes: { "/admin/opportunities": <p>List page</p> },
  });
  return fake;
};

describe("OpportunityForm deadline", () => {
  it("shows the deadline as the provider wrote it and sends the time and zone", async () => {
    const user = userEvent.setup();
    const fake = renderEdit({
      "GET /admin/opportunities/o1": { body: { opportunity } },
      "PUT /admin/opportunities/o1": ({ body }) => ({ body: { opportunity: { ...opportunity, ...body } } }),
    });
    const date = await screen.findByLabelText("Application deadline");
    await waitFor(() => expect(date).toHaveValue("2027-03-31"));
    expect(screen.getByLabelText("Deadline time")).toHaveValue("23:59");
    expect(screen.getByLabelText("Deadline time zone")).toHaveValue("Europe/Berlin");

    await user.clear(screen.getByLabelText("Deadline time"));
    await user.type(screen.getByLabelText("Deadline time"), "17:00");
    await user.selectOptions(screen.getByLabelText("Deadline time zone"), "");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(fake.calls.find((c) => c.method === "PUT")?.body).toMatchObject({
      deadline: "2027-03-31", deadlineTime: "17:00", deadlineTimeZone: "",
    }));
  });

  it("shows an older date-only deadline (no zone yet) closing at 23:59", async () => {
    renderEdit({
      "GET /admin/opportunities/o1": { body: { opportunity: { ...opportunity, deadline: "2027-03-31T00:00:00.000Z", deadlineTimeZone: "" } } },
    });
    const date = await screen.findByLabelText("Application deadline");
    await waitFor(() => expect(date).toHaveValue("2027-03-31"));
    expect(screen.getByLabelText("Deadline time")).toHaveValue("23:59");
    expect(screen.getByLabelText("Deadline time zone")).toHaveValue("");
  });
});
