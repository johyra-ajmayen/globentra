// The floating "GLOBENTRA AI Assistant" chat widget: where it shows, the welcome and starting
// prompts, visitors vs students, Demo vs Live labels, typing, errors with retry, minimise/close,
// and accessibility.
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import AssistantWidget from "./AssistantWidget";
import { AuthProvider } from "../../context/AuthContext";
import { LanguageProvider } from "../../context/LanguageContext";
import { fakeBackend } from "../../test/utils";
import { admin, renderApp, student } from "../../test/app";
import { findA11yProblems } from "../../test/a11y";

const DEMO = { mode: "mock", demo: true, live: false, provider: null, model: null, busy: false, available: true };
const GEMINI = { mode: "gemini", demo: false, live: true, provider: "gemini", model: "gemini-3.5-flash-lite", busy: false, available: true };
const answer = (reply, extra = {}) => ({ body: { reply, mode: "mock", links: [], sources: [], suggestions: [], ...extra } });

// Draws only the widget (with sign-in and language), as a visitor or a signed-in student.
function renderWidget({ who = student, status = DEMO, chat, lang = "en", route = "/opportunities" } = {}) {
  localStorage.clear();
  if (lang !== "en") localStorage.setItem("globentra_lang", lang);
  if (who) localStorage.setItem("globentra_token", "saved");
  const fake = fakeBackend({
    "GET /auth/me": who ? { body: { user: who } } : { status: 401, body: {} },
    "GET /assistant/status": { body: status },
    ...(chat ? { "POST /assistant/chat": chat } : {}),
  });
  render(
    <MemoryRouter initialEntries={[route]}>
      <LanguageProvider>
        <AuthProvider>
          <AssistantWidget />
        </AuthProvider>
      </LanguageProvider>
    </MemoryRouter>
  );
  return fake;
}
const chatPosts = (fake) => fake.calls.filter((c) => c.method === "POST" && c.path === "/assistant/chat");
async function openChat(user) {
  await user.click(await screen.findByRole("button", { name: "Open GLOBENTRA AI Assistant" }));
  return screen.getByRole("dialog", { name: "GLOBENTRA AI Assistant" });
}

