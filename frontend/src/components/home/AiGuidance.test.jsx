// The homepage's AI section: honestly labelled "Demo" or "Live AI", following the server.
import { describe, it, expect } from "vitest";
import { screen } from "@testing-library/react";
import { AuthProvider } from "../../context/AuthContext";
import AiGuidance from "./AiGuidance";
import { fakeBackend, renderWithRouter } from "../../test/utils";

const render = () => renderWithRouter(<AuthProvider><AiGuidance /></AuthProvider>);

describe("Homepage AI section", () => {
  it("says Demo when no live AI is connected", async () => {
    fakeBackend({ "GET /assistant/status": { body: { mode: "mock", demo: true, live: false, provider: null, model: null, busy: false, available: true } } });
    render();
    expect(await screen.findByText("Demo")).toBeInTheDocument();
    expect(screen.queryByText("Live AI")).not.toBeInTheDocument();
  });

  it("says Live AI when Gemini (or Claude) answers", async () => {
    fakeBackend({ "GET /assistant/status": { body: { mode: "gemini", demo: false, live: true, provider: "gemini", model: "gemini-3.5-flash-lite", busy: false, available: true } } });
    render();
    expect(await screen.findByText("Live AI")).toBeInTheDocument();
    expect(screen.queryByText("Demo")).not.toBeInTheDocument();
  });
});
