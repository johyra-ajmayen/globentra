// Feature 1: the study profile form, the recommendations page and the dashboard panel.
import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import userEvent from "@testing-library/user-event";
import StudyProfileForm from "../components/settings/StudyProfileForm";
import RecommendationsPage from "./RecommendationsPage";
import WelcomePage from "./WelcomePage";
import { AuthProvider } from "../context/AuthContext";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { renderApp, student } from "../test/app";

const EMPTY = {
  currentLevel: "", backgroundSubject: "", degree: "", fields: [], countries: [], ieltsScore: null, funding: "",
  cgpa: null, cgpaScale: 4, budgetBdt: null, englishTest: "", englishScore: null, onboardedAt: null, updatedAt: null,
};
const echo = ({ body }) => ({ body: { message: "Study profile saved.", profile: { ...EMPTY, ...body, updatedAt: "2026-12-05T00:00:00Z" }, complete: true, status: { done: true, missing: [] } } });

describe("Study profile form", () => {
  it("collects level, subject, CGPA, goals, English test and budget, and saves them", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /account/study-profile": { body: { profile: EMPTY, complete: false } },
      "GET /opportunities/filters": { body: { countries: ["Germany", "Japan", "Canada"] } },
      "PUT /account/study-profile": echo,
    });
    renderWithRoutes(<StudyProfileForm />);
    await user.selectOptions(await screen.findByLabelText("Where you are now"), "bachelor-done");
    await user.type(screen.getByLabelText("Subject you study or studied"), "Electrical Engineering");
    await user.type(screen.getByLabelText("CGPA or grade"), "3.4");
    await user.selectOptions(screen.getByLabelText("Degree you want to study"), "master");
    await user.selectOptions(screen.getByLabelText("Funding you need"), "fully-funded");
    await user.type(screen.getByLabelText("Fields of study (up to 5)"), "Computer Science{Enter}");
    await user.type(screen.getByLabelText("Fields of study (up to 5)"), "computer science{Enter}"); // a duplicate is ignored
    expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(1);
    await user.click(screen.getByRole("checkbox", { name: "Germany" }));
    expect(screen.queryByLabelText("Your score")).not.toBeInTheDocument(); // no test chosen yet
    await user.selectOptions(screen.getByLabelText("English test"), "toefl");
    expect(screen.getByText("TOEFL iBT total, 0 to 120")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Your score"), "95");
    await user.type(screen.getByLabelText("Yearly budget in taka (tuition + living)"), "2000000");
    await user.click(screen.getByRole("button", { name: "Save study profile" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved. Your recommendations are updated.");
    expect(fake.calls.find((c) => c.method === "PUT").body).toEqual({
      currentLevel: "bachelor-done", backgroundSubject: "Electrical Engineering", cgpa: 3.4, cgpaScale: 4,
      degree: "master", fields: ["Computer Science"], countries: ["Germany"], funding: "fully-funded",
      englishTest: "toefl", englishScore: 95, budgetBdt: 2000000,
    });
  });

  it("a test without a score sends no score; empty numbers are sent as 'not given'; the server's reason is shown", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /account/study-profile": { body: { profile: { ...EMPTY, englishTest: "ielts", englishScore: 6.5 }, complete: false } },
      "GET /opportunities/filters": { body: { countries: [] } },
      "PUT /account/study-profile": { status: 400, body: { message: "Your CGPA cannot be higher than the scale (4)" } },
    });
    renderWithRoutes(<StudyProfileForm />);
    expect(await screen.findByLabelText("Your score")).toHaveValue(6.5);
    await user.selectOptions(screen.getByLabelText("English test"), "moi");
    expect(screen.queryByLabelText("Your score")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save study profile" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("higher than the scale");
    const body = fake.calls.find((c) => c.method === "PUT").body;
    expect(body).toMatchObject({ englishTest: "moi", englishScore: null, cgpa: null, budgetBdt: null });
    expect(body).not.toHaveProperty("updatedAt");
    expect(body).not.toHaveProperty("onboardedAt");
  });
});

