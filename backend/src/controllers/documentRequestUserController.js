import mongoose from "mongoose";
import DocumentRequest, { REQUEST_STATUSES, SERVICE_TYPES, MAX_REPLIES } from "../models/documentRequest.js";
import { DOCUMENT_TYPES } from "../models/documentTemplate.js";
import {
  createDocumentRequestSchema,
  replyDocumentRequestSchema,
} from "../validators/documentRequestUserValidators.js";
import { isOwnPrivateFile, resolveStoredFile } from "../middleware/uploadMiddleware.js";
import { deleteUploadIfUnused, privateFileInfo } from "../utils/fileUsage.js";

// ---------- helpers ----------

function formatZodError(error) {
  return error.issues.map((i) => i.message).join("; ");
}

// Only accept plain text from the URL (blocks objects like ?status[$ne]=x).
const text = (value) => (typeof value === "string" ? value.trim() : "");

// ---------- POST /api/document-requests ----------
// Submit a new document check / correction / make-one request.
// Protected: any logged-in user (not admin-only).
export async function createDocumentRequest(req, res) {
  try {
    const parsed = createDocumentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: formatZodError(parsed.error) });
    }

    const { serviceType, documentType, purpose, title, targetOpportunity, templateId,
      userNotes, userFile, targetDeadline, priority } = parsed.data;

    // "check" and "correction" expect the user to supply an uploaded file; "make" does not.
    if ((serviceType === "check" || serviceType === "correction") && !userFile?.fileUrl) {
      return res.status(400).json({
        message: "Please upload your document draft for a check or correction request.",
      });
    }

    // SECURITY: the file must be one THIS user uploaded. Without this check a user could attach
    // somebody else's file (or a public template) and later delete it by cancelling the request.
    let storedFile = null;
    if (userFile?.fileUrl) {
      if (!isOwnPrivateFile(userFile.fileUrl, req.user._id)) {
        return res.status(400).json({ message: "Please upload your file again before submitting." });
      }
      // Size and type come from the real file on disk, not from the browser.
      storedFile = { fileUrl: userFile.fileUrl, fileName: userFile.fileName, ...privateFileInfo(userFile.fileUrl) };
    }

    const request = await DocumentRequest.create({
      user: req.user._id,
      serviceType,
      documentType,
      purpose,
      title,
      targetOpportunity,
      templateId: templateId || null,
      userNotes,
      userFile: storedFile,
      targetDeadline: targetDeadline ? new Date(targetDeadline) : null,
      priority,
      status: "pending",
    });

    res.status(201).json({ message: "Request submitted successfully", request });
  } catch (error) {
    console.error("Create document request error:", error.message);
    res.status(500).json({ message: "Could not submit your request" });
  }
}

// ---------- GET /api/document-requests ----------
// List the calling user's own requests, paginated.
export async function listMyDocumentRequests(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    // Optional filters, accepted only when they are one of the known values
    const filter = { user: req.user._id };
    const status = text(req.query.status);
    const serviceType = text(req.query.serviceType);
    const documentType = text(req.query.documentType);
    if (REQUEST_STATUSES.includes(status)) filter.status = status;
    if (SERVICE_TYPES.includes(serviceType)) filter.serviceType = serviceType;
    if (DOCUMENT_TYPES.includes(documentType)) filter.documentType = documentType;

    const [requests, total] = await Promise.all([
      DocumentRequest.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        // Show the template title so the user can see which template they based it on
        .populate("templateId", "title documentType purpose"),
      DocumentRequest.countDocuments(filter),
    ]);

    res.json({ requests, total, page, limit, pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("List my document requests error:", error.message);
    res.status(500).json({ message: "Could not load your requests" });
  }
}

// ---------- GET /api/document-requests/:id ----------
// Fetch the full detail of one request, including admin feedback, corrected file and checklist.
// Users can only see their own requests.
export async function getMyDocumentRequest(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request id" });
    }

    const request = await DocumentRequest.findOne({
      _id: req.params.id,
      user: req.user._id,  // security: never expose another user's request
    }).populate("templateId", "title documentType purpose");

    if (!request) {
      return res.status(404).json({ message: "Request not found" });
    }

    res.json({ request });
  } catch (error) {
    console.error("Get my document request error:", error.message);
    res.status(500).json({ message: "Could not load the request" });
  }
}

