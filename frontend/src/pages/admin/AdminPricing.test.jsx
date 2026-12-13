// Admin -> Pricing -> Offers: create an offer (dates in Bangladesh time), see its state, delete it.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin } from "../../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();

describe("Admin pricing offers", () => {
  it("creates an offer from the first to the end of the last day, Bangladesh time", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/pricing", admin, {
      routes: { "POST /admin/offers": ({ body }) => ({ status: 201, body: { offer: { _id: "o1", ...body } } }) },
    });
    expect(await screen.findByText(/No offers yet/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "New offer" }));

    await user.click(screen.getByRole("button", { name: "Create offer" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Give the offer a title.");

    await user.type(screen.getByLabelText("Offer title *"), "Eid offer");
    const pct = screen.getByLabelText("% off *");
    await user.clear(pct);
    await user.type(pct, "20");
    await user.click(screen.getByRole("checkbox", { name: "Document Check" })); // untick one
    const start = screen.getByLabelText("First day *");
    await user.clear(start);
    await user.type(start, "2027-03-01");
    const end = screen.getByLabelText("Last day *");
    await user.clear(end);
    await user.type(end, "2027-03-10");
    await user.click(screen.getByRole("button", { name: "Create offer" }));

    expect(await screen.findByText(/Saved "Eid offer"/)).toBeInTheDocument();
    const body = sent(fake, "POST", "/admin/offers")[0].body;
    expect(body).toMatchObject({ title: "Eid offer", percentOff: 20, services: ["correction", "make"], isActive: true });
    expect(body.startsAt).toBe("2027-02-28T18:00:00.000Z");
    expect(body.endsAt).toBe("2027-03-10T17:59:59.000Z");
  });

  it("lists offers with their state and deletes one after confirming", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/pricing", admin, {
      routes: {
        "GET /admin/offers": { body: { offers: [
          { _id: "o1", title: "Winter offer", percentOff: 25, services: ["make"], startsAt: inDays(-2), endsAt: inDays(5), isActive: true },
          { _id: "o2", title: "Spring offer", percentOff: 10, services: ["check"], startsAt: inDays(20), endsAt: inDays(30), isActive: true },
          { _id: "o3", title: "Old offer", percentOff: 15, services: ["check"], startsAt: inDays(-30), endsAt: inDays(-20), isActive: true },
        ] } },
        "DELETE /admin/offers/o1": { body: { message: "Offer deleted" } },
      },
    });
    const winter = (await screen.findByText("Winter offer", { selector: "p > span" })).closest("li");
    expect(within(winter).getByText("Running")).toBeInTheDocument();
    expect(within(screen.getByText("Spring offer", { selector: "p > span" }).closest("li")).getByText("Scheduled")).toBeInTheDocument();
    expect(within(screen.getByText("Old offer", { selector: "p > span" }).closest("li")).getByText("Ended")).toBeInTheDocument();

    await user.click(within(winter).getByRole("button", { name: "Delete Winter offer" }));
    await user.click(screen.getByRole("button", { name: "Delete offer" }));
    expect(await screen.findByText(/Deleted "Winter offer"/)).toBeInTheDocument();
    expect(sent(fake, "DELETE", "/admin/offers/o1")).toHaveLength(1);
  });
});
