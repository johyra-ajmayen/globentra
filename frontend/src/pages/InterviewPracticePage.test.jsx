// Visa interview practice page (Phase 5): choose a country, answer (feedback with a score), skip,
// see the result (only the score is saved), Bangla, and speaking where the browser supports it.
import { describe, it, expect, afterEach, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student } from "../test/app";

const sent = (fake, method, path) => fake.calls.filter((c) => c.method === method && c.path === path);
const demoFeedback = { mode: "mock", score: 4, good: ["You covered: Who pays, and how much."], improve: ["Add: Proof you can show (bank statements, letters)."], note: "Demo check: automatic rules." };

afterEach(() => { delete window.webkitSpeechRecognition; });

describe("Visa interview practice", () => {
  it("the banner explains the practice before it starts, then steps aside for the questions", async () => {
    const user = userEvent.setup();
    await renderApp("/interview-practice", student);
    expect(await screen.findByText("Only your score is saved")).toBeInTheDocument();
    expect(screen.getByText("Type or speak your answers")).toBeInTheDocument();
    await user.click(await screen.findByRole("radio", { name: "United States" }));
    await user.click(screen.getByRole("button", { name: "Start practice for United States" }));
    await screen.findByText("Question 1 of 3");
    expect(screen.queryByText("Only your score is saved")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Visa interview practice" })).toBeInTheDocument();
  });

  it("practises a country: feedback with a score after an answer, skipping, then the result is saved", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/interview-practice", student, {
      routes: {
        "POST /interview/feedback": { body: demoFeedback },
        "POST /interview/practices": ({ body }) => ({ status: 201, body: { practice: { ...body, _id: "ip1" } } }),
      },
    });
    expect(screen.getByRole("heading", { level: 1, name: "Visa interview practice" })).toBeInTheDocument();
    const startButton = screen.getByRole("button", { name: "Start practice" });
    expect(startButton).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "United States" }));
    await user.click(screen.getByRole("button", { name: "Start practice for United States" }));

    // 3 of the fake questions fit (the 4th is for Germany); the "why" question comes first, with the country filled in.
    expect(await screen.findByRole("heading", { level: 2, name: "Why do you want to study in the United States?" })).toBeInTheDocument();
    expect(screen.getByText("Question 1 of 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Get feedback" })).toBeDisabled();
    await user.type(screen.getByLabelText("Your answer"), "Because the programme in data science fits my thesis work.");
    await user.click(screen.getByRole("button", { name: "Get feedback" }));

    expect(await screen.findByText("Score: 4 out of 5")).toBeInTheDocument();
    expect(screen.getByText("You covered: Who pays, and how much.")).toBeInTheDocument();
    expect(screen.getByText("A good answer covers")).toBeInTheDocument();
    expect(sent(fake, "POST", "/interview/feedback")[0].body).toEqual({
      key: "general-why-country", country: "United States", answer: "Because the programme in data science fits my thesis work.", language: "en",
    });

    await user.click(screen.getByRole("button", { name: "Next question" }));
    expect(await screen.findByText("Question 2 of 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Skip this question" }));
    await user.click(screen.getByRole("button", { name: "End practice" }));

    expect(await screen.findByRole("heading", { name: "Your result: United States" })).toBeInTheDocument();
    expect(screen.getByText("4 out of 5")).toBeInTheDocument();
    expect(screen.getByText("Skipped")).toBeInTheDocument();
    expect(await screen.findByText("Saved to your practice history.")).toBeInTheDocument();
    // Only the numbers are saved, never the answers. The practice ended after 2 of 3 questions.
    expect(sent(fake, "POST", "/interview/practices")[0].body).toEqual({ country: "United States", questions: 3, answered: 1, score: 4 });
  }, 30000);

  it("ending the practice while feedback is shown still counts that answer", async () => {
    const user = userEvent.setup();
    const fake = await renderApp("/interview-practice?country=Germany", student, {
      routes: {
        "POST /interview/feedback": { body: { ...demoFeedback, score: 1 } },
        "POST /interview/practices": ({ body }) => ({ status: 201, body: { practice: body } }),
        "POST /interview/report": { raw: "docx" },
      },
    });
    await user.click(screen.getByRole("button", { name: "Start practice for Germany" }));
    await user.type(await screen.findByLabelText("Your answer"), "My father will pay.");
    await user.click(screen.getByRole("button", { name: "Get feedback" }));
    await screen.findByText("Score: 1 out of 5");
    await user.click(screen.getByRole("button", { name: "End practice" }));
    expect(await screen.findByText("1 out of 5")).toBeInTheDocument();
    await screen.findByText("Saved to your practice history.");
    expect(sent(fake, "POST", "/interview/practices")[0].body).toMatchObject({ answered: 1, score: 1 });

    // The report: the questions, the answer and its feedback go to the server, which returns a Word file.
    const createUrl = vi.fn(() => "blob:report");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() }));
    await user.click(screen.getByRole("button", { name: "Download report" }));
    await waitFor(() => expect(createUrl).toHaveBeenCalled());
    const [report] = sent(fake, "POST", "/interview/report");
    expect(report.body).toMatchObject({ country: "Germany", language: "en" });
    expect(report.body.results[0]).toMatchObject({ answer: "My father will pay.", score: 1, good: demoFeedback.good, improve: demoFeedback.improve });
  }, 20000);

  it("opens with the country from a country guide, and shows past practices", async () => {
    await renderApp("/interview-practice?country=Germany", student, {
      routes: { "GET /interview/practices": { body: { practices: [{ _id: "p1", country: "Japan", questions: 8, answered: 8, score: 3.5, createdAt: "2026-12-01T10:00:00Z" }] } } },
    });
    expect(screen.getByRole("radio", { name: "Germany" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("button", { name: "Start practice for Germany" })).toBeEnabled();
    expect(await screen.findByText("Your recent practices")).toBeInTheDocument();
    expect(screen.getByText("3.5/5")).toBeInTheDocument();
  }, 20000);

  it("in Bangla: the question stays in English (as in the interview) with a Bangla version below", async () => {
    const user = userEvent.setup();
    await renderApp("/interview-practice?country=Germany", student, { lang: "bn" });
    await user.click(screen.getByRole("button", { name: "জার্মানি-এর জন্য অনুশীলন শুরু করুন" }));
    expect(await screen.findByRole("heading", { level: 2, name: "Why do you want to study in Germany?" })).toBeInTheDocument();
    expect(screen.getByText(/আপনি কেন জার্মানি-এ পড়তে চান\?/)).toBeInTheDocument();
    expect(screen.getByText("প্রশ্ন ১ / ৪")).toBeInTheDocument();
  }, 20000);

  it("speaking: where the browser can turn speech into text, the words go into the answer box", async () => {
    const user = userEvent.setup();
    let engine;
    window.webkitSpeechRecognition = vi.fn(function Recognition() {
      engine = this;
      this.start = vi.fn();
      this.stop = vi.fn();
      this.abort = vi.fn();
    });
    await renderApp("/interview-practice?country=Germany", student);
    await user.click(screen.getByRole("button", { name: "Start practice for Germany" }));
    await user.click(await screen.findByRole("button", { name: "Speak your answer" }));
    expect(engine.lang).toBe("en-US");
    expect(screen.getByText(/Listening/)).toBeInTheDocument();
    engine.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: "I chose Germany for its research" }], { isFinal: true })] });
    await waitFor(() => expect(screen.getByLabelText("Your answer")).toHaveValue("I chose Germany for its research"));
    await user.click(screen.getByRole("button", { name: "Stop listening" }));
    expect(engine.stop).toHaveBeenCalled();
  }, 20000);

  it("without speech support there is no microphone button", async () => {
    const user = userEvent.setup();
    await renderApp("/interview-practice?country=Germany", student);
    await user.click(screen.getByRole("button", { name: "Start practice for Germany" }));
    await screen.findByLabelText("Your answer");
    expect(screen.queryByRole("button", { name: "Speak your answer" })).not.toBeInTheDocument();
  }, 20000);
});