// ---------- GET /api/document-requests/:id/files/:kind ----------
// Downloads the applicant's draft ("draft") or the returned file ("corrected").
// Allowed for the request's owner and for admins only. This is the ONLY way to download a
// private file, because the private folder is never served directly.
export async function downloadDocumentRequestFile(req, res) {
  try {
    const { id, kind } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid request id" });
    }
    if (kind !== "draft" && kind !== "corrected") {
      return res.status(404).json({ message: "Not found" });
    }

    const request = await DocumentRequest.findById(id).select("user userFile correctedFile");
    const isOwner = request && String(request.user) === String(req.user._id);
    // The same "not found" answer for "missing" and "not yours", so ids cannot be probed.
    if (!request || (!isOwner && req.user.role !== "admin")) {
      return res.status(404).json({ message: "File not found" });
    }

    const file = kind === "draft" ? request.userFile : request.correctedFile;
    const fullPath = resolveStoredFile(file?.fileUrl);
    if (!fullPath) return res.status(404).json({ message: "File not found" });

    // Personal documents must never be stored by shared caches or proxies.
    res.set("Cache-Control", "private, no-store");
    res.download(fullPath, file.fileName || "document", (error) => {
      if (error && !res.headersSent) res.status(404).json({ message: "File not found" });
    });
  } catch (error) {
    console.error("Download document request file error:", error.message);
    res.status(500).json({ message: "Could not download the file" });
  }
}

// ---------- POST /api/document-requests/:id/reply ----------
// When the team marks a request "needs-info", the applicant answers here, optionally with a
// new draft. The request then goes back to "pending" so the team sees it in their queue again.
export async function replyToDocumentRequest(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request id" });
    }
    const parsed = replyDocumentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: formatZodError(parsed.error) });
    }
    const { message, userFile } = parsed.data;

    // Only the owner can reply (same "not found" answer for missing and not-yours).
    const request = await DocumentRequest.findOne({ _id: req.params.id, user: req.user._id });
    if (!request) return res.status(404).json({ message: "Request not found" });

    if (request.status !== "needs-info") {
      return res.status(400).json({ message: "You can reply only when our team has asked for more information." });
    }
    if (request.replies.length >= MAX_REPLIES) {
      return res.status(400).json({ message: "This request has too many replies. Please submit a new request." });
    }

    // SECURITY: a new draft must be a private file this user uploaded (same rule as submitting).
    const previousDraftUrl = request.userFile?.fileUrl || "";
    if (userFile) {
      if (!isOwnPrivateFile(userFile.fileUrl, req.user._id)) {
        return res.status(400).json({ message: "Please upload your file again before sending." });
      }
      request.userFile = { fileUrl: userFile.fileUrl, fileName: userFile.fileName, ...privateFileInfo(userFile.fileUrl) };
    }

    request.replies.push({ message, replacedFile: Boolean(userFile) });
    request.status = "pending";
    await request.save();

    // The old draft is no longer used by this request: remove it if it was this user's
    // own private file and nothing else points at it.
    if (userFile && previousDraftUrl && previousDraftUrl !== userFile.fileUrl
      && isOwnPrivateFile(previousDraftUrl, req.user._id)) {
      await deleteUploadIfUnused(previousDraftUrl);
    }

    await request.populate("templateId", "title documentType purpose");
    res.json({ message: "Reply sent", request });
  } catch (error) {
    console.error("Reply to document request error:", error.message);
    res.status(500).json({ message: "Could not send your reply" });
  }
}

// ---------- DELETE /api/document-requests/:id ----------
// Cancel and remove a request, but only while it is still pending.
// In-review or completed requests cannot be deleted by the user.
export async function deleteMyDocumentRequest(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request id" });
    }

    const request = await DocumentRequest.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!request) {
      return res.status(404).json({ message: "Request not found" });
    }

    if (request.status !== "pending") {
      return res.status(400).json({
        message: "Only pending requests can be cancelled. Contact support if you need help.",
      });
    }

    // Delete the record FIRST, so the usage check below no longer counts it.
    await request.deleteOne();

    // SECURITY: a user may only cause deletion of a private file they uploaded themselves.
    // Older records may point at shared "/uploads/..." files, which are never deleted from here.
    const draftUrl = request.userFile?.fileUrl;
    if (draftUrl && isOwnPrivateFile(draftUrl, req.user._id)) {
      await deleteUploadIfUnused(draftUrl);
    }
    // A returned file can only have been set by an admin; remove it if nothing else uses it.
    await deleteUploadIfUnused(request.correctedFile?.fileUrl);

    res.json({ message: "Request cancelled successfully" });
  } catch (error) {
    console.error("Cancel document request error:", error.message);
    res.status(500).json({ message: "Could not cancel the request" });
  }
}
