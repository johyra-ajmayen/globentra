import mongoose from "mongoose";
import DocumentRequest, { REQUEST_STATUSES, SERVICE_TYPES, MAX_REPLIES } from "../models/documentRequest.js";
import { DOCUMENT_TYPES } from "../models/documentTemplate.js";
import {
  createDocumentRequestSchema,
  replyDocumentRequestSchema,
} from "../validators/documentRequestUserValidators.js";
import { isOwnPrivateFile, mimeForPath } from "../middleware/uploadMiddleware.js";
import { keyForStoredPath, sendFile, signedDownloadLink, statFile } from "../utils/storage.js";
import { deleteUploadIfUnused, privateFileInfo } from "../utils/fileUsage.js";
import { createOrderForRequest, usesSslcommerz } from "../utils/payments.js";
import Order, { PAYABLE_STATUSES } from "../models/order.js";
import { notifyAdmins } from "../utils/notify.js";

const ADMIN_QUEUE_LINK = "/admin/documents?tab=requests";
const SERVICE_NAMES = { check: "document check", correction: "correction", make: "drafting" };
import { text } from "../utils/requestHelpers.js";
import { hasAdminAccess } from "../middleware/authMiddleware.js";

// ---------- helpers ----------

function formatZodError(error) {
  return error.issues.map((i) => i.message).join("; ");
}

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
      if (!(await isOwnPrivateFile(userFile.fileUrl, req.user._id))) {
        return res.status(400).json({ message: "Please upload your file again before submitting." });
      }
      // Size and type come from the real file on disk, not from the browser.
      storedFile = { fileUrl: userFile.fileUrl, fileName: userFile.fileName, ...(await privateFileInfo(userFile.fileUrl)) };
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

    // Paid services get an order. The amount comes from the admin's price list on the server.
    // Free services (no active price) return no order and work exactly as before.
    let order = null;
    try {
      order = await createOrderForRequest(request);
    } catch (orderError) {
      await request.deleteOne(); // never leave a paid service without its order
      throw orderError;
    }
    if (order) {
      request.paymentStatus = "unpaid";
      await request.save();
    }

    // Let the team know (in-app, for every admin).
    await notifyAdmins({
      type: "request-new",
      // Each admin reads it in their own language.
      title: (t, lang) => t("admin.newRequest.title", { service: lang === "en" ? SERVICE_NAMES[serviceType] || serviceType : t(`service.${serviceType}`) }),
      message: (t) => t("admin.newRequest.message", { name: req.user.fullName, title, awaiting: order ? t("admin.newRequest.awaiting") : "" }),
      link: ADMIN_QUEUE_LINK,
    });

    res.status(201).json({
      message: order ? "Request submitted. Please complete payment so our team can start." : "Request submitted successfully",
      request,
      order,
    });
  } catch (error) {
    console.error("Create document request error:", error.message);
    res.status(500).json({ message: "Could not submit your request" });
  }
}

// ---------- GET /api/document-requests ----------
// List the calling user's own requests, paginated.
// The three groups on "My Requests" (each request is in exactly one):
// - action:   the student must do something (answer the team's question, or pay);
// - progress: waiting for the team (pending / in review);
// - ready:    finished and available.
const NEEDS_ACTION = { $or: [{ status: "needs-info" }, { paymentStatus: "unpaid" }] };
export const REQUEST_VIEWS = {
  action: NEEDS_ACTION,
  progress: { status: { $in: ["pending", "in-review"] }, paymentStatus: { $ne: "unpaid" } },
  ready: { status: "completed", paymentStatus: { $nin: ["unpaid", "refunded"] } }, // refunded = file no longer available
};

