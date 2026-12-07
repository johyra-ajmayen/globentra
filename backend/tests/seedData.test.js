// The sample listings in src/seed/data must pass the same checks as the admin form, so
// `npm run import:opportunities` can import every one of them. No database is used.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { opportunityCreateSchema } from "../src/validators/opportunityValidators.js";
import { listingCompleteness } from "../src/utils/listingCompleteness.js";

const folder = new URL("../src/seed/data/", import.meta.url);
const files = readdirSync(folder).filter((f) => f.endsWith(".json"));
const items = files.flatMap((f) => JSON.parse(readFileSync(new URL(f, folder), "utf8")).map((item) => ({ file: f, item })));
const CATEGORIES = ["scholarships", "fellowships-internships", "exchange-programs", "online-courses", "conferences-grants", "university-programs", "undergraduate-admissions", "masters-programs", "phd-research", "fully-funded", "partially-funded"];

test("every sample listing passes the admin validation and uses existing categories", () => {
  assert.ok(items.length > 30);
  for (const { file, item } of items) {
    const parsed = opportunityCreateSchema.safeParse(item);
    assert.ok(parsed.success, `${file}: ${item.title}: ${parsed.success ? "" : parsed.error.issues[0].message}`);
    for (const c of item.categories || []) assert.ok(CATEGORIES.includes(c), `${item.title}: unknown category ${c}`);
    if (item.cgpaMin != null) assert.ok(item.cgpaMin <= (item.cgpaScale ?? 4), item.title);
  }
});

test("official links are unique (the importer uses them to skip existing listings)", () => {
  const links = items.map(({ item }) => item.officialLink);
  assert.equal(new Set(links).size, links.length);
});

test("the university programmes fill in the matching data", () => {
  const programmes = items.filter(({ item }) => item.type === "university").map(({ item }) => item);
  assert.ok(programmes.length >= 6);
  for (const p of programmes) {
    assert.ok(p.costCurrency, `${p.title}: currency`);
    assert.ok(p.subjects.length && p.degreeLevels.length, p.title);
    assert.ok(listingCompleteness(p).score >= 60, `${p.title}: ${listingCompleteness(p).score}%`);
  }
});
