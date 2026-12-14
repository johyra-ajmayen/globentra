import Opportunity from "../models/opportunity.js";
import Homepage from "../models/homepage.js";
import DocumentTemplate from "../models/documentTemplate.js";
import DocumentRequest from "../models/documentRequest.js";
import SupportTicket from "../models/supportTicket.js";
import ServiceInterest from "../models/serviceInterest.js";
import { deleteStoredFile, mimeForPath } from "../middleware/uploadMiddleware.js";
import { keyForStoredPath, listFiles, statFile } from "./storage.js";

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
    SupportTicket.countDocuments({ "messages.attachment.fileUrl": storedPath }), // Phase 5: ticket attachments
    ServiceInterest.countDocuments({ "messages.attachment.fileUrl": storedPath }), // enquiry attachments
  ]);
  return counts.reduce((sum, count) => sum + count, 0);
}

// Deletes an uploaded file only when no record anywhere still uses it.
// Call it AFTER the record that used to point at the file has been changed or deleted.
export async function deleteUploadIfUnused(storedPath) {
  if (!storedPath) return;
  // Wait for the deletion to finish, so the file is really gone when the request answers.
  if ((await countFileUsage(storedPath)) === 0) await deleteStoredFile(storedPath);
}

// Size and MIME type read from the real stored file, so we never have to trust
// the numbers a browser sends us.
export async function privateFileInfo(storedPath) {
  const info = await statFile(keyForStoredPath(storedPath));
  return { fileSize: info?.size ?? 0, fileType: mimeForPath(storedPath) };
}

// ---------- Cleanup of abandoned private uploads ----------
// A file is uploaded first and attached to a request a moment later. If the person closes
// the form instead of submitting, the file is never used. This removes private files that
// are older than a day and that no request points at.
const ONE_DAY = 24 * 60 * 60 * 1000;

export async function cleanupOrphanPrivateUploads({ olderThanMs = ONE_DAY } = {}) {
  let removed = 0;
  for (const file of await listFiles("private/")) {
    if (!file.lastModified || Date.now() - file.lastModified.getTime() < olderThanMs) continue;
    const storedPath = `/${file.key}`;
    if ((await countFileUsage(storedPath)) === 0) {
      await deleteStoredFile(storedPath);
      removed += 1;
    }
  }
  return removed;
}
