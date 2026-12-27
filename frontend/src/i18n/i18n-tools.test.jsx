// Module 24: the student tools in Bangla (My Applications, Document Studio, AI guide, orders, checkout).
import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, student } from "../test/app";
import { findA11yProblems } from "../test/a11y";

const expectAccessible = async (label) => {
  const problems = await findA11yProblems(document.body);
  expect(problems, `${label}:\n${problems.join("\n")}`).toEqual([]);
};

describe("student tools in Bangla (Module 24)", () => {
  it("My Applications: statuses, progress and the expanded card", async () => {
    const user = userEvent.setup();
    await renderApp("/applications", student, { lang: "bn" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("সব আবেদন, এক জায়গায়।");
    expect(screen.queryByText(/প্রস্তুত$/)).not.toBeInTheDocument(); // no "x/y ready" count on the card
    await user.click(screen.getByRole("button", { name: "DAAD Master Scholarship: অবস্থা প্রস্তুতি চলছে" }));
    const status = screen.getByRole("listbox", { name: "DAAD Master Scholarship: অবস্থা" });
    expect(within(status).getByText("অবস্থা বদলান")).toBeInTheDocument();
    expect(within(status).getByRole("option", { name: /প্রস্তুতি চলছে.*কাগজপত্র তৈরি করছেন/ })).toHaveAttribute("aria-selected", "true");
    await expectAccessible("status menu open");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "বিস্তারিত দেখুন" }));
    expect(await screen.findByLabelText("চেকলিস্টে নতুন কাজ")).toBeInTheDocument();
    await expectAccessible("expanded application");
  }, 20000);

  it("Document Studio: the request card and the request form", async () => {
    const user = userEvent.setup();
    await renderApp("/document-studio?tab=requests", student, { lang: "bn" });
    expect(screen.getByRole("tab", { name: "আমার অনুরোধ" })).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("ডকুমেন্ট যাচাই")).toBeInTheDocument(); // the request card, not the banner
    expect(screen.getByText("তথ্য প্রয়োজন")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /উত্তর পাঠান/ })).toBeInTheDocument(); // the reply form is open

    await user.click(screen.getByRole("button", { name: /নতুন অনুরোধ/ }));
    expect(await screen.findByLabelText(/অনুরোধের শিরোনাম/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "আপনার কী দরকার?" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "সিভি / রেজিউমে" })).toHaveValue("cv");
    await expectAccessible("request form");
  }, 20000);

  it("AI guide: Bangla page with the Bangla welcome and starting prompts", async () => {
    await renderApp("/assistant", student, { lang: "bn" });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("বিদেশযাত্রা নিয়ে জিজ্ঞেস করুন");
    expect(screen.getByText(/GLOBENTRA-তে স্বাগতম/)).toBeInTheDocument();
    // (In Demo mode a tapped prompt sends its English wording: see AssistantWidget.test.jsx.)
    expect(screen.getByRole("button", { name: "আমার জন্য স্কলারশিপ খুঁজুন" })).toBeInTheDocument();
    expect(screen.getByLabelText("আপনার প্রশ্ন")).toBeInTheDocument();
  }, 20000);

  it("orders and checkout", async () => {
    await renderApp("/orders", student, { lang: "bn" });
    expect(screen.getByRole("heading", { name: "আপনার পেমেন্ট" })).toBeInTheDocument();
    expect(screen.getByText("পেমেন্টের অপেক্ষায়")).toBeInTheDocument();
    expect(screen.queryByText(/টেস্ট মোড/)).not.toBeInTheDocument(); // no "test mode" wording
  }, 20000);

  it.each([["/applications"], ["/document-studio"], ["/document-studio?tab=requests"], ["/assistant"], ["/orders"], ["/checkout/o1"]])(
    "%s passes the accessibility checks in Bangla",
    async (route) => {
      await renderApp(route, student, { lang: "bn" });
      await expectAccessible(route);
    },
    20000
  );
});
