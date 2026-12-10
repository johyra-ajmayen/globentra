// Admin -> Interview questions (Phase 5): the list with its states, editing a built-in question
// (points and keywords), adding one, hiding, and deleting an added question.
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin } from "../../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Admin interview questions", () => {
  it("lists the questions with their state and filters by country", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/interview-questions", admin);
    expect(screen.getByRole("heading", { name: "Interview questions" })).toBeInTheDocument();
    const added = screen.getByText("Which city will you live in?").closest("li");
    expect(within(added).getByText("Added")).toBeInTheDocument();
    expect(within(added).getByText("Hidden")).toBeInTheDocument();
    expect(within(added).getByRole("button", { name: /^Show:/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Germany" }));
    expect(screen.getByText("How will you cover your living costs in Germany?")).toBeInTheDocument();
    expect(screen.queryByText("Which city will you live in?")).not.toBeInTheDocument();
  }, 20000);

  it("edits a built-in question: wording, points and keywords are sent", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/interview-questions", admin, {
      routes: { "PUT /admin/interview-questions/de-blocked-account": ({ body }) => ({ body: { question: { key: "de-blocked-account", builtIn: true, edited: true, ...body } } }) },
    });
    await user.click(screen.getByRole("button", { name: "Edit: How will you cover your living costs in Germany?" }));
    const question = screen.getByLabelText("Question (English)");
    await user.clear(question);
    await user.type(question, "How will you pay for living costs in Germany?");
    const keywords = screen.getByLabelText("Keywords");
    await user.clear(keywords);
    await user.type(keywords, "blocked account, Sperrkonto");
    await user.click(screen.getByRole("button", { name: "Add a point" }));
    await user.type(screen.getByLabelText("Point 2 (English)"), "Specific amounts");
    await user.click(screen.getAllByLabelText("Check for numbers and names instead of keywords")[1]);
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Question saved.")).toBeInTheDocument();
    expect(sent(fake, "PUT", "/admin/interview-questions/de-blocked-account")[0].body).toEqual({
      country: "Germany", topic: "funding", textEn: "How will you pay for living costs in Germany?", textBn: "জার্মানিতে থাকার খরচ কীভাবে চালাবেন?", hidden: false,
      points: [
        { en: "Your blocked account or other proof", bn: "", keywords: ["blocked account", "Sperrkonto"], details: false },
        { en: "Specific amounts", bn: "", keywords: [], details: true },
      ],
    });
  }, 20000);

  it("adds a question, and deletes an added one after asking", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/interview-questions", admin, {
      routes: {
        "POST /admin/interview-questions": ({ body }) => ({ status: 201, body: { question: { key: "custom-2", builtIn: false, ...body } } }),
        "DELETE /admin/interview-questions/custom-1": { body: { message: "Question deleted" } },
      },
    });
    await user.click(screen.getByRole("button", { name: "Add a question" }));
    await user.type(screen.getByLabelText("Country"), "Sweden");
    await user.type(screen.getByLabelText("Question (English)"), "Why Sweden?");
    await user.click(screen.getByRole("button", { name: "Add question" }));
    expect(await screen.findByText("Question added.")).toBeInTheDocument();
    expect(sent(fake, "POST", "/admin/interview-questions")[0].body).toMatchObject({ country: "Sweden", topic: "other", textEn: "Why Sweden?", points: [] });

    await user.click(screen.getByRole("button", { name: "Delete: Which city will you live in?" }));
    await user.click(await screen.findByRole("button", { name: "Delete" }));
    expect(await screen.findByText("Question deleted.")).toBeInTheDocument();
    expect(sent(fake, "DELETE", "/admin/interview-questions/custom-1")).toHaveLength(1);
  }, 20000);
});
