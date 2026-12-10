// Visa interview practice (Phase 5): choosing the questions, the result, English country names.
import { describe, it, expect } from "vitest";
import { averageScore, englishCountry, fillCountry, pickQuestions } from "./interview";

const q = (key, country, topic) => ({ key, country, topic });
const bank = [
  q("g-why", "", "purpose"), q("g-course", "", "course"), q("g-uni", "", "university"), q("g-bg", "", "background"),
  q("g-money", "", "funding"), q("g-ties", "", "ties"), q("g-after", "", "plans"), q("g-english", "", "other"),
  q("de-1", "Germany", "funding"), q("de-2", "Germany", "other"), q("uk-1", "United Kingdom", "purpose"),
];
const first = () => 0; // a fixed "random" for repeatable tests

describe("pickQuestions", () => {
  it("takes the country's own questions plus general ones, never another country's, in interview order", () => {
    const picked = pickQuestions(bank, "Germany", 8, first);
    expect(picked).toHaveLength(8);
    const keys = picked.map((x) => x.key);
    expect(keys).toEqual(expect.arrayContaining(["de-1", "de-2"]));
    expect(keys).not.toContain("uk-1");
    expect(new Set(keys).size).toBe(8);
    expect(picked[0].topic).toBe("purpose"); // why you're going comes first
    expect(picked.at(-1).topic).toBe("plans"); // your plans come last
  });

  it("leaves out the general 'why this country' question when the country has its own", () => {
    const keys = pickQuestions(bank, "United Kingdom", 8, first).map((x) => x.key);
    expect(keys[0]).toBe("uk-1");
    expect(keys).not.toContain("g-why");
  });

  it("uses what there is when there are fewer questions than asked for", () => {
    expect(pickQuestions([q("a", "", "purpose"), q("b", "Japan", "other")], "Japan", 8, first).map((x) => x.key)).toEqual(["a", "b"]);
    expect(pickQuestions([q("j1", "Japan", "other"), q("j2", "Japan", "purpose"), q("j3", "Japan", "plans")], "Japan", 8, first)).toHaveLength(3);
  });
});

describe("result and wording", () => {
  it("averages the scored answers only, to one decimal", () => {
    expect(averageScore([4, null, 3, 5])).toBe(4);
    expect(averageScore([4, 3, 3])).toBe(3.3);
    expect(averageScore([null, null])).toBe(null);
  });

  it("puts the country in the question, with 'the' where English needs it", () => {
    expect(fillCountry("Why do you want to study in {country}?", englishCountry("United States"))).toBe("Why do you want to study in the United States?");
    expect(fillCountry("Why {country}?", englishCountry("Germany"))).toBe("Why Germany?");
  });
});
