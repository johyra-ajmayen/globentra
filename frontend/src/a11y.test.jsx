// Automated accessibility checks (WCAG 2.1 A/AA + best practices, via axe-core) for the main pages,
// drawn as the REAL app (providers, routes, navbar, footer) with a fake backend.
// Colour contrast cannot be measured in this simulated browser: check it in a real browser.
import { describe, it, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { SavedProvider } from "./context/SavedContext";
import { HomepageProvider } from "./context/HomepageProvider";
import { fakeBackend } from "./test/utils";
import { findA11yProblems } from "./test/a11y";

const now = new Date().toISOString();
const soon = new Date(Date.now() + 20 * 86400000).toISOString();

// ---------- realistic fake data ----------
const student = { id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant", emailVerified: false };
const admin = { id: "a1", fullName: "Rahim Admin", email: "admin@test.local", role: "admin", emailVerified: true };
const opportunity = {
  _id: "o1", title: "DAAD Master Scholarship", type: "scholarship", country: "Germany", organization: "DAAD",
  location: "Berlin", degreeLevels: ["master"], subjects: ["Engineering"], fundingType: "fully-funded",
  fundingDetails: "Monthly stipend.", description: "A fully funded master's scholarship for testing accessibility.",
  eligibility: "Graduates from developing countries.", requiredDocuments: ["CV", "Statement of purpose"],
  applicationProcess: "Apply online.", deadline: soon, importantDates: [], officialLink: "https://www.daad.de/example",
  sourceLinks: [{ label: "DAAD", url: "https://www.daad.de" }], categories: ["scholarships"], image: "",
  bangladeshEligibility: { status: "confirmed", note: "Open to Bangladesh." }, verified: true, lastVerifiedAt: now,
  status: "published", createdAt: now, updatedAt: now,
};
const template = {
  _id: "t1", title: "Academic CV Template", description: "A clean CV.", documentType: "cv", purpose: "scholarship",
  category: "CV & Resume", versionLabel: "2026 Edition", guidelines: ["Use reverse chronological order"],
  fileUrl: "/uploads/cv.docx", fileName: "cv.docx", fileSize: 20480, isActive: true, isFeatured: true, updatedAt: now,
};
const docRequest = {
  _id: "r1", title: "My Harvard SOP", serviceType: "check", documentType: "sop", purpose: "masters", status: "needs-info",
  priority: "normal", paymentStatus: "not-required", userNotes: "Please check.", adminFeedback: "Add more detail about your goals.",
  userFile: { fileUrl: "/private/x.pdf", fileName: "sop.pdf", fileSize: 1000, fileType: "application/pdf" },
  correctedFile: null, checklist: [{ label: "Clear structure", passed: true, note: "" }], replies: [], score: 70,
  user: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local" }, createdAt: now, updatedAt: now,
};
const application = {
  _id: "ap1", title: "DAAD Master Scholarship", status: "preparing", organization: "DAAD", country: "Germany",
  deadline: soon, link: "https://www.daad.de/example", notes: "", opportunity: "o1", submittedAt: null,
  checklist: [{ label: "CV", done: true }, { label: "SOP", done: false }], createdAt: now, updatedAt: now,
};
const order = {
  _id: "o1", itemTitle: "Document Check: My Harvard SOP", status: "pending", baseAmount: 500, surchargeAmount: 0,
  amount: 500, currency: "BDT", createdAt: now, paymentRef: "", attempts: 0, documentRequest: { _id: "r1", title: "My Harvard SOP" },
  user: { _id: "u1", fullName: "Amina Rahman", email: "amina@test.local" },
};
const notification = { _id: "n1", type: "request-status", title: "We need more information: My Harvard SOP", message: "Please reply.", link: "/document-studio?tab=requests", readAt: null, createdAt: now };

const common = {
  "GET /homepage": { body: { published: false, homepage: null } },
  "GET /saved/ids": { body: { ids: [] } },
  "GET /saved": { body: { opportunities: [opportunity] } },
  "GET /notifications/unread-count": { body: { unreadCount: 1 } },
  "GET /notifications": { body: { notifications: [notification], unreadCount: 1 } },
  "GET /notifications/preferences": { body: { emailNotifications: true } },
  "GET /opportunities/filters": { body: { countries: ["Germany", "Japan"] } },
  "GET /categories": { body: { categories: [{ _id: "c1", slug: "scholarships", name: "Scholarships", kind: "category", icon: "graduation-cap", order: 1 }] } },
  "GET /opportunities": { body: { opportunities: [opportunity], total: 1, page: 1, pages: 1 } },
  "GET /opportunities/o1": { body: { opportunity } },
  "GET /documents": { body: { documents: [template] } },
  "GET /guidance": { body: { entries: [{ _id: "g1", title: "Can I apply without GRE?", body: "Many programmes don't need it.", kind: "faq", category: "Admissions", order: 1, updatedAt: now }] } },
  "GET /auth/email-status": { body: { mode: "mock", devInbox: true } },
  "GET /assistant/status": { body: { mode: "mock", demo: true, available: true } },
  "GET /pricing": { body: { prices: [{ serviceType: "check", amount: 500, urgentSurcharge: 0, currency: "BDT" }], testMode: true } },
  "GET /dashboard": {
    body: {
      user: { fullName: "Amina Rahman" },
      saved: { count: 1, upcomingDeadlines: [opportunity] },
      requests: { total: 1, pending: 0, inReview: 0, needsInfo: 1, completed: 0, readyFiles: 0, awaitingPayment: 1, needsReply: [docRequest], recent: [docRequest] },
      applications: { total: 1, active: 1, waiting: 0, offers: 0, upcomingDeadlines: [{ ...application, checklistDone: 1, checklistTotal: 2 }] },
      closingSoon: [opportunity],
    },
  },
  "GET /applications": { body: { applications: [application], counts: {}, total: 1 } },
  "GET /document-requests": { body: { requests: [docRequest], total: 1, page: 1, pages: 1 } },
  "GET /orders": { body: { orders: [order], testMode: true } },
  "GET /orders/o1": { body: { order, testMode: true } },
};
const adminRoutes = {
  "GET /admin/stats": {
    body: {
      stats: {
        totalUsers: 5, applicants: 4, admins: 1, inactive: 0, newThisWeek: 2,
        opportunities: { total: 3, published: 2, draft: 1, archived: 0, scholarships: 2 },
        byType: [{ type: "scholarship", count: 2 }], recentOpportunities: [opportunity], closingSoon: [opportunity],
        documents: { templatesTotal: 1, templatesActive: 1, requestsTotal: 1, requestsPending: 1, requestsInReview: 0 },
        verifiedApplicants: 3,
        business: { testMode: true, revenue: [{ currency: "BDT", amount: 500 }], revenueLast30Days: [], orders: { pending: 1, paid: 1, failed: 0, cancelled: 0, refunded: 0 } },
        reviews: { pending: 1, "in-review": 0, "needs-info": 1, completed: 0, completedLast90Days: 0, avgDaysToComplete: null },
        applications: { total: 1, inProgress: 1, awaitingDecision: 0, offers: 0, byStatus: {} },
      },
    },
  },
  "GET /admin/users": { body: { users: [{ _id: "u1", fullName: "Amina Rahman", email: "amina@test.local", role: "applicant", isActive: true, emailVerified: false, createdAt: now }], total: 1, page: 1, pages: 1 } },
  "GET /admin/orders": { body: { orders: [order], total: 1, page: 1, pages: 1, counts: { pending: 1, paid: 0, failed: 0, cancelled: 0, refunded: 0 }, revenue: [], testMode: true } },
  "GET /admin/pricing": { body: { services: [{ serviceType: "check", price: { serviceType: "check", title: "Document Check", amount: 500, urgentSurcharge: 0, currency: "BDT", isActive: true } }, { serviceType: "correction", price: null }, { serviceType: "make", price: null }], testMode: true } },
  "GET /admin/activity": { body: { entries: [{ _id: "e1", action: "price.update", targetType: "price", summary: "Changed the Document Check price: free → BDT 500", actorName: "Rahim Admin", actorEmail: "admin@test.local", createdAt: now, details: { amountAfter: 500 } }], total: 1, page: 1, pages: 1 } },
  "GET /admin/dev/emails": { body: { emails: [{ id: "m1", to: "amina@test.local", subject: "Verify your GLOBENTRA email", text: "Hello", sentAt: now }], mode: "mock" } },
  "GET /admin/documents": { body: { documents: [template], total: 1, page: 1, pages: 1, categories: ["CV & Resume"], summary: { totalAll: 1, active: 1, hidden: 0, byType: { cv: 1 }, byPurpose: { scholarship: 1 } } } },
  "GET /admin/document-requests": { body: { requests: [docRequest], total: 1, page: 1, pages: 1, counts: { total: 1, pending: 0, inReview: 0, needsInfo: 1, completed: 0, byService: { check: 1, correction: 0, make: 0 } } } },
};

// Draws the real app at `route` as a visitor, student or admin, and waits until it has loaded.
async function renderPage(route, who = null) {
  localStorage.clear();
  if (who) localStorage.setItem("globentra_token", "saved");
  fakeBackend({ ...common, ...(who === admin ? adminRoutes : {}), "GET /auth/me": who ? { body: { user: who } } : { status: 401, body: {} } });
  render(
    <MemoryRouter initialEntries={[route]}>
      <ThemeProvider>
        <AuthProvider>
          <SavedProvider>
            <HomepageProvider>
              <App />
            </HomepageProvider>
          </SavedProvider>
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>
  );
  // Loaded = a page heading is shown and no loading placeholders remain.
  await waitFor(() => {
    expect(document.querySelector("h1")).not.toBeNull();
    expect(document.querySelector(".animate-pulse, [aria-busy='true']")).toBeNull();
  }, { timeout: 8000 });
}

async function expectAccessible(route, who) {
  await renderPage(route, who);
  const problems = await findA11yProblems(document.body);
  expect(problems, `Accessibility problems on ${route}:\n${problems.join("\n")}`).toEqual([]);
}

const PAGES = [
  ["/", null], ["/login", null], ["/register", null], ["/opportunities", null], ["/opportunities/o1", null],
  ["/document-templates", null], ["/guidance", null], ["/forgot-password", null],
  [`/reset-password?token=${"a".repeat(64)}`, null], ["/verify-email?token=bad", null],
  ["/dashboard", student], ["/applications", student], ["/document-studio", student],
  ["/document-studio?tab=requests", student], ["/saved", student], ["/orders", student], ["/checkout/o1", student],
  ["/assistant", student], ["/notifications", student], ["/settings", student],
  ["/admin", admin], ["/admin/users", admin], ["/admin/orders", admin], ["/admin/pricing", admin],
  ["/admin/activity", admin], ["/admin/dev-inbox", admin],
];

describe("accessibility (axe, WCAG 2.1 A/AA)", () => {
  for (const [route, who] of PAGES) {
    const label = who ? `${route} (${who.role})` : `${route} (visitor)`;
    it(label, async () => expectAccessible(route, who), 20000);
  }
});

// Dialogs and menus only exist after a click, so they are opened first, then checked.
describe("accessibility of opened dialogs and menus", () => {
  const check = async (label) => {
    const problems = await findA11yProblems(document.body);
    expect(problems, `Accessibility problems (${label}):\n${problems.join("\n")}`).toEqual([]);
  };

  it("Document Studio: the new request dialog", async () => {
    const user = userEvent.setup();
    await renderPage("/document-studio", student);
    await user.click(screen.getByRole("button", { name: /New request/ }));
    await screen.findByLabelText(/Request title/);
    await check("new request dialog");
  }, 20000);

  it("the notification panel", async () => {
    const user = userEvent.setup();
    await renderPage("/dashboard", student);
    await user.click(screen.getByRole("button", { name: /Notifications, 1 unread/ }));
    await screen.findByText("See all notifications");
    await check("notification panel");
  }, 20000);

  it("My Applications: an expanded card and the 'add application' dialog", async () => {
    const user = userEvent.setup();
    await renderPage("/applications", student);
    await user.click(screen.getByRole("button", { name: "Show details" }));
    await screen.findByLabelText("New checklist item");
    await check("expanded application");
    await user.click(screen.getByRole("button", { name: /Add application/ }));
    await screen.findByLabelText(/Programme or scholarship/);
    await check("add application dialog");
  }, 20000);

  it("Settings: the delete-account dialog", async () => {
    const user = userEvent.setup();
    await renderPage("/settings", student);
    await user.click(screen.getByRole("button", { name: "Delete account" }));
    await screen.findByLabelText("Type DELETE to confirm");
    await check("delete account dialog");
  }, 20000);

  it("the mobile menu", async () => {
    const user = userEvent.setup();
    await renderPage("/opportunities", student);
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    await screen.findByText(/Signed in as/);
    await check("mobile menu");
  }, 20000);

  it("Admin: the document review window", async () => {
    const user = userEvent.setup();
    await renderPage("/admin/documents?tab=requests", admin);
    await user.click(await screen.findByRole("button", { name: /Review/ }));
    await screen.findByLabelText("Review status");
    await check("admin review window");
  }, 20000);
});
