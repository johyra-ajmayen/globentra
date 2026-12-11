// Admin -> Service waitlist (Phase 6): tabs per service with counts, an entry's details,
// marking it contacted, deleting it.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin, waitlistEntry } from "../../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Admin service waitlist", () => {
  it("shows each service with its counts, and the people waiting", async () => {
    await renderApp("/admin/service-waitlist", admin);
    expect(screen.getByRole("heading", { level: 1, name: "Service waitlist" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Medical treatment\s*\(1, 1 new\)/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Overseas jobs\s*\(2\)/ })).toBeInTheDocument();
    const entry = screen.getByRole("listitem");
    expect(within(entry).getByText("Rahim Uddin")).toBeInTheDocument();
    expect(within(entry).getByRole("link", { name: /rahim@test\.local/ })).toHaveAttribute("href", "mailto:rahim@test.local");
    expect(within(entry).getByText("Knee surgery for my father")).toBeInTheDocument();
    expect(within(entry).getByText("Bangla")).toBeInTheDocument();
    expect(within(entry).getByText("Not contacted")).toBeInTheDocument();
  }, 20000);

  it("marks an entry contacted, and deletes one after confirming", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/service-waitlist?service=medical", admin, {
      routes: {
        "PATCH /admin/service-waitlist/wl1": { body: { entry: { ...waitlistEntry, status: "contacted" } } },
        "DELETE /admin/service-waitlist/wl1": { body: { message: "Deleted" } },
      },
    });
    await user.click(await screen.findByRole("button", { name: "Mark contacted" }));
    expect(sent(fake, "PATCH", "/admin/service-waitlist/wl1")[0].body).toEqual({ status: "contacted" });

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete this entry?" });
    expect(dialog).toHaveTextContent("Rahim Uddin (rahim@test.local) will be removed from the medical treatment waitlist.");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    expect(sent(fake, "DELETE", "/admin/service-waitlist/wl1")).toHaveLength(1);
  }, 20000);

  it("switching service asks for that service's list", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/service-waitlist", admin);
    await user.click(await screen.findByRole("button", { name: /Overseas jobs/ }));
    expect(fake.calls.some((c) => c.method === "GET" && c.path === "/admin/service-waitlist" && c.url.includes("service=jobs"))).toBe(true);
  }, 20000);
});
