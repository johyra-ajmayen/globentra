// Admin -> Service requests (Phase 6): tabs per service with counts, a request's details and
// reply links (email, call, WhatsApp), marking it replied, deleting it.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin, waitlistEntry } from "../../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Admin service requests", () => {
  it("shows each service with its counts, and each request with ways to reply", async () => {
    await renderApp("/admin/service-waitlist", admin);
    expect(screen.getByRole("heading", { level: 1, name: "Service requests" })).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /Medical treatment\s*\(1, 1 to reply\)/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Overseas jobs\s*\(2\)/ })).toBeInTheDocument();
    const entry = screen.getByRole("listitem");
    expect(within(entry).getByText("Rahim Uddin")).toBeInTheDocument();
    expect(within(entry).getByText("Knee surgery for my father")).toBeInTheDocument();
    expect(entry).toHaveTextContent("About: Knee replacement in Chennai");
    expect(within(entry).getByText("Reply by WhatsApp")).toBeInTheDocument();
    expect(within(entry).getByText("Bangla")).toBeInTheDocument();
    expect(within(entry).getByText("Needs a reply")).toBeInTheDocument();
    expect(within(entry).getByRole("link", { name: "Email Rahim Uddin" }).getAttribute("href")).toMatch(/^mailto:rahim@test\.local\?subject=GLOBENTRA/);
    expect(within(entry).getByRole("link", { name: "Call" })).toHaveAttribute("href", "tel:+8801700000000");
    expect(within(entry).getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", "https://wa.me/8801700000000");
  }, 20000);

  it("marks a request replied, and deletes one after confirming", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/service-waitlist?service=medical", admin, {
      routes: {
        "PATCH /admin/service-waitlist/wl1": { body: { entry: { ...waitlistEntry, status: "contacted" } } },
        "DELETE /admin/service-waitlist/wl1": { body: { message: "Deleted" } },
      },
    });
    await user.click(await screen.findByRole("button", { name: "Mark replied" }));
    expect(sent(fake, "PATCH", "/admin/service-waitlist/wl1")[0].body).toEqual({ status: "contacted" });

    await user.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete this request?" });
    expect(dialog).toHaveTextContent("The medical treatment request from Rahim Uddin (rahim@test.local) will be deleted.");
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
