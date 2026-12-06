import mongoose from "mongoose";
import DocumentRequest, { REQUEST_STATUSES, SERVICE_TYPES } from "../models/documentRequest.js";
import { DOCUMENT_PURPOSES, DOCUMENT_TYPES } from "../models/documentTemplate.js";
import User from "../models/user.js";
import { adminUpdateDocumentRequestSchema } from "../validators/documentRequestValidators.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { isOwnPrivateFile } from "../middleware/uploadMiddleware.js";
import { deleteUploadIfUnused, privateFileInfo } from "../utils/fileUsage.js";
import Order, { PAYABLE_STATUSES } from "../models/order.js";
import { notify } from "../utils/notify.js";

const STUDIO_LINK = "/document-studio?tab=requests";

// Decides which notification (if any) the applicant gets after an admin saves a review.
// before: the request before saving; after: after saving; data: the fields that were sent.
async function notifyApplicantOfReview(before, after, data, previousCorrectedUrl) {
  const userId = after.user?._id || after.user;
  const title = after.title;
  const statusChanged = data.status !== undefined && data.status !== before.status;
  const fileAdded = Boolean(data.correctedFile?.fileUrl) && data.correctedFile.fileUrl !== previousCorrectedUrl;
  const hasFile = Boolean(after.correctedFile?.fileUrl);
  // Text is written in the applicant's language by notify() (t = their translator).
  const lockedNote = (t) => (after.paymentStatus === "unpaid" ? t("review.locked") : "");

  if (statusChanged && after.status === "needs-info") {
    await notify(userId, {
      type: "request-status",
      title: (t) => t("review.needsInfo.title", { title }),
      message: (t) => t("review.needsInfo.message", { title }),
      link: STUDIO_LINK,
      email: true,
    });
  } else if (statusChanged && after.status === "in-review") {
    await notify(userId, {
      type: "request-status",
      title: (t) => t("review.inReview.title", { title }),
      message: (t) => t("review.inReview.message", { title }),
      link: STUDIO_LINK,
    });
  } else if (statusChanged && after.status === "completed") {
    await notify(userId, {
      type: "request-status",
      title: (t) => t("review.completed.title", { title }),
      message: (t) => t("review.completed.message", { title }) +
        (hasFile ? t("review.completed.fileReady") + lockedNote(t) : t("review.completed.readFeedback")),
      link: STUDIO_LINK,
      email: true,
    });
    return; // the "file ready" news is already included above
  }

  if (fileAdded) {
    await notify(userId, {
      type: "request-file",
      title: (t) => t("review.file.title", { title }),
      message: (t) => t(after.serviceType === "make" ? "review.file.newMessage" : "review.file.correctedMessage", { title }) + lockedNote(t),
      link: STUDIO_LINK,
      email: true,
    });
  }
}
import { text, stripUndefined } from "../utils/requestHelpers.js";
import { audit, changedFields } from "../utils/audit.js";

// ---------- helpers ----------

// ---------- ADMIN handlers (protected by protect + adminOnly) ----------

// GET /api/admin/document-requests?search=&serviceType=&documentType=&purpose=&status=&page=
export const listAdminDocumentRequests = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 10;
    const search = text(req.query.search);
    const serviceType = text(req.query.serviceType);
    const documentType = text(req.query.documentType);
    const purpose = text(req.query.purpose);
    const status = text(req.query.status);

    const filter = {};
    if (SERVICE_TYPES.includes(serviceType)) filter.serviceType = serviceType;
    if (DOCUMENT_TYPES.includes(documentType)) filter.documentType = documentType;
    if (DOCUMENT_PURPOSES.includes(purpose)) filter.purpose = purpose;
    if (REQUEST_STATUSES.includes(status)) filter.status = status;

    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" };
      const matchingUsers = await User.find({
        $or: [{ fullName: pattern }, { email: pattern }],
      })
        .select("_id")
        .lean();
      const userIds = matchingUsers.map((u) => u._id);

      filter.$or = [
        { title: pattern },
        { targetOpportunity: pattern },
        { "userFile.fileName": pattern },
        ...(userIds.length > 0 ? [{ user: { $in: userIds } }] : []),
      ];
    }

    const [requests, total, statusCounts, serviceCounts] = await Promise.all([
      DocumentRequest.find(filter)
        .populate("user", "fullName email")
        .populate("templateId", "title documentType purpose")
        .populate("reviewedBy", "fullName email")
        .sort({ priority: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      DocumentRequest.countDocuments(filter),
      DocumentRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      DocumentRequest.aggregate([{ $group: { _id: "$serviceType", count: { $sum: 1 } } }]),
    ]);

    const byStatus = Object.fromEntries(statusCounts.map((s) => [s._id, s.count]));
    const byService = Object.fromEntries(serviceCounts.map((s) => [s._id, s.count]));
    const totalAll = Object.values(byStatus).reduce((sum, count) => sum + count, 0);

    res.json({
      requests,
      total,
      page,
      pages: Math.ceil(total / limit) || 1,
      counts: {
        total: totalAll,
        pending: byStatus.pending || 0,
        inReview: byStatus["in-review"] || 0,
        needsInfo: byStatus["needs-info"] || 0,
        completed: byStatus.completed || 0,
        byService: {
          check: byService.check || 0,
          correction: byService.correction || 0,
          make: byService.make || 0,
        },
      },
    });
  } catch (error) {
    console.error("Admin document requests error:", error.message);
    res.status(500).json({ message: "Could not load document review requests" });
  }
};