describe("Profile step after sign-up", () => {
  it("a new account chooses its services; choosing Study abroad leads to the profile step, which can be skipped", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/register", null, { routes: {
      "POST /auth/register": { body: { token: "t", user: student } },
      "PUT /account/interests": ({ body }) => ({ body: { user: { ...student, serviceInterests: body.interests } } }),
      "GET /account/study-profile": { body: { profile: EMPTY, complete: false, status: { done: false, missing: ["cgpa"] } } },
      "POST /account/study-profile/skip": { body: { profile: EMPTY, complete: false } },
    } });
    await user.type(screen.getByLabelText("Full name"), "Rafi Test");
    await user.type(screen.getByLabelText("Email"), "rafi@test.local");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getAllByRole("button", { name: "Create Account" }).at(-1));
    expect(await screen.findByRole("heading", { name: "What do you need help with?" }, { timeout: 8000 })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Study abroad" }));
    await user.click(screen.getByRole("checkbox", { name: "Relocation and family" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    // Saved in the order of the list on screen.
    expect(fake.calls.find((c) => c.path === "/account/interests").body).toEqual({ interests: ["study", "relocation"] });
    expect(await screen.findByRole("heading", { name: "Tell us about your studies" }, { timeout: 8000 })).toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: "Skip for now" }));
    expect(await screen.findByRole("heading", { name: "Complete your study profile" }, { timeout: 8000 })).toBeInTheDocument();
    expect(fake.calls.some((c) => c.method === "POST" && c.path === "/account/study-profile/skip")).toBe(true);
  }, 30000);

  it("without Study abroad there is no study profile step: it goes straight on", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "PUT /account/interests": ({ body }) => ({ body: { user: { ...student, serviceInterests: body.interests } } }),
      "POST /account/study-profile/skip": { body: { profile: EMPTY, complete: false } },
    });
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={[{ pathname: "/welcome", state: { from: { pathname: "/services/medical", search: "" } } }]}>
          <Routes>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/services/medical" element={<p>Medical page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
    await user.click(await screen.findByRole("checkbox", { name: "Medical treatment abroad" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Medical page")).toBeInTheDocument();
    expect(fake.calls.some((c) => c.path === "/account/study-profile/skip")).toBe(true);
  });

  it("saving the study profile step goes on to where the person was heading", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /account/study-profile": { body: { profile: EMPTY, complete: false } },
      "GET /opportunities/filters": { body: { countries: [] } },
      "PUT /account/study-profile": echo,
      "PUT /account/interests": ({ body }) => ({ body: { user: { ...student, serviceInterests: body.interests } } }),
    });
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={[{ pathname: "/welcome", state: { from: { pathname: "/opportunities/o1", search: "" } } }]}>
          <Routes>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/opportunities/o1" element={<p>Opportunity page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );
    await user.click(await screen.findByRole("checkbox", { name: "Study abroad" }));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.selectOptions(await screen.findByLabelText("Degree you want to study"), "master");
    await user.click(screen.getByRole("button", { name: "Save and continue" }));
    expect(await screen.findByText("Opportunity page")).toBeInTheDocument();
  });
});

