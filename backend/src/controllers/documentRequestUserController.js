import mongoose from "mongoose";
import DocumentRequest from "../models/documentRequest.js";
import { createDocumentRequestSchema } from "../validators/documentRequestUserValidators.js";
import { deleteLocalUpload } from "../middleware/uploadMiddleware.js";

// ---------- helpers ----------

function formatZodError(error) {
  return error.issues.map((i) => i.message).join("; ");
}

// ---------- POST /api/document-requests ----------
// Submit a new document check / correction / make-one request.
// Protected: any logged-in user (not admin-only).
export async function createDocumentRequest(req, res) {
  const parsed = createDocumentRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: formatZodError(parsed.error) });
  }

  const { serviceType, documentType, purpose, title, targetOpportunity, templateId,
    userNotes, userFile, targetDeadline, priority } = parsed.data;

  // "check" and "correction" expect the user to supply an uploaded file; "make" does not require one.
  if ((serviceType === "check" || serviceType === "correction") && !userFile?.fileUrl) {
    return res.status(400).json({
      message: "Please upload your document draft for a check or correction request.",
    });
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
    userFile: userFile || null,
    targetDeadline: targetDeadline ? new Date(targetDeadline) : null,
    priority,
    status: "pending",
  });

  res.status(201).json({ message: "Request submitted successfully", request });
}

// ---------- GET /api/document-requests ----------
// List the calling user's own requests, paginated.
export async function listMyDocumentRequests(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  // Optional filters the user can use to narrow the list
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.serviceType) filter.serviceType = req.query.serviceType;
  if (req.query.documentType) filter.documentType = req.query.documentType;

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
}

// ---------- GET /api/document-requests/:id ----------
// Fetch the full detail of one request, including admin feedback, corrected file and checklist.
// Users can only see their own requests.
export async function getMyDocumentRequest(req, res) {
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
}

// ---------- DELETE /api/document-requests/:id ----------
// Cancel and remove a request, but only while it is still pending.
// In-review or completed requests cannot be deleted by the user.
export async function deleteMyDocumentRequest(req, res) {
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

  // The record is gone, so remove its uploaded files too. Otherwise they stay
  // in backend/uploads forever with no document pointing at them.
  deleteLocalUpload(request.userFile?.fileUrl);
  deleteLocalUpload(request.correctedFile?.fileUrl);

  await request.deleteOne();
  res.json({ message: "Request cancelled successfully" });
}
