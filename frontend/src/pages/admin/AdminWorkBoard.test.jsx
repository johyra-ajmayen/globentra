// Admin -> Work board: every open case in one column, per service pages, work per person; staff
// can open it (for their services) next to their service requests.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderApp, admin, adminRoutes } from "../../test/app";

const columns = (cases) => Object.fromEntries(["overdue", "waitingCheck", "returned", "new", "waitingCustomer", "inProgress", "done"]
  .map((id) => [id, { count: cases[id]?.length || 0, cases: cases[id] || [] }]));
const zero = { overdue: 0, waitingCheck: 0, returned: 0, new: 0, waitingCustomer: 0, inProgress: 0, done: 0 };
const oneCase = { _id: "wl1", reference: "MED-1001", service: "medical", name: "Amina Rahman", status: "acknowledged", assignedTo: { _id: "s1", fullName: "Nusrat Jahan" }, lastActivityAt: new Date().toISOString() };
const board = (extra = {}) => ({
  service: "", services: ["medical", "travel", "jobs", "academic", "relocation"],
  columns: columns({ waitingCheck: [oneCase], overdue: [{ ...oneCase, _id: "wl2", reference: "MED-1002", assignedTo: null }] }),
  byService: { medical: { ...zero, waitingCheck: 1, overdue: 1 }, travel: zero, jobs: zero, academic: zero, relocation: zero },
  people: [{ _id: "s1", fullName: "Nusrat Jahan", role: "staff", services: ["medical"], assigned: 1, overdue: 0, waitingCheck: 1, returned: 0, done: 3 }],
  unassigned: { open: 1 }, teams: { medical: [{ _id: "s1", fullName: "Nusrat Jahan" }] }, doneDays: 30,
  other: { consultations: { upcoming: 2, needsLink: 1 }, documents: { pending: 1 }, supportOpen: 4 },
  ...extra,
});

describe("Admin work board", () => {
  it("shows each column with its cases, per-service counts, people and other waiting work", async () => {
    await renderApp("/admin/work", admin, { routes: { "GET /admin/work": { body: board() } } });
    expect(screen.getByRole("heading", { level: 1, name: "Work board" })).toBeInTheDocument();
    const check = screen.getByRole("region", { name: /Waiting for admin check/ });
    expect(within(check).getByRole("link", { name: /MED-1001/ })).toHaveAttribute("href", "/admin/service-waitlist?service=medical&case=wl1");
    expect(within(screen.getByRole("region", { name: /Overdue/ })).getByText(/not assigned/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Medical treatment\s*\(2\)/ })).toHaveAttribute("href", "/admin/work/medical");
    expect(screen.getByRole("rowheader", { name: /Nusrat Jahan/ })).toBeInTheDocument();
    expect(screen.getByText("2 upcoming consultations")).toBeInTheDocument();
    expect(screen.getByText("4 open support tickets")).toBeInTheDocument();
    expect(screen.getByText(/not given to anyone yet/)).toBeInTheDocument();
  });

  it("one service's page shows its team", async () => {
    await renderApp("/admin/work/medical", admin, { routes: { "GET /admin/work": { body: board({ service: "medical", services: ["medical"] }) } } });
    expect(screen.getByRole("heading", { level: 1, name: "Work board · Medical treatment" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Medical treatment team" })).toHaveTextContent("Nusrat Jahan");
  });

  it("staff open it from their menu and see their services only", async () => {
    const staff = { id: "s1", fullName: "Nusrat Jahan", email: "nusrat@test.local", role: "staff", staffServices: ["medical"], emailVerified: true, twoFactorEnabled: true };
    await renderApp("/admin/work", staff, {
      routes: {
        "GET /admin/work": { body: board({ services: ["medical"], other: undefined }) },
        "GET /admin/service-waitlist": adminRoutes["GET /admin/service-waitlist"],
      },
    });
    expect(screen.getByRole("heading", { level: 1, name: "Work board" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Work board" }).length).toBeGreaterThan(0);
    expect(screen.queryByRole("link", { name: "All services" })).not.toBeInTheDocument();
    expect(screen.queryByText(/upcoming consultation/)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your work" })).toBeInTheDocument();
  });
});
