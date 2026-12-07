// The starter template files are rebuilt when they are missing (free hosting wipes the disk).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import "./helpers.js"; // sets a temporary UPLOADS_DIR for the tests
import { restoreStarterTemplateFiles } from "../src/utils/starterTemplateFiles.js";
import { TEMPLATES } from "../src/seed/templateLibrary.js";

test("missing starter files are written back; existing files are left alone", async () => {
  const dir = process.env.UPLOADS_DIR;
  fs.mkdirSync(dir, { recursive: true });
  const files = TEMPLATES.map((t) => path.join(dir, `seed-${t.slug}.docx`));
  for (const f of files) fs.rmSync(f, { force: true });

  // One file an admin replaced by hand must not be touched.
  fs.writeFileSync(files[0], "kept as it is");
  assert.equal(await restoreStarterTemplateFiles(), TEMPLATES.length - 1);
  assert.equal(fs.readFileSync(files[0], "utf8"), "kept as it is");

  // The rebuilt files are real Word files (a .docx is a zip: it starts with "PK").
  const rebuilt = fs.readFileSync(files[1]);
  assert.equal(rebuilt.subarray(0, 2).toString(), "PK");

  // Running it again finds nothing missing.
  assert.equal(await restoreStarterTemplateFiles(), 0);
});