// GET /api/admin/document-requests/:id
export const getAdminDocumentRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request id" });
    }
    const request = await DocumentRequest.findById(req.params.id)
      .populate("user", "fullName email")
      .populate("templateId", "title documentType purpose fileUrl fileName")
      .populate("reviewedBy", "fullName email");
    if (!request) return res.status(404).json({ message: "Document request not found" });
    res.json({ request });
  } catch (error) {
    console.error("Get document request error:", error.message);
    res.status(500).json({ message: "Could not load document request" });
  }
};

// PUT /api/admin/document-requests/:id
export const updateAdminDocumentRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request id" });
    }
    const result = adminUpdateDocumentRequestSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    const data = stripUndefined(result.data);
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "Nothing to update" });
    }

    const existing = await DocumentRequest.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: "Document request not found" });

    const previousCorrectedUrl = existing.correctedFile?.fileUrl || "";

    // SECURITY: a returned file is either the one already saved on this request (unchanged), or a
    // NEW private file uploaded by this admin. This stops a request from being pointed at another
    // applicant's private draft, which would hand that draft to the wrong person.
    if (data.correctedFile && data.correctedFile.fileUrl !== previousCorrectedUrl) {
      if (!(await isOwnPrivateFile(data.correctedFile.fileUrl, req.user._id))) {
        return res.status(400).json({ message: "Please upload the returned file again before saving." });
      }
      data.correctedFile = {
        fileUrl: data.correctedFile.fileUrl,
        fileName: data.correctedFile.fileName,
        ...(await privateFileInfo(data.correctedFile.fileUrl)), // real size and type from storage
      };
    } else if (data.correctedFile) {
      // Unchanged: keep the stored details exactly as they are.
      data.correctedFile = existing.correctedFile.toObject();
    }

    const request = await DocumentRequest.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          ...data,
          reviewedBy: req.user._id,
          reviewedAt: new Date(),
        },
      },
      { returnDocument: "after", runValidators: true }
    )
      .populate("user", "fullName email")
      .populate("templateId", "title documentType purpose")
      .populate("reviewedBy", "fullName email");

    // Tell the applicant what changed (in-app; important changes also by email).
    await notifyApplicantOfReview(existing, request, data, previousCorrectedUrl);

    // Clean up a replaced or removed returned file if nothing anywhere still points to it.
    const nextCorrectedUrl = data.correctedFile === null ? "" : data.correctedFile?.fileUrl;
    if (
      data.correctedFile !== undefined &&
      previousCorrectedUrl &&
      previousCorrectedUrl !== nextCorrectedUrl
    ) {
      await deleteUploadIfUnused(previousCorrectedUrl);
    }

    await audit(req, { action: "request.review", targetType: "document-request", targetId: request._id, summary: `Reviewed "${request.title}"${existing.status !== request.status ? ` (${existing.status} → ${request.status})` : ""}`, details: { changed: changedFields(data), statusFrom: existing.status, statusTo: request.status, score: data.score } });
    res.json({ request });
  } catch (error) {
    console.error("Update document request error:", error.message);
    res.status(500).json({ message: "Could not update the document review" });
  }
};

// DELETE /api/admin/document-requests/:id
export const deleteAdminDocumentRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid request id" });
    }
    const request = await DocumentRequest.findByIdAndDelete(req.params.id);
    if (!request) return res.status(404).json({ message: "Document request not found" });

    await Promise.all([
      deleteUploadIfUnused(request.userFile?.fileUrl),
      deleteUploadIfUnused(request.correctedFile?.fileUrl),
      // An unpaid order can no longer be paid. A PAID order is left as it is: refunds are a
      // deliberate admin decision, made on the Orders page.
      Order.updateMany(
        { documentRequest: request._id, status: { $in: PAYABLE_STATUSES } },
        { $set: { status: "cancelled", cancelledAt: new Date() } }
      ),
    ]);

    await audit(req, { action: "request.delete", targetType: "document-request", targetId: request._id, summary: `Deleted document request "${request.title}"` });
    res.json({ message: "Document request deleted" });
  } catch (error) {
    console.error("Delete document request error:", error.message);
    res.status(500).json({ message: "Could not delete the document request" });
  }
};
