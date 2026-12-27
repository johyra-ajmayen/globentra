// Staff accounts: an admin gives a member staff access for some services (Admin -> Users); a staff
// member then sees only the service requests of those services, and nothing else of the admin area.
import { describe, it, expect } from "vitest";
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin, adminRoutes } from "../../test/app";

const staff = { id: "s1", fullName: "Nusrat Jahan", email: "nusrat@test.local", role: "staff", staffServices: ["medical", "travel"], emailVerified: true, twoFactorEnabled: true };
const staffRoutes = {
  "GET /admin/service-waitlist": adminRoutes["GET /admin/service-waitlist"],
  "GET /admin/service-waitlist/wl1": adminRoutes["GET /admin/service-waitlist/wl1"],
};

describe("Staff access", () => {
  it("an admin makes a member staff for chosen services", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/users", admin, {
      routes: {
        "PATCH /admin/users/u1/staff": ({ body }) => ({ body: { user: { _id: "u1", fullName: "Amina Rahman", role: "staff", staffServices: body.services } } }),
      },
    });
    await user.click(await screen.findAllByRole("button", { name: "Make Amina Rahman a staff member" }).then((b) => b[0]));
    const dialog = await screen.findByRole("dialog", { name: "Staff access" });
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Tick at least one service.");

    await user.click(within(dialog).getByRole("checkbox", { name: "Medical treatment" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fake.calls.some((c) => c.method === "PATCH" && c.path === "/admin/users/u1/staff")).toBe(true));
    expect(fake.calls.find((c) => c.method === "PATCH").body).toEqual({ staff: true, services: ["medical"] });
    expect(await screen.findByText("Amina Rahman is now staff for: Medical treatment.")).toBeInTheDocument();
    expect(screen.getAllByText("staff · Medical treatment").length).toBeGreaterThan(0);
  }, 20000);

  it("a staff member opening the admin area lands on their service requests, with only their services", async () => {
    await renderApp("/admin", staff, { routes: staffRoutes });
    expect(await screen.findByRole("heading", { level: 1, name: "Service requests" })).toBeInTheDocument();
    const nav = screen.getAllByRole("navigation", { name: "Admin" })[0];
    expect(within(nav).getAllByRole("link").map((l) => l.textContent.trim())).toEqual(["Work board", "Service requests"]);
    const tabs = screen.getByRole("group", { name: "Service" });
    expect(within(tabs).getAllByRole("button").map((b) => b.textContent.replace(/\s*\(.*\)/, "").trim())).toEqual(["Medical treatment", "Travel"]);
  }, 20000);

  it("other admin pages send staff back to their service requests; a case has no delete button", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/users", staff, { routes: staffRoutes });
    expect(await screen.findByRole("heading", { level: 1, name: "Service requests" })).toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "Open MED-1001 from Rahim Uddin" }));
    expect(await screen.findByRole("heading", { level: 1, name: "MED-1001 · Rahim Uddin" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete this request" })).not.toBeInTheDocument();
  }, 20000);
});
