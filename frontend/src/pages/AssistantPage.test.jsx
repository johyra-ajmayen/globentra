// The AI guide page: labelled honestly as demo or real AI (Claude), and a demo answer given
// because the AI was unavailable is marked as such.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import AssistantPage from "./AssistantPage";
import { fakeBackend, renderWithRoutes } from "../test/utils";

const render = () => renderWithRoutes(<AssistantPage />, { route: "/assistant", path: "/assistant" });

describe("AI guide page", () => {
  it("demo mode: says it is a demo, not a live AI", async () => {
    fakeBackend({ "GET /assistant/status": { body: { mode: "mock", demo: true, available: true } } });
    render();
    expect(await screen.findByText("Demo")).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent("It is not a live AI.");
  });

  it("Claude: says a real AI answers and that AI can make mistakes; shows the answer and its links", async () => {
    const user = userEvent.setup();
    const fake = fakeBackend({
      "GET /assistant/status": { body: { mode: "claude", demo: false, available: true } },
      "POST /assistant/chat": { body: {
        reply: "GLOBENTRA lists the DAAD Development-Related Postgraduate Courses.", mode: "claude",
        links: [{ label: "DAAD Development-Related Postgraduate Courses", to: "/opportunities/o1" }],
        sources: [{ label: "GLOBENTRA opportunity listings", to: "/opportunities" }], suggestions: [],
      } },
    });
    render();
    expect(await screen.findByText("AI · Claude")).toBeInTheDocument();
    expect(screen.queryByText("Demo")).not.toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(/written by Claude.*AI can make mistakes/);

    await user.type(screen.getByLabelText("Your question"), "Fully funded master's in Germany?");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("GLOBENTRA lists the DAAD Development-Related Postgraduate Courses.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /DAAD Development-Related/ })).toHaveAttribute("href", "/opportunities/o1");
    expect(screen.queryByText(/could not answer just now/)).not.toBeInTheDocument();
    expect(fake.calls.find((c) => c.method === "POST").body).toEqual({ messages: [{ role: "user", content: "Fully funded master's in Germany?" }] });
  });

  it("an answer from the built-in guide (AI unavailable) is marked as such", async () => {
    const user = userEvent.setup();
    fakeBackend({
      "GET /assistant/status": { body: { mode: "claude", demo: false, available: true } },
      "POST /assistant/chat": { body: { reply: "Here are 2 published opportunities.", mode: "mock", fallback: true, links: [], sources: [], suggestions: [] } },
    });
    render();
    await user.type(await screen.findByLabelText("Your question"), "scholarships in the UK");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText(/The AI could not answer just now/)).toBeInTheDocument();
  });
});