export async function listMyDocumentRequests(req, res) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    // Optional filters, accepted only when they are one of the known values
    const own = { user: req.user._id };
    const filter = { ...own };
    const status = text(req.query.status);
    const serviceType = text(req.query.serviceType);
    const documentType = text(req.query.documentType);
    const view = text(req.query.view);
    if (REQUEST_STATUSES.includes(status)) filter.status = status;
    if (SERVICE_TYPES.includes(serviceType)) filter.serviceType = serviceType;
    if (DOCUMENT_TYPES.includes(documentType)) filter.documentType = documentType;
    if (Object.hasOwn(REQUEST_VIEWS, view)) Object.assign(filter, REQUEST_VIEWS[view]);

    // Requests that need the student's action come first, then the newest.
    const ordered = await DocumentRequest.aggregate([
      { $match: filter },
      { $addFields: { needsAction: { $cond: [{ $or: [{ $eq: ["$status", "needs-info"] }, { $eq: ["$paymentStatus", "unpaid"] }] }, 1, 0] } } },
      { $sort: { needsAction: -1, createdAt: -1, _id: -1 } },
      { $skip: skip },
      { $limit: limit },
      { $project: { _id: 1 } },
    ]);
    const ids = ordered.map((row) => row._id);

    const [found, total, action, progress, ready, all] = await Promise.all([
      // Show the template title so the user can see which template they based it on
      DocumentRequest.find({ _id: { $in: ids } }).populate("templateId", "title documentType purpose"),
      DocumentRequest.countDocuments(filter),
      DocumentRequest.countDocuments({ ...own, ...REQUEST_VIEWS.action }),
      DocumentRequest.countDocuments({ ...own, ...REQUEST_VIEWS.progress }),
      DocumentRequest.countDocuments({ ...own, ...REQUEST_VIEWS.ready }),
      DocumentRequest.countDocuments(own),
    ]);
    const byId = new Map(found.map((doc) => [String(doc._id), doc]));
    const requests = ids.map((id) => byId.get(String(id))).filter(Boolean);

    res.json({ requests, total, page, limit, pages: Math.ceil(total / limit), summary: { action, progress, ready, all } });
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

// ---------- Who may open a request's private file ----------
// Returns { file } when the signed-in person may open it, or { status, message } when not.
// Allowed for the request's owner and for admins only. The finished document of a PAID service
// is unlocked by payment (admins can always open it).
async function findAllowedFile(req) {
  const { id, kind } = req.params;
  if (!mongoose.isValidObjectId(id)) return { status: 400, message: "Invalid request id" };
  if (kind !== "draft" && kind !== "corrected") return { status: 404, message: "Not found" };

  const request = await DocumentRequest.findById(id).select("user userFile correctedFile paymentStatus");
  const isOwner = request && String(request.user) === String(req.user._id);
  const isAdmin = hasAdminAccess(req.user); // an admin without two-step sign-in is treated like anyone else
  // The same "not found" answer for "missing" and "not yours", so ids cannot be probed.
  if (!request || (!isOwner && !isAdmin)) return { status: 404, message: "File not found" };

  if (kind === "corrected" && !isAdmin && ["unpaid", "refunded"].includes(request.paymentStatus)) {
    return {
      status: 402,
      message: request.paymentStatus === "refunded"
        ? "This order was refunded, so the document is no longer available."
        : "Please complete payment to download your document.",
    };
  }

  const file = kind === "draft" ? request.userFile : request.correctedFile;
  const key = keyForStoredPath(file?.fileUrl);
  if (!key) return { status: 404, message: "File not found" };
  return { file, key };
}

// ---------- GET /api/document-requests/:id/files/:kind ----------
// Sends the applicant's draft ("draft") or the returned file ("corrected") for on-screen viewing.
// Owner or admin only; private files are never served any other way.
export async function downloadDocumentRequestFile(req, res) {
  try {
    const allowed = await findAllowedFile(req);
    if (allowed.status) return res.status(allowed.status).json({ message: allowed.message });
    // Personal documents must never be stored by shared caches or proxies.
    const sent = await sendFile(res, allowed.key, {
      fileName: allowed.file.fileName || "document",
      contentType: mimeForPath(allowed.file.fileUrl),
      cacheControl: "private, no-store",
    });
    if (!sent) res.status(404).json({ message: "File not found" });
  } catch (error) {
    console.error("Download document request file error:", error.message);
    if (!res.headersSent) res.status(500).json({ message: "Could not download the file" });
  }
}

