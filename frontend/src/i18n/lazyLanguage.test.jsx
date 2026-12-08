// Only the active language is downloaded (Phase 2, task 12): Bangla arrives when it is used.
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LanguageProvider, useLanguage } from "../context/LanguageContext";
import {
  isLanguageLoaded, loadLanguage, serverMessageInBangla, translate, unloadLanguageForTests,
} from "./translate";

function Probe() {
  const { t, lang, setLang } = useLanguage();
  return (
    <>
      <p data-testid="lang">{lang}</p>
      <p>{t("nav.signIn")}</p>
      <button type="button" onClick={() => setLang("bn")}>Bangla</button>
    </>
  );
}

// Other tests expect Bangla to be ready (test/setup.js), so put it back.
afterEach(() => loadLanguage("bn"));

describe("loading only the active language", () => {
  it("English is always there; Bangla is not until it is asked for", async () => {
    unloadLanguageForTests("bn");
    expect(isLanguageLoaded("en")).toBe(true);
    expect(isLanguageLoaded("bn")).toBe(false);
    // Before Bangla arrives, texts and server messages fall back to English.
    expect(translate("bn", "nav.signIn")).toBe("Sign In");
    expect(serverMessageInBangla("Invalid email or password")).toBe("Invalid email or password");

    await loadLanguage("bn");
    expect(translate("bn", "nav.signIn")).toBe("সাইন ইন");
    expect(serverMessageInBangla("Invalid email or password")).toBe("ইমেইল বা পাসওয়ার্ড ভুল");
  });

  it("switching to Bangla downloads it, then shows it (the chosen language stays Bangla meanwhile)", async () => {
    unloadLanguageForTests("bn");
    const user = userEvent.setup();
    render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(screen.getByText("Sign In")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("en");

    await user.click(screen.getByRole("button", { name: "Bangla" }));
    expect(screen.getByTestId("lang")).toHaveTextContent("bn");
    expect(await screen.findByText("সাইন ইন")).toBeInTheDocument();
    expect(isLanguageLoaded("bn")).toBe(true);
    await waitFor(() => expect(document.documentElement.lang).toBe("bn"));
  });

  it("a Bangla choice saved on this device is downloaded when the site opens", async () => {
    unloadLanguageForTests("bn");
    localStorage.setItem("globentra_lang", "bn");
    render(<LanguageProvider><Probe /></LanguageProvider>);
    expect(await screen.findByText("সাইন ইন")).toBeInTheDocument();
  });

  it("asking twice downloads once", async () => {
    unloadLanguageForTests("bn");
    const first = loadLanguage("bn");
    expect(loadLanguage("bn")).toBe(first);
    await first;
    expect(isLanguageLoaded("bn")).toBe(true);
  });
});
