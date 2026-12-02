import express from "express";
import { getStats, getUsers, toggleUserStatus, listCategories, createCategory, updateCategory, deleteCategory, listDevEmails, listActivity } from "../controllers/adminController.js";
import {
  listAdminOpportunities,
  getAdminFacets,
  getAdminOpportunity,
  createOpportunity,
  updateOpportunity,
  deleteOpportunity,
} from "../controllers/opportunityController.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";
import {
  uploadImage,
  uploadDocument,
  uploadPrivateDocument,
  documentUploadHandler,
  PRIVATE_PREFIX,
} from "../middleware/uploadMiddleware.js";
import { getAdminHomepage, updateHomepage } from "../controllers/homepageController.js";
import {
  listAdminDocuments,
  createDocument,
  updateDocument,
  deleteDocument,
} from "../controllers/documentController.js";
import {
  listAdminDocumentRequests,
  getAdminDocumentRequest,
  updateAdminDocumentRequest,
  deleteAdminDocumentRequest,
} from "../controllers/documentRequestController.js";
import {
  listAdminPricing,
  saveServicePrice,
  listAdminOrders,
  refundOrder,
} from "../controllers/paymentController.js";
import {
  listAdminGuidance,
  createGuidance,
  updateGuidance,
  deleteGuidance,
} from "../controllers/guidanceController.js";

const router = express.Router();

// Every route in this file needs: logged in (protect) AND admin (adminOnly)
router.use(protect, adminOnly);

router.get("/stats", getStats);
router.get("/users", getUsers);
router.patch("/users/:id/status", toggleUserStatus);

router.get("/opportunities", listAdminOpportunities);
// "facets" MUST come before "/:id". Otherwise "facets" would be read as an id.
router.get("/opportunities/facets", getAdminFacets);
router.get("/opportunities/:id", getAdminOpportunity);
router.post("/opportunities", createOpportunity);
router.put("/opportunities/:id", updateOpportunity);
router.delete("/opportunities/:id", deleteOpportunity);

// Category management (kind: category / degree / funding)
router.get("/categories", listCategories);
router.post("/categories", createCategory);
router.put("/categories/:id", updateCategory);
router.delete("/categories/:id", deleteCategory);

// Homepage content management
router.get("/homepage", getAdminHomepage);
router.put("/homepage", updateHomepage);

// Document templates (downloadable PDF/Word files)
router.get("/documents", listAdminDocuments);
router.post("/documents", createDocument);
// The upload route must come before "/documents/:id" style routes.
// Public template files go to the PUBLIC uploads folder (anyone may download a template).
router.post("/documents/upload", documentUploadHandler(uploadDocument, "/uploads/"));
router.put("/documents/:id", updateDocument);
router.delete("/documents/:id", deleteDocument);

// User document submissions & admin reviews (check, correction, make one)
// Files returned to an applicant are personal, so they go to PRIVATE storage.
// They are downloaded through GET /api/document-requests/:id/files/corrected (owner or admin).
router.post("/document-requests/upload", documentUploadHandler(uploadPrivateDocument, PRIVATE_PREFIX));
router.get("/document-requests", listAdminDocumentRequests);
router.get("/document-requests/:id", getAdminDocumentRequest);
router.put("/document-requests/:id", updateAdminDocumentRequest);
router.delete("/document-requests/:id", deleteAdminDocumentRequest);

// Pricing and orders (sandbox payments)
router.get("/pricing", listAdminPricing);
router.put("/pricing/:serviceType", saveServicePrice);
router.get("/orders", listAdminOrders);
router.post("/orders/:id/refund", refundOrder);

// Activity log: read-only on purpose (there are no routes to edit or delete entries)
router.get("/activity", listActivity);

// Developer inbox: emails "sent" in mock email mode (never available in production)
router.get("/dev/emails", listDevEmails);

// FAQs and guidance articles
router.get("/guidance", listAdminGuidance);
router.post("/guidance", createGuidance);
router.put("/guidance/:id", updateGuidance);
router.delete("/guidance/:id", deleteGuidance);

// Image upload (multipart/form-data, field name "image"). Admin only (router.use above).
router.post("/uploads", (req, res, next) => {
  uploadImage(req, res, (err) => {
    if (err) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "Image is too large (max 5 MB)" : err.message;
      return res.status(400).json({ message });
    }
    if (!req.file) return res.status(400).json({ message: "No image received" });
    res.status(201).json({ image: `/uploads/${req.file.filename}` });
  });
});

export default router;