// ---------- GET /api/document-requests/:id/files/:kind/link ----------
// A short-lived signed link (a few minutes) that downloads the file directly. Same checks as above.
export async function documentRequestFileLink(req, res) {
  try {
    const allowed = await findAllowedFile(req);
    if (allowed.status) return res.status(allowed.status).json({ message: allowed.message });
    if (!(await statFile(allowed.key))) return res.status(404).json({ message: "File not found" });
    const link = await signedDownloadLink(allowed.key, {
      fileName: allowed.file.fileName || "document",
      contentType: mimeForPath(allowed.file.fileUrl),
    });
    res.set("Cache-Control", "private, no-store");
    res.json(link);
  } catch (error) {
    console.error("Document request file link error:", error.message);
    res.status(500).json({ message: "Could not prepare the download" });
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
      if (!(await isOwnPrivateFile(userFile.fileUrl, req.user._id))) {
        return res.status(400).json({ message: "Please upload your file again before sending." });
      }
      request.userFile = { fileUrl: userFile.fileUrl, fileName: userFile.fileName, ...(await privateFileInfo(userFile.fileUrl)) };
    }

    request.replies.push({ message, replacedFile: Boolean(userFile) });
    request.status = "pending";
    await request.save();

    // The old draft is no longer used by this request: remove it if it was this user's
    // own private file and nothing else points at it.
    if (userFile && previousDraftUrl && previousDraftUrl !== userFile.fileUrl
      && (await isOwnPrivateFile(previousDraftUrl, req.user._id))) {
      await deleteUploadIfUnused(previousDraftUrl);
    }

    await notifyAdmins({
      type: "request-reply",
      title: (t) => t("admin.reply.title", { title: request.title }),
      message: (t) => t("admin.reply.message", { name: req.user.fullName, newDraft: userFile ? t("admin.reply.newDraft") : "" }),
      link: ADMIN_QUEUE_LINK,
    });

    await request.populate("templateId", "title documentType purpose");
    res.json({ message: "Reply sent", request });
  } catch (error) {
    console.error("Reply to document request error:", error.message);
    res.status(500).json({ message: "Could not send your reply" });
  }
}

// ---------- DELETE /api/document-requests/:id ----------
export const PAID_CANCEL_MESSAGE = "This request is already paid. To cancel it and get your money back, please contact us; our team will refund it.";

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

    // With SSLCommerz, a payment is real money: it can only be returned through the SSLCommerz
    // merchant panel. So a PAID request is not cancelled here (which would claim a refund that
    // never happened); the team refunds it and records that in Admin -> Orders.
    if (usesSslcommerz() && (await Order.exists({ documentRequest: request._id, status: "paid" }))) {
      return res.status(409).json({ message: PAID_CANCEL_MESSAGE });
    }

    // Delete the record FIRST, so the usage check below no longer counts it.
    await request.deleteOne();

    // Its order: an unpaid one is cancelled; a paid one (simulated payments only, see above) is
    // refunded, because the team had not started yet. Orders are kept as records.
    const now = new Date();
    await Order.updateMany(
      { documentRequest: request._id, status: { $in: PAYABLE_STATUSES } },
      { $set: { status: "cancelled", cancelledAt: now } }
    );
    const refunded = await Order.updateMany(
      { documentRequest: request._id, status: "paid" },
      { $set: { status: "refunded", refundedAt: now, refundReason: "Request cancelled before review" } }
    );

    // SECURITY: a user may only cause deletion of a private file they uploaded themselves.
    // Older records may point at shared "/uploads/..." files, which are never deleted from here.
    const draftUrl = request.userFile?.fileUrl;
    if (draftUrl && (await isOwnPrivateFile(draftUrl, req.user._id))) {
      await deleteUploadIfUnused(draftUrl);
    }
    // A returned file can only have been set by an admin; remove it if nothing else uses it.
    await deleteUploadIfUnused(request.correctedFile?.fileUrl);

    res.json({
      message: refunded.modifiedCount
        ? "Request cancelled. Your payment has been refunded."
        : "Request cancelled successfully",
    });
  } catch (error) {
    console.error("Cancel document request error:", error.message);
    res.status(500).json({ message: "Could not cancel the request" });
  }
}
