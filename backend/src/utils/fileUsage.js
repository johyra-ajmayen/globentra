import fs from "fs";
import path from "path";
import Opportunity from "../models/opportunity.js";
import Homepage from "../models/homepage.js";
import DocumentTemplate from "../models/documentTemplate.js";
import DocumentRequest from "../models/documentRequest.js";
import { deleteLocalUpload, privateUploadsDir, PRIVATE_PREFIX } from "../middleware/uploadMiddleware.js";

// Counts every record, in EVERY collection, that still points at this stored file.
// Before this helper existed, each controller only checked its own collection, so a file
// shared by two kinds of records could be deleted while still in use.
export async function countFileUsage(storedPath) {
  if (!storedPath) return 0;
  const counts = await Promise.all([
    Opportunity.countDocuments({ image: storedPath }),
    Homepage.countDocuments({ heroImage: storedPath }),
    DocumentTemplate.countDocuments({ fileUrl: storedPath }),
    DocumentRequest.countDocuments({
      $or: [{ "userFile.fileUrl": storedPath }, { "correctedFile.fileUrl": storedPath }],
    }),
  ]);
  return counts.reduce((sum, count) => sum + count, 0);
}

// Deletes an uploaded file only when no record anywhere still uses it.
// Call it AFTER the record that used to point at the file has been changed or deleted.
export async function deleteUploadIfUnused(storedPath) {
  if (!storedPath) return;
  // Wait for the deletion to finish, so the file is really gone when the request answers.
  if ((await countFileUsage(storedPath)) === 0) await deleteLocalUpload(storedPath);
}

// Size and MIME type read from the real file on disk, so we never have to trust
// the numbers a browser sends us.
const MIME_BY_EXT = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
export function privateFileInfo(storedPath) {
  const full = path.join(privateUploadsDir, path.basename(storedPath));
  const ext = path.extname(full).toLowerCase();
  return { fileSize: fs.statSync(full).size, fileType: MIME_BY_EXT[ext] || "" };
}

// ---------- Cleanup of abandoned private uploads ----------
// A file is uploaded first and attached to a request a moment later. If the person closes
// the form instead of submitting, the file is never used. This removes private files that
// are older than a day and that no request points at.
const ONE_DAY = 24 * 60 * 60 * 1000;

export async function cleanupOrphanPrivateUploads({ olderThanMs = ONE_DAY } = {}) {
  let removed = 0;
  const names = await fs.promises.readdir(privateUploadsDir);
  for (const name of names) {
    const full = path.join(privateUploadsDir, name);
    const stats = await fs.promises.stat(full).catch(() => null);
    if (!stats || !stats.isFile() || Date.now() - stats.mtimeMs < olderThanMs) continue;
    const storedPath = `${PRIVATE_PREFIX}${name}`;
    if ((await countFileUsage(storedPath)) === 0) {
      await fs.promises.unlink(full).catch(() => {});
      removed += 1;
    }
  }
  return removed;
}
