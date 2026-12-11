// Admin -> AI assistant: which AI is in use, keys shown as yes/no only, switching the AI, and the
// test chat (answers shown as a student would see them, with who answered).
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, admin, aiSettings } from "../../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);

describe("Admin AI assistant", () => {
  it("shows the AI in use, its backup and which keys exist; an AI without a key can't be chosen", async () => {
    await renderApp("/admin/ai", admin);
    expect(screen.getByRole("heading", { level: 1, name: "AI assistant" })).toBeInTheDocument();
    const now = await screen.findByRole("region", { name: "In use now" });
    expect(within(now).getByText("ChatGPT")).toBeInTheDocument();
    expect(within(now).getByText("Model: gpt-5.4-mini")).toBeInTheDocument();
    expect(within(now).getByText(/Backup: Gemini \(free\)/)).toBeInTheDocument();
    expect(within(now).getByText("OpenAI (ChatGPT): key found")).toBeInTheDocument();
    expect(within(now).getByText("Anthropic (Claude): no key")).toBeInTheDocument();

    expect(screen.getByRole("radio", { name: /ChatGPT/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Claude/ })).toBeDisabled();
    // Save is never greyed out: pressed with nothing new chosen, it says what to do.
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert")).toHaveTextContent("ChatGPT is already chosen. Click the AI you want above (for example Gemini), then press Save.");
    expect(screen.getByText("Saved choice")).toBeInTheDocument();
  }, 20000);

  it("switches the AI to Gemini", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/ai", admin, {
      routes: { "PUT /admin/ai": { body: { ...aiSettings, provider: "gemini", chosen: "gemini", backup: null } } },
    });
    await user.click(await screen.findByRole("radio", { name: /Gemini/ }));
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText(/Saved\. Students now get: Gemini/)).toBeInTheDocument();
    expect(sent(fake, "PUT", "/admin/ai")[0].body).toEqual({ provider: "gemini" });
  }, 20000);

  it("test chat: sends the question with the chosen AI and language, and says who answered", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/admin/ai", admin, {
      routes: {
        "POST /admin/ai/test": {
          body: { mode: "gemini", backupFor: "openai", reply: "DAAD offers scholarships in Germany.", links: [{ label: "DAAD", to: "/opportunities/o1" }], suggestions: [], sources: [] },
        },
      },
    });
    await user.selectOptions(await screen.findByLabelText("Try with"), "openai");
    await user.selectOptions(screen.getByLabelText("Student's language"), "bn");
    expect(screen.getByText(/cost money/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Test question"), "Scholarships in Germany?");
    await user.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("DAAD offers scholarships in Germany.")).toBeInTheDocument();
    expect(screen.getByText("Answered by Gemini, because ChatGPT could not answer.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /DAAD/ })).toHaveAttribute("href", "/opportunities/o1");
    expect(sent(fake, "POST", "/admin/ai/test")[0].body).toEqual({
      messages: [{ role: "user", content: "Scholarships in Germany?" }], provider: "openai", language: "bn",
    });
  }, 20000);

  it("test chat: an error keeps the question so it can be sent again", async () => {
    const user = userEvent.setup();
    await renderApp("/admin/ai", admin, {
      routes: { "POST /admin/ai/test": { status: 429, body: { message: "Too many test messages. Please try again in an hour." } } },
    });
    await user.type(await screen.findByLabelText("Test question"), "Hello?");
    await user.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Too many test messages. Please try again in an hour.")).toBeInTheDocument();
    expect(screen.getByLabelText("Test question")).toHaveValue("Hello?");
  }, 20000);
});
