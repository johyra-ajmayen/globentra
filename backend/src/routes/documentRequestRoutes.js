import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { uploadDocument } from "../middleware/uploadMiddleware.js";
import {
  createDocumentRequest,
  listMyDocumentRequests,
  getMyDocumentRequest,
  deleteMyDocumentRequest,
} from "../controllers/documentRequestUserController.js";

const router = express.Router();

// All routes require a valid login token (but NOT admin-only).
router.use(protect);

// Upload a user's draft document (PDF/DOC/DOCX, max 10 MB).
// Returns { fileUrl, fileName, fileSize, fileType } to embed in the submission body.
router.post("/upload", (req, res, next) => {
  uploadDocument(req, res, (err) => {
    if (err) {
      const message =
        err.code === "LIMIT_FILE_SIZE"
          ? "File is too large (max 10 MB)"
          : err.message || "Upload failed";
      return res.status(400).json({ message });
    }
    if (!req.file) {
      return res.status(400).json({ message: "No file received" });
    }
    res.json({
      fileUrl: `/uploads/${req.file.filename}`,
      fileName: req.file.originalname,
      fileSize: req.file.size,
      fileType: req.file.mimetype,
    });
  });
});

// Submit a new request (check / correction / make one)
router.post("/", createDocumentRequest);

// List the calling user's own requests
router.get("/", listMyDocumentRequests);

// Get one request with full admin feedback (checklist, corrected file, score)
router.get("/:id", getMyDocumentRequest);

// Cancel a pending request
router.delete("/:id", deleteMyDocumentRequest);

export default router;
