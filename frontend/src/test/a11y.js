// Accessibility checking for tests, using axe-core (the engine behind many accessibility tools).
import axe from "axe-core";

// WCAG 2.1 levels A and AA, plus axe's "best practice" rules.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"];

// Rules a simulated browser cannot judge reliably:
// - color-contrast: jsdom has no real styles or layout, so contrast must be checked in a real browser.
const DISABLED = { "color-contrast": { enabled: false } };

// Runs axe on the page and returns readable problem descriptions (an empty list means "no problems").
export async function findA11yProblems(root = document.body, extraDisabled = []) {
  const rules = { ...DISABLED };
  for (const id of extraDisabled) rules[id] = { enabled: false };
  const results = await axe.run(root, { runOnly: { type: "tag", values: TAGS }, rules, resultTypes: ["violations"] });
  return results.violations.map((v) => {
    const where = v.nodes
      .slice(0, 3)
      .map((n) => `    at ${n.target.join(" ")}: ${n.failureSummary.replace(/\s+/g, " ").trim()}`)
      .join("\n");
    return `${v.id} [${v.impact}] ${v.help}\n${where}`;
  });
}
