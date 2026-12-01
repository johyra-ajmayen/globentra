// Unit tests for buildFilter: turning URL query values into a safe MongoDB filter.
// No database is needed. The helper is imported only to set safe test settings.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { stopTestApp } from "./helpers.js";

let buildFilter;
before(async () => {
  ({ buildFilter } = await import("../src/controllers/opportunityController.js"));
});
after(stopTestApp);

test("the public filter always forces status 'published'", () => {
  assert.equal(buildFilter({ status: "draft" }, { publicOnly: true }).status, "published");
});

test("admins may filter by any status", () => {
  assert.equal(buildFilter({ status: "draft" }, { publicOnly: false }).status, "draft");
});

test("MongoDB operators hidden in the URL are ignored (NoSQL injection)", () => {
  const filter = buildFilter(
    { type: { $ne: "x" }, country: { $gt: "" }, status: { $ne: "published" }, search: { $where: "1" } },
    { publicOnly: false }
  );
  assert.deepEqual(filter, {});
});

test("search text is escaped so it cannot act as a regular expression", () => {
  const filter = buildFilter({ search: "a.*(b" }, { publicOnly: true });
  assert.equal(filter.$or[0].title.$regex, "a\\.\\*\\(b");
  assert.equal(filter.$or[0].title.$options, "i");
});

test("category 'none' finds records without categories", () => {
  const filter = buildFilter({ category: "none" }, { publicOnly: true });
  assert.ok(filter.$and);
  assert.equal(filter.categories, undefined);
});

test("verified accepts only 'true' or 'false'", () => {
  assert.equal(buildFilter({ verified: "true" }, { publicOnly: true }).verified, true);
  assert.equal(buildFilter({ verified: "false" }, { publicOnly: true }).verified, false);
  assert.equal(buildFilter({ verified: "maybe" }, { publicOnly: true }).verified, undefined);
});

test("deadline shortcuts build the right date ranges", () => {
  const soon = buildFilter({ deadline: "soon" }, { publicOnly: false }).deadline;
  assert.ok(soon.$gte instanceof Date && soon.$lte instanceof Date);
  assert.ok(buildFilter({ deadline: "overdue" }, { publicOnly: false }).deadline.$lt instanceof Date);
  assert.equal(buildFilter({ deadline: "noddl" }, { publicOnly: false }).deadline, null);
});
