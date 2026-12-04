// Feature 1: the study profile form, the recommendations page and the dashboard panel.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StudyProfileForm from "../components/settings/StudyProfileForm";
import RecommendationsPage from "./RecommendationsPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";
import { renderApp, student } from "../test/app";

const EMPTY = { degree: "", fields: [], countries: [], ieltsScore: null, funding: "", updatedAt: null };

describe("Study profile form", () => {
  it("collects degree, fields, countries, score and funding, and saves them", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /account/study-profile": { body: { profile: EMPTY, complete: false } },
      "GET /opportunities/filters": { body: { countries: ["Germany", "Japan", "Canada"] } },
      "PUT /account/study-profile": ({ body }) => ({ body: { message: "Study profile saved.", profile: { ...body, updatedAt: "2026-12-05T00:00:00Z" }, complete: true } }),
    });
    renderWithRoutes(<StudyProfileForm />);
    await user.selectOptions(await screen.findByLabelText("Degree you want to study"), "master");
    await user.selectOptions(screen.getByLabelText("Funding you need"), "fully-funded");
    await user.type(screen.getByLabelText("Fields of study (up to 5)"), "Computer Science{Enter}");
    await user.type(screen.getByLabelText("Fields of study (up to 5)"), "computer science{Enter}"); // a duplicate is ignored
    expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(1);
    await user.click(screen.getByRole("checkbox", { name: "Germany" }));
    await user.type(screen.getByLabelText("IELTS score (or equivalent)"), "6.5");
    await user.click(screen.getByRole("button", { name: "Save study profile" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Saved. Your recommendations are updated.");
    expect(fake.calls.find((c) => c.method === "PUT").body).toEqual({
      degree: "master", fields: ["Computer Science"], countries: ["Germany"], ieltsScore: 6.5, funding: "fully-funded",
    });
  });

  it("an empty score is sent as 'no score', and the server's reason is shown", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /account/study-profile": { body: { profile: EMPTY, complete: false } },
      "GET /opportunities/filters": { body: { countries: [] } },
      "PUT /account/study-profile": { status: 400, body: { message: "Choose up to 5 countrys" } },
    });
    renderWithRoutes(<StudyProfileForm />);
    await user.click(await screen.findByRole("button", { name: "Save study profile" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Choose up to 5");
    expect(fake.calls.find((c) => c.method === "PUT").body.ieltsScore).toBe(null);
  });
});

describe("Recommendations", () => {
  it("lists matches with the reasons they fit", async () => {
    await renderApp("/recommendations", student);
    expect(await screen.findByRole("link", { name: "DAAD Master Scholarship" })).toHaveAttribute("href", "/opportunities/o1");
    const why = screen.getByRole("list", { name: "Why it fits" });
    for (const text of ["Your field: Computer Science", "Master's level", "In Germany", "Fully funded", "Your English score is enough (needs 6.5)", "Open to Bangladeshi applicants"]) {
      expect(within(why).getByText(text)).toBeInTheDocument();
    }
  });

  it("without a profile, it explains how to get recommendations", async () => {
    fakeBackend({ "GET /account/recommendations": { body: { profileSet: false, recommendations: [] } } });
    renderWithRoutes(<RecommendationsPage />, { route: "/recommendations", path: "/recommendations" });
    expect(await screen.findByRole("link", { name: "Set up your study profile" })).toHaveAttribute("href", "/settings#study-profile");
  });

  it("the dashboard shows the top recommendations", async () => {
    await renderApp("/dashboard", student);
    expect(await screen.findByRole("heading", { name: "Recommended for you" })).toBeInTheDocument();
    expect(await screen.findByText("Your field: Computer Science")).toBeInTheDocument();
  });
});
