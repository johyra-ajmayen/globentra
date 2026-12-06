import express from "express";
import { rateLimit } from "express-rate-limit";
import { protect } from "../middleware/authMiddleware.js";
import { documentUploadHandler, uploadPrivateDocument, PRIVATE_PREFIX } from "../middleware/uploadMiddleware.js";
import {
  createDocumentRequest,
  listMyDocumentRequests,
  getMyDocumentRequest,
  deleteMyDocumentRequest,
  downloadDocumentRequestFile,
  documentRequestFileLink,
  replyToDocumentRequest,
} from "../controllers/documentRequestUserController.js";

const router = express.Router();

// All routes require a valid login token (but NOT admin-only).
router.use(protect);

// Stops one account from filling the server's disk with uploads.
// Counted per logged-in user (not per IP), because "protect" has already identified them.
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 20,                // 20 uploads per user per hour
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user._id}`,
  message: { message: "Too many uploads. Please try again in an hour." },
});

// Upload a user's draft document (PDF/DOC/DOCX, max 10 MB) into PRIVATE storage.
// Returns { fileUrl, fileName, fileSize, fileType } to embed in the submission body.
router.post("/upload", uploadLimiter, documentUploadHandler(uploadPrivateDocument, PRIVATE_PREFIX));

// Submit a new request (check / correction / make one)
router.post("/", createDocumentRequest);

// List the calling user's own requests
router.get("/", listMyDocumentRequests);

// View the draft or the returned file (owner or admin only), or get a short-lived signed
// download link for it (same checks)
router.get("/:id/files/:kind", downloadDocumentRequestFile);
router.get("/:id/files/:kind/link", documentRequestFileLink);

// Answer a "needs-info" request (message + optional new draft); it goes back to "pending"
router.post("/:id/reply", replyToDocumentRequest);

// Get one request with full admin feedback (checklist, corrected file, score)
router.get("/:id", getMyDocumentRequest);

// Cancel a pending request
router.delete("/:id", deleteMyDocumentRequest);

export default router;
