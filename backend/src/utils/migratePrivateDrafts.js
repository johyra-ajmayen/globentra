// ============================================================================
// One-time migration: move applicants' document files uploaded BEFORE Module 1 out of the
// PUBLIC uploads folder into PRIVATE storage.
//
// Before Module 1, drafts and returned files of document requests were saved in the public
// "uploads" folder, so anyone with the link could open them. New uploads are already private.
// This script moves the old ones.
//
// SAFE BY DEFAULT:
//   npm run migrate:private-drafts                -> DRY RUN: only reports, changes nothing
//   npm run migrate:private-drafts -- --apply     -> really migrates, and writes a log file
//   npm run migrate:private-drafts -- --rollback migration-logs/<file>.json  -> undoes it
//
// How each file is moved:
//   1. COPY it into private storage with an owner-stamped name ("<userId>-<time>-<random>.pdf"),
//      so the Module 1 ownership rules keep working (cancel, reply, re-upload).
//   2. Update the request, but only if it still points at the old path (never overwrites a change).
//   3. Delete the public copy ONLY if nothing in any collection still uses it. Example: an old
//      record created by the pre-Module-1 bug may point at a public TEMPLATE; the template stays.
// Missing files and unexpected file types are skipped and reported, never guessed.
// ============================================================================
import fs from "fs";
import path from "path";
import crypto from "crypto";
import DocumentRequest from "../models/documentRequest.js";
import { privateUploadsDir, PRIVATE_PREFIX, resolveStoredFile } from "../middleware/uploadMiddleware.js";
import { countFileUsage } from "./fileUsage.js";

const FIELDS = ["userFile", "correctedFile"];
const ALLOWED_EXT = new Set([".pdf", ".doc", ".docx"]);
export const LOG_DIR = path.join(process.cwd(), "migration-logs");

// Who "owns" the private copy: the applicant for their draft; for a returned file, the admin who
// reviewed it (falls back to the applicant if unknown). This matches how new uploads are named.
const ownerFor = (request, field) =>
  String(field === "correctedFile" && request.reviewedBy ? request.reviewedBy : request.user);

const newPrivateName = (ownerId, ext) => `${ownerId}-${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`;

// Finds every request file that still lives in the public folder and works out what to do.
export async function planMigration() {
  const requests = await DocumentRequest.find({
    $or: FIELDS.map((field) => ({ [`${field}.fileUrl`]: { $regex: "^/uploads/" } })),
  })
    .select("user reviewedBy userFile correctedFile")
    .lean();

  const items = [];
  for (const request of requests) {
    for (const field of FIELDS) {
      const oldUrl = request[field]?.fileUrl;
      if (!oldUrl || !oldUrl.startsWith("/uploads/")) continue;
      const ext = path.extname(oldUrl).toLowerCase();
      const publicPath = resolveStoredFile(oldUrl);
      let problem = "";
      if (!ALLOWED_EXT.has(ext)) problem = `unexpected file type "${ext || "none"}"`;
      else if (!publicPath || !fs.existsSync(publicPath)) problem = "file not found on disk";
      items.push({ requestId: String(request._id), field, oldUrl, ownerId: ownerFor(request, field), ext, problem });
    }
  }
  return items;
}

// Carries out the plan. Returns the log entries (also written to a file by the CLI).
export async function applyMigration(items) {
  const log = [];
  for (const item of items.filter((i) => !i.problem)) {
    const name = newPrivateName(item.ownerId, item.ext);
    const newUrl = `${PRIVATE_PREFIX}${name}`;
    const privatePath = path.join(privateUploadsDir, name);

    // 1. Copy (never overwrite an existing file).
    await fs.promises.copyFile(resolveStoredFile(item.oldUrl), privatePath, fs.constants.COPYFILE_EXCL);

    // 2. Point the record at the private copy, only if it still points at the old path.
    const result = await DocumentRequest.updateOne(
      { _id: item.requestId, [`${item.field}.fileUrl`]: item.oldUrl },
      { $set: { [`${item.field}.fileUrl`]: newUrl } }
    );
    if (result.modifiedCount !== 1) {
      await fs.promises.unlink(privatePath).catch(() => {}); // the record changed meanwhile: undo the copy
      log.push({ ...item, newUrl: null, status: "skipped: record changed during migration" });
      continue;
    }
    log.push({ ...item, newUrl, status: "migrated", publicDeleted: false });
  }

  // 3. Remove public copies that nothing uses any more (checked AFTER all records were updated).
  for (const oldUrl of new Set(log.filter((e) => e.status === "migrated").map((e) => e.oldUrl))) {
    if ((await countFileUsage(oldUrl)) === 0) {
      await fs.promises.unlink(resolveStoredFile(oldUrl)).catch(() => {});
      for (const entry of log) if (entry.oldUrl === oldUrl) entry.publicDeleted = true;
    }
  }
  return log;
}

// Undoes a migration using its log: restores public files and points records back.
export async function rollbackMigration(log) {
  let restored = 0;
  for (const entry of log.filter((e) => e.status === "migrated")) {
    const publicPath = resolveStoredFile(entry.oldUrl);
    const privatePath = resolveStoredFile(entry.newUrl);
    if (entry.publicDeleted && !fs.existsSync(publicPath) && fs.existsSync(privatePath)) {
      await fs.promises.copyFile(privatePath, publicPath);
    }
    const result = await DocumentRequest.updateOne(
      { _id: entry.requestId, [`${entry.field}.fileUrl`]: entry.newUrl },
      { $set: { [`${entry.field}.fileUrl`]: entry.oldUrl } }
    );
    if (result.modifiedCount === 1) {
      restored += 1;
      if ((await countFileUsage(entry.newUrl)) === 0) await fs.promises.unlink(privatePath).catch(() => {});
    }
  }
  return restored;
}