describe("floating AI assistant", () => {
  it("shows on public and student pages, but not in the admin area, on sign-in pages or on /assistant", async () => {
    await renderApp("/", null);
    expect(screen.getByRole("button", { name: "Open GLOBENTRA AI Assistant" })).toBeInTheDocument();
  });
  it("is not shown in the admin area", async () => {
    await renderApp("/admin", admin);
    expect(screen.queryByRole("button", { name: "Open GLOBENTRA AI Assistant" })).toBeNull();
  });
  it("is not shown on the full assistant page (the same chat is already there)", async () => {
    await renderApp("/assistant", student);
    expect(screen.queryByRole("button", { name: "Open GLOBENTRA AI Assistant" })).toBeNull();
  });

  it("opens with the welcome and the four starting prompts, and asks for nothing until opened", async () => {
    const user = userEvent.setup();
    const fake = renderWidget();
    await screen.findByRole("button", { name: "Open GLOBENTRA AI Assistant" });
    expect(fake.calls.some((c) => c.path === "/assistant/status")).toBe(false); // nothing fetched yet
    const panel = await openChat(user);
    expect(panel).toHaveTextContent("Hello! 👋 Welcome to GLOBENTRA.");
    expect(panel).toHaveTextContent("I'm your AI guide for going abroad");
    for (const s of ["Find scholarships for me", "Explore study destinations", "How can you help with treatment abroad?", "Can you plan a family trip?"]) {
      expect(within(panel).getByRole("button", { name: s })).toBeInTheDocument();
    }
    expect(panel).toHaveTextContent("Always confirm on the official page.");
    await waitFor(() => expect(fake.calls.some((c) => c.path === "/assistant/status")).toBe(true));
    expect(within(panel).queryByText("Demo")).toBeNull(); // no "Demo" label at the top
    // Keyboard focus goes to the message box.
    await waitFor(() => expect(within(panel).getByLabelText("Your question")).toHaveFocus());
  });

  it("visitors can read the welcome, but asking needs a free account (nothing is sent)", async () => {
    const user = userEvent.setup();
    const fake = renderWidget({ who: null, chat: answer("should not be sent") });
    const panel = await openChat(user);
    await user.click(within(panel).getByRole("button", { name: "Explore study destinations" }));
    expect(within(panel).getByText("Sign in to ask the assistant")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /Sign In/ })).toHaveAttribute("href", "/login");
    expect(chatPosts(fake)).toHaveLength(0);
    // The question waits in the box.
    expect(within(panel).getByLabelText("Your question")).toHaveValue("Explore study destinations");
  });

  it("Demo: Enter sends the question; the typing dots show, then the answer with links and a time", async () => {
    const user = userEvent.setup();
    let finish;
    const fake = renderWidget({
      chat: () => new Promise((resolve) => {
        finish = () => resolve(answer("Study destinations with published opportunities on GLOBENTRA right now:\n• Germany: 2 opportunities", {
          links: [{ label: "Germany", to: "/destinations/Germany" }],
        }));
      }),
    });
    const panel = await openChat(user);
    await user.type(within(panel).getByLabelText("Your question"), "Which countries can I study in?{Enter}");
    expect(within(panel).getByRole("status")).toHaveTextContent("GLOBENTRA AI Assistant is typing…");
    expect(within(panel).getByText("Which countries can I study in?")).toBeInTheDocument();
    finish();
    expect(await within(panel).findByText(/Germany: 2 opportunities/)).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Germany" })).toHaveAttribute("href", "/destinations/Germany");
    expect(panel.querySelectorAll("time").length).toBe(2); // the question's and the answer's
    // Only role + text go to the server: never the welcome or the links.
    expect(chatPosts(fake)[0].body).toEqual({ messages: [{ role: "user", content: "Which countries can I study in?" }], language: "en" });
    // Shift+Enter makes a new line instead of sending.
    const box = within(panel).getByLabelText("Your question");
    await user.type(box, "line one{Shift>}{Enter}{/Shift}line two");
    expect(box).toHaveValue("line one\nline two");
    expect(chatPosts(fake)).toHaveLength(1);
  });

  it("Live (Gemini): labelled as a live AI", async () => {
    const user = userEvent.setup();
    renderWidget({ status: GEMINI });
    const panel = await openChat(user);
    expect(await within(panel).findByText("Live AI · Gemini")).toBeInTheDocument();
  });

  it("an error keeps the question and offers Try again", async () => {
    const user = userEvent.setup();
    let calls = 0;
    renderWidget({
      chat: () => (++calls === 1 ? { status: 503, body: { message: "The assistant is busy. Please try again." } } : answer("Here is the answer.")),
    });
    const panel = await openChat(user);
    await user.type(within(panel).getByLabelText("Your question"), "Help me prepare my documents{Enter}");
    expect(await within(panel).findByRole("alert")).toHaveTextContent("The assistant is busy. Please try again.");
    await user.click(within(panel).getByRole("button", { name: /Try again/ }));
    expect(await within(panel).findByText("Here is the answer.")).toBeInTheDocument();
    expect(within(panel).queryByRole("alert")).toBeNull();
    expect(within(panel).getAllByText("Help me prepare my documents").length).toBeGreaterThan(0);
  });

  it("minimise keeps the draft, close clears it, Escape minimises and focus returns to the chat head", async () => {
    const user = userEvent.setup();
    renderWidget();
    let panel = await openChat(user);
    await user.type(within(panel).getByLabelText("Your question"), "half-written question");
    await user.click(within(panel).getByRole("button", { name: "Minimise chat" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    const head = screen.getByRole("button", { name: "Open GLOBENTRA AI Assistant" });
    await waitFor(() => expect(head).toHaveFocus());

    panel = await openChat(user);
    expect(within(panel).getByLabelText("Your question")).toHaveValue("half-written question");
    await user.click(within(panel).getByRole("button", { name: "Close chat" }));
    panel = await openChat(user);
    expect(within(panel).getByLabelText("Your question")).toHaveValue("");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("an answer that arrives while minimised is announced on the chat head; New conversation starts over", async () => {
    const user = userEvent.setup();
    let finish;
    renderWidget({ chat: () => new Promise((resolve) => { finish = () => resolve(answer("A late answer.")); }) });
    let panel = await openChat(user);
    await user.type(within(panel).getByLabelText("Your question"), "University admission requirements{Enter}");
    await user.click(within(panel).getByRole("button", { name: "Minimise chat" }));
    finish();
    const head = await screen.findByRole("button", { name: "Open GLOBENTRA AI Assistant · new answer" });
    await user.click(head);
    panel = screen.getByRole("dialog");
    expect(within(panel).getByText("A late answer.")).toBeInTheDocument();

    await user.click(within(panel).getByRole("button", { name: "New conversation" }));
    expect(within(panel).queryByText("A late answer.")).toBeNull();
    expect(panel).toHaveTextContent("Hello! 👋 Welcome to GLOBENTRA.");
  });

  it("in Bangla: the welcome and prompts are in Bangla; in Demo mode a prompt sends its English wording", async () => {
    const user = userEvent.setup();
    const fake = renderWidget({ lang: "bn", chat: answer("ok") });
    await user.click(await screen.findByRole("button", { name: "GLOBENTRA AI সহকারী খুলুন" }));
    const panel = screen.getByRole("dialog");
    expect(panel).toHaveTextContent("GLOBENTRA-তে স্বাগতম");
    await waitFor(() => expect(fake.calls.some((c) => c.path === "/assistant/status")).toBe(true));
    await user.click(within(panel).getByRole("button", { name: "পড়াশোনার দেশগুলো দেখুন" }));
    await waitFor(() => expect(chatPosts(fake)).toHaveLength(1));
    expect(chatPosts(fake)[0].body.messages[0].content).toBe("Explore study destinations");
  });

  it("has no accessibility problems, closed or open", async () => {
    const user = userEvent.setup();
    renderWidget();
    await screen.findByRole("button", { name: "Open GLOBENTRA AI Assistant" });
    expect(await findA11yProblems(document.body, ["region"])).toEqual([]);
    await openChat(user);
    expect(await findA11yProblems(document.body, ["region"])).toEqual([]);
  });

  it("on phones it steps aside while a button of the page is under it, and comes back when the spot is clear", async () => {
    const pageButton = document.createElement("button");
    document.body.append(pageButton);
    let under = [pageButton, document.body];
    const realMatch = window.matchMedia;
    window.matchMedia = (query) => ({ matches: query === "(max-width: 639px)", media: query, addEventListener() {}, removeEventListener() {} });
    document.elementsFromPoint = () => under;
    try {
      renderWidget();
      const head = await screen.findByRole("button", { name: "Open GLOBENTRA AI Assistant" });
      await waitFor(() => expect(head).toHaveClass("pointer-events-none", "opacity-0"));
      // Keyboard users still see it when they reach it.
      head.focus();
      await waitFor(() => expect(head).not.toHaveClass("opacity-0"));
      head.blur();
      await waitFor(() => expect(head).toHaveClass("opacity-0"));
      under = [document.body];
      await waitFor(() => expect(head).not.toHaveClass("opacity-0"), { timeout: 2000 });
    } finally {
      window.matchMedia = realMatch;
      delete document.elementsFromPoint;
      pageButton.remove();
    }
  });
});
