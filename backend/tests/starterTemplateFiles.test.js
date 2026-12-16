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

test("the library has templates for every service, each a valid record with a Word file", async () => {
  const { DOCUMENT_TYPES, DOCUMENT_PURPOSES } = await import("../src/models/documentTemplate.js");
  const purposes = new Set(TEMPLATES.map((t) => t.purpose));
  // Study (scholarship, master's, PhD...), medical, travel, jobs, academic careers, relocation.
  for (const p of ["scholarship", "medical", "travel", "job", "academic", "relocation"]) assert.ok(purposes.has(p), `no template for ${p}`);

  const slugs = new Set();
  for (const t of TEMPLATES) {
    assert.ok(!slugs.has(t.slug), `duplicate slug ${t.slug}`);
    slugs.add(t.slug);
    assert.ok(DOCUMENT_TYPES.includes(t.documentType), `${t.slug}: unknown type ${t.documentType}`);
    assert.ok(DOCUMENT_PURPOSES.includes(t.purpose), `${t.slug}: unknown purpose ${t.purpose}`);
    assert.ok(t.title && t.description && t.guidelines.length && t.docx.sections.length, `${t.slug} is incomplete`);
  }
  // Orders are unique, so the list always shows in the same order.
  assert.equal(new Set(TEMPLATES.map((t) => t.order)).size, TEMPLATES.length);
});
