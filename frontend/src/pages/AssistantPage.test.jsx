// The AI guide page: labelled honestly as demo or real AI (Claude), and a demo answer given
// because the AI was unavailable is marked as such.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AssistantPage from "./AssistantPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";

const render = () => renderWithRoutes(<AssistantPage />, { route: "/assistant", path: "/assistant" });

describe("AI guide page", () => {
  it("demo mode: no \"Demo\" label and no note at the top (on request)", async () => {
    fakeBackend({ "GET /assistant/status": { body: { mode: "mock", demo: true, available: true } } });
    render();
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.queryByText("Demo")).not.toBeInTheDocument();
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(screen.queryByText(/It is not a live AI/)).not.toBeInTheDocument();
  });

  it("Claude: says a real AI answers and that AI can make mistakes; shows the answer and its links", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /assistant/status": { body: { mode: "claude", demo: false, live: true, provider: "claude", model: null, busy: false, available: true } },
      "POST /assistant/chat": { body: {
        reply: "GLOBENTRA lists the DAAD Development-Related Postgraduate Courses.", mode: "claude",
        links: [{ label: "DAAD Development-Related Postgraduate Courses", to: "/opportunities/o1" }],
        sources: [{ label: "GLOBENTRA opportunity listings", to: "/opportunities" }], suggestions: [],
      } },
    });
    render();
    expect(await screen.findByText("Live AI · Claude")).toBeInTheDocument();
    expect(screen.queryByText("Demo")).not.toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/written by Claude.*AI can make mistakes/);

    await user.type(screen.getByLabelText("Your question"), "Fully funded master's in Germany?");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("GLOBENTRA lists the DAAD Development-Related Postgraduate Courses.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /DAAD Development-Related/ })).toHaveAttribute("href", "/opportunities/o1");
    expect(screen.queryByText(/could not answer just now/)).not.toBeInTheDocument();
    expect(fake.calls.find((c) => c.method === "POST").body).toEqual({ messages: [{ role: "user", content: "Fully funded master's in Germany?" }], language: "en" });
  });

  it("an answer from the built-in guide (AI unavailable) is marked as such", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /assistant/status": { body: { mode: "claude", demo: false, live: true, provider: "claude", model: null, busy: false, available: true } },
      "POST /assistant/chat": { body: { reply: "Here are 2 published opportunities.", mode: "mock", fallback: true, links: [], sources: [], suggestions: [] } },
    });
    render();
    await user.type(await screen.findByLabelText("Your question"), "scholarships in the UK");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/The AI could not answer just now/)).toBeInTheDocument();
  });
});

// Gemini (free tier): Live label, Google's data-use note, and the "busy" state at the free limit.
describe("AI guide page with Gemini", () => {
  const geminiStatus = { mode: "gemini", demo: false, live: true, provider: "gemini", model: "gemini-3.5-flash-lite", busy: false, available: true };

  it("says a live AI from Google answers, and that the free service may use questions", async () => {
    fakeBackend({ "GET /assistant/status": { body: geminiStatus } });
    render();
    expect(await screen.findByText("Live AI · Gemini")).toBeInTheDocument();
    expect(screen.queryByText("Demo")).not.toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/written by Gemini, an AI from Google.*Google may use it to improve its products/);
  });

  it("at the free limit: the answer and a banner say the built-in guide is answering", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /assistant/status": { body: geminiStatus },
      "POST /assistant/chat": { body: { reply: "Here are 2 published opportunities.", mode: "mock", fallback: true, fallbackReason: "quota", links: [], sources: [], suggestions: [] } },
    });
    render();
    await user.type(await screen.findByLabelText("Your question"), "scholarships in the UK");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/The live AI reached its free limit, so this answer comes from/)).toBeInTheDocument();
    expect(screen.getByText(/The live AI has reached its free limit for now/)).toBeInTheDocument();
  });

  it("when the server already reports the limit, the banner shows straight away", async () => {
    fakeBackend({ "GET /assistant/status": { body: { ...geminiStatus, busy: true } } });
    render();
    expect(await screen.findByText(/The live AI has reached its free limit for now/)).toBeInTheDocument();
  });
});

describe("AI guide page: accessibility of the Live and busy states", () => {
  it("has no axe problems with the Live label and the busy banner", async () => {
    const { findA11yProblems } = await import("../test/a11y");
    fakeBackend({ "GET /assistant/status": { body: { mode: "gemini", demo: false, live: true, provider: "gemini", model: "gemini-3.5-flash-lite", busy: true, available: true } } });
    render();
    await screen.findByText(/The live AI has reached its free limit for now/);
    // "region": drawn without the app layout, so there is no <main> around it here (the real app has one).
    const problems = await findA11yProblems(document.body, ["region"]);
    expect(problems, problems.join("\n")).toEqual([]);
  }, 20000);
});

// Phase 2, task 10: the free first check of an SOP or CV, before the paid human review.
describe("AI guide page: feedback on an SOP or CV", () => {
  const draft = "During my BSc I tested wells in 12 villages. ".repeat(4);

  it("sends pasted text with its kind and language, shows the feedback and the human-review link", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /assistant/status": { body: { mode: "mock", demo: true, available: true } },
      "POST /assistant/feedback": { body: {
        mode: "mock", reply: "First check of your CV: 36 words.\n\nThis is a quick automatic first check.",
        links: [{ label: "Get a human review", to: "/document-studio?service=check" }],
      } },
    });
    render();
    const panel = await screen.findByRole("region", { name: "Get feedback on your SOP or CV" });
    expect(panel).toHaveTextContent(/is not saved/);

    await user.click(screen.getByRole("radio", { name: "CV" }));
    await user.type(screen.getByLabelText("Or paste your text"), draft);
    await user.click(screen.getByRole("button", { name: "Check my document" }));

    expect(await screen.findByText(/First check of your CV: 36 words\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Get a human review/ })).toHaveAttribute("href", "/document-studio?service=check");
    expect(fake.calls.find((c) => c.path === "/assistant/feedback").body).toEqual({ kind: "cv", text: draft.trim(), language: "en" });
  });

  it("checks the draft before sending: too short, or a file type the server refuses", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const fake = fakeBackend({ "GET /assistant/status": { body: { mode: "mock", demo: true, available: true } } });
    render();
    await user.type(await screen.findByLabelText("Or paste your text"), "Too short.");
    await user.click(screen.getByRole("button", { name: "Check my document" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/too short to review/);

    await user.upload(screen.getByLabelText(/Upload a Word \(\.docx\) or text/), new File(["%PDF"], "cv.pdf", { type: "application/pdf" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/copy the text and paste it below/);
    expect(fake.calls.some((c) => c.path === "/assistant/feedback")).toBe(false);
  });

  it("with a live AI, says the text is sent to that AI provider", async () => {
    fakeBackend({ "GET /assistant/status": { body: { mode: "claude", demo: false, live: true, provider: "claude", available: true } } });
    render();
    expect(await screen.findByText(/Your text is sent to Anthropic \(Claude\)/)).toBeInTheDocument();
  });
});