describe("Recommendations", () => {
  it("lists matches with the reasons they fit", async () => {
    await renderApp("/recommendations", student);
    expect(await screen.findByRole("link", { name: "DAAD Master Scholarship" })).toHaveAttribute("href", "/opportunities/o1");
    const why = screen.getByRole("list", { name: "Why it fits" });
    for (const text of ["Your field: Computer Science", "Master's level", "In Germany", "Fully funded", "Your IELTS 6.5 meets the 6 minimum", "Your CGPA 3.4 meets the 3.0 minimum", "Within your budget (about 1,666,560 taka a year)", "Open to Bangladeshi applicants"]) {
      expect(within(why).getByText(text)).toBeInTheDocument();
    }
  });

  it("without a profile, it explains how to get recommendations", async () => {
    fakeBackend({ "GET /account/recommendations": { body: { profileSet: false, recommendations: [] } } });
    renderWithRoutes(<RecommendationsPage />, { route: "/recommendations", path: "/recommendations" });
    expect(await screen.findByRole("link", { name: "Set up your study profile" })).toHaveAttribute("href", "/settings#study-profile");
    expect(screen.getByRole("heading", { name: "Get suggestions made for you" })).toBeInTheDocument();
    // It names what is still needed, so a student who only gave their level and CGPA knows what to add.
    expect(screen.getByText(/the degree you want, a field of study, a country, or the subject you studied/)).toBeInTheDocument();
  });

  it("shows what the student is looking for, how strong each match is, and filters by country", async () => {
    const user = userEvent.setup();
    const match = (id, title, country, reasons) => ({ _id: id, title, organization: "Org", country, type: "scholarship", fundingType: "fully-funded", deadline: null, reasons: reasons.map((key) => ({ key, value: key === "country" ? country : "master" })) });
    await renderApp("/recommendations", student, { routes: {
      "GET /account/recommendations": { body: { profileSet: true, recommendations: [
        match("o1", "Strong one", "Germany", ["degree", "country", "funding", "bangladesh", "field"]),
        match("o2", "Good one", "Japan", ["degree", "funding", "bangladesh"]),
        match("o3", "Maybe one", "Japan", ["degree"]),
      ] } },
      "GET /account/study-profile": { body: { complete: true, profile: { ...EMPTY, degree: "master", fields: ["Data Science"], countries: ["Germany"], cgpa: 3.5, englishTest: "ielts", englishScore: 7 } } },
    } });
    const looking = await screen.findByRole("list", { name: "You're looking for" });
    for (const chip of ["Master's", "Data Science", "Germany", "CGPA 3.5", "IELTS 7"]) expect(within(looking).getByText(chip)).toBeInTheDocument();

    expect(within(screen.getByRole("link", { name: "Strong one" }).closest("li")).getByText("Strong match")).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: "Good one" }).closest("li")).getByText("Good match")).toBeInTheDocument();
    expect(within(screen.getByRole("link", { name: "Maybe one" }).closest("li")).getByText("Possible match")).toBeInTheDocument();
    expect(screen.getByText("3 matches for you")).toBeInTheDocument();

    await user.click(within(screen.getByRole("group", { name: "Show matches in" })).getByRole("button", { name: "Japan" }));
    expect(screen.getByText("2 matches for you")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Strong one" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Japan" })).toHaveAttribute("aria-pressed", "true");
  });

  it("when nothing fits, it suggests what to try", async () => {
    fakeBackend({ "GET /account/recommendations": { body: { profileSet: true, recommendations: [] } }, "GET /account/study-profile": { body: { complete: true, profile: EMPTY } } });
    renderWithRoutes(<RecommendationsPage />, { route: "/recommendations", path: "/recommendations" });
    expect(await screen.findByRole("heading", { name: "No open matches right now" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Widen your study profile" })).toHaveAttribute("href", "/settings#study-profile");
    expect(screen.getByRole("link", { name: "Set a search alert" })).toHaveAttribute("href", "/alerts");
  });

  it("the dashboard shows the top recommendations", async () => {
    await renderApp("/dashboard", student);
    expect(await screen.findByRole("heading", { name: "Recommended for you" })).toBeInTheDocument();
    expect(await screen.findByText("Your field: Computer Science")).toBeInTheDocument();
  });

  it("the dashboard asks to complete the profile, naming what is missing", async () => {
    await renderApp("/dashboard", student);
    expect(await screen.findByRole("heading", { name: "Complete your study profile" })).toBeInTheDocument();
    expect(screen.getByText(/Still missing: your subject, CGPA\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Complete profile" })).toHaveAttribute("href", "/settings#study-profile");
  });

  it("a finished profile: no prompt", async () => {
    await renderApp("/dashboard", student, { routes: { "GET /account/study-profile": { body: { profile: EMPTY, complete: true, status: { done: true, missing: [] } } } } });
    expect(await screen.findByRole("heading", { name: "Recommended for you" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Complete your study profile" })).not.toBeInTheDocument();
  });

  it("explains matches in Bangla too, with Bangla digits", async () => {
    await renderApp("/recommendations", student, { lang: "bn" });
    const why = await screen.findByRole("list", { name: "কেন মেলে" });
    expect(within(why).getByText("আপনার সিজিপিএ ৩.৪, ন্যূনতম ৩.০ পূরণ করে")).toBeInTheDocument();
    expect(within(why).getByText("আপনার IELTS ৬.৫, ন্যূনতম ৬ পূরণ করে")).toBeInTheDocument();
  });
});
