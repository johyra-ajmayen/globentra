import express from "express";
import {
  adminDeleteAnswer, adminDeletePost, listForReview, moderateAnswer, moderatePost, setAlumni,
} from "../controllers/communityController.js";
import { rateLimit } from "express-rate-limit";
import { checkOneLink, checkLinkBatch } from "../controllers/linkCheckController.js";
import { getStats, getUsers, toggleUserStatus, setStaffAccess, listCategories, createCategory, updateCategory, deleteCategory, listDevEmails, listDevSms, listActivity, getEmailStatus, sendTestEmail } from "../controllers/adminController.js";
import {
  listAdminOpportunities,
  getAdminFacets,
  getAdminOpportunity,
  createOpportunity,
  updateOpportunity,
  deleteOpportunity,
} from "../controllers/opportunityController.js";
import { protect, adminOnly, teamOnly } from "../middleware/authMiddleware.js";
import { deleteContactMessage, getAdminSiteInfo, listContactMessages, updateContactMessage, updateSiteInfo } from "../controllers/siteController.js";
import { adminCreateSlots, adminDeleteSlot, adminList as adminConsultations, adminUpdate as adminUpdateConsultation } from "../controllers/consultationController.js";
import { adminAddQuestion, adminDeleteQuestion, adminListQuestions, adminUpdateQuestion } from "../controllers/interviewController.js";
import { getAiSettings, testAiChat, updateAiSettings } from "../controllers/aiSettingsController.js";
import { adminCreateOption, adminCreatePackage, adminDeleteOption, adminDeletePackage, adminListOptions, adminListPackages, adminUpdateOption, adminUpdatePackage } from "../controllers/serviceController.js";
import { adminAddNote, adminApproveMessage, adminDeleteInterest, adminEditPendingMessage, adminReturnMessage, adminWithdrawPendingMessage, adminGetEnquiry, adminListWaitlist, adminSendMessage, adminEnquiryFileLink, adminSetQuote, adminUpdateInterest, adminWithdrawQuote } from "../controllers/enquiryController.js";
import { adminGetTicket, adminListTickets, adminReply as adminReplyTicket, adminSetStatus as adminSetTicketStatus } from "../controllers/supportController.js";
import {
  imageUploadHandler,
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
  listAdminOffers,
  createOffer,
  updateOffer,
  deleteOffer,
  listAdminOrders,
  refundOrder,
  declineRefund,
  approveRefund,
} from "../controllers/paymentController.js";
import { adminRecheckPayment, testGateway } from "../controllers/gatewayController.js";
import { getWorkBoard } from "../controllers/workBoardController.js";
import {
  listAdminGuidance,
  createGuidance,
  updateGuidance,
  deleteGuidance,
} from "../controllers/guidanceController.js";
import { listAdminGuides, getAdminGuide, createGuide, updateGuide, deleteGuide } from "../controllers/countryGuideController.js";

const router = express.Router();

// Service enquiries (cases) are open to the team: admins, and staff members for their own services
// only (teamOnly sets req.serviceScope; the controllers check it on every request). Defined
// BEFORE the line below, so these routes do not need the admin role. Paths say "waitlist" from
// when the services were upcoming.
const team = [protect, teamOnly];
router.get("/work", ...team, getWorkBoard);                                     // the work board: all team work in one place
router.get("/service-waitlist", ...team, adminListWaitlist);
router.get("/service-waitlist/:id", ...team, adminGetEnquiry);
router.patch("/service-waitlist/:id", ...team, adminUpdateInterest);           // status (with a reason), next step, who handles it
router.post("/service-waitlist/:id/messages", ...team, adminSendMessage);      // a message the customer sees (+ optional file); staff: after an admin's check
router.patch("/service-waitlist/:id/messages/:messageId", ...team, adminEditPendingMessage);     // correct a message not sent yet (goes back for a check)
router.delete("/service-waitlist/:id/messages/:messageId", ...team, adminWithdrawPendingMessage); // withdraw a message not sent yet
router.get("/service-waitlist/:id/files/:messageId/link", ...team, adminEnquiryFileLink); // a file sent with a message
router.post("/service-waitlist/:id/notes", ...team, adminAddNote);             // a note only the team sees
router.put("/service-waitlist/:id/quote", ...team, adminSetQuote);             // send an estimate/quote in taka
router.delete("/service-waitlist/:id/quote", ...team, adminWithdrawQuote);

// Every other route in this file needs: logged in (protect) AND admin (adminOnly)
router.use(protect, adminOnly);

const perAdmin = (req) => `admin-${req.user._id}`;
const linkCheckLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 60, standardHeaders: "draft-8", legacyHeaders: false, keyGenerator: perAdmin,
  message: { message: "Too many link checks. Please try again in an hour." },
});
const linkBatchLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: "draft-8", legacyHeaders: false, keyGenerator: perAdmin,
  message: { message: "Too many link checks. Please try again in an hour." },
});

router.get("/stats", getStats);
router.get("/users", getUsers);
router.patch("/users/:id/status", toggleUserStatus);
router.patch("/users/:id/alumni", setAlumni); // community alumni badge (task 15)
router.patch("/users/:id/staff", setStaffAccess); // make a member staff for some services, or a member again

// Community (task 15): the review queue
router.get("/community", listForReview);
router.patch("/community/posts/:id", moderatePost);
router.patch("/community/answers/:id", moderateAnswer);
router.delete("/community/posts/:id", adminDeletePost);
router.delete("/community/answers/:id", adminDeleteAnswer);

router.get("/opportunities", listAdminOpportunities);
// "facets" MUST come before "/:id". Otherwise "facets" would be read as an id.
router.get("/opportunities/facets", getAdminFacets);
// Official-link checks visit other websites, so they are limited per admin.
router.post("/opportunities/check-links", linkBatchLimiter, checkLinkBatch);
router.post("/opportunities/:id/check-link", linkCheckLimiter, checkOneLink);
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

// Pricing and orders (payments through SSLCommerz)
router.get("/pricing", listAdminPricing);
router.put("/pricing/:serviceType", saveServicePrice);
router.get("/offers", listAdminOffers);
router.post("/offers", createOffer);
router.put("/offers/:id", updateOffer);
router.delete("/offers/:id", deleteOffer);
router.get("/orders", listAdminOrders);
router.post("/orders/:id/refund", refundOrder);
router.post("/orders/:id/refund-approve", approveRefund); // step 1: agree to the customer's request
router.post("/orders/:id/refund-decline", declineRefund);
router.post("/orders/:id/check-payment", adminRecheckPayment); // asks SSLCommerz again; confirmed only after validation
router.post("/payments/test-gateway", testGateway); // asks SSLCommerz to open a test page; nothing is charged

// Activity log: read-only on purpose (there are no routes to edit or delete entries)
router.get("/activity", listActivity);

// Developer inbox: emails "sent" in mock email mode (never available in production)
router.get("/dev/emails", listDevEmails);
router.get("/dev/sms", listDevSms);
// Email status and a test email (Module 32). Limited: each test sends a real email.
const testEmailLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many test emails. Please try again in an hour." },
});
router.get("/email/status", getEmailStatus);
// AI assistant: which AI answers, which keys exist (yes/no), and a test chat. Limited: a live AI
// test costs money (ChatGPT, Claude) or uses the free quota (Gemini).
const aiTestLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many test messages. Please try again in an hour." },
});
router.get("/ai", getAiSettings);
router.put("/ai", updateAiSettings);
router.post("/ai/test", aiTestLimiter, testAiChat);
router.post("/email/test", testEmailLimiter, sendTestEmail);

// FAQs and guidance articles
// Site & contact info, and messages from the Contact page (Module 31)
router.get("/site-info", getAdminSiteInfo);
router.put("/site-info", updateSiteInfo);
router.get("/messages", listContactMessages);
router.patch("/messages/:id", updateContactMessage);
router.delete("/messages/:id", deleteContactMessage);
// Free video consultations (Phase 5)
router.get("/consultations", adminConsultations);
router.post("/consultations", adminCreateSlots);
router.patch("/consultations/:id", adminUpdateConsultation);
router.delete("/consultations/:id", adminDeleteSlot);
// Visa interview practice questions (Phase 5)
router.get("/interview-questions", adminListQuestions);
router.post("/interview-questions", adminAddQuestion);
router.put("/interview-questions/:key", adminUpdateQuestion);
router.delete("/interview-questions/:key", adminDeleteQuestion);
// Support tickets (Phase 5)
router.get("/support", adminListTickets);
router.get("/support/:id", adminGetTicket);
router.post("/support/:id/messages", adminReplyTicket);
router.patch("/support/:id", adminSetTicketStatus);
// Services (Phase 6): deleting a request (admins only; the team routes are at the top) and options
router.delete("/service-waitlist/:id", adminDeleteInterest);
// Checking staff work: send a staff member's message to the customer, or return it with a note.
router.post("/service-waitlist/:id/messages/:messageId/approve", adminApproveMessage);
router.post("/service-waitlist/:id/messages/:messageId/return", adminReturnMessage);
router.get("/service-packages", adminListPackages);
router.post("/service-packages", adminCreatePackage);
router.patch("/service-packages/:id", adminUpdatePackage);
router.delete("/service-packages/:id", adminDeletePackage);
router.get("/service-options", adminListOptions);
router.post("/service-options", adminCreateOption);
router.patch("/service-options/:id", adminUpdateOption);
router.delete("/service-options/:id", adminDeleteOption);

router.get("/guidance", listAdminGuidance);
router.post("/guidance", createGuidance);
router.put("/guidance/:id", updateGuidance);
router.delete("/guidance/:id", deleteGuidance);

// Country guides (Phase 1, task 8)
router.get("/country-guides", listAdminGuides);
router.get("/country-guides/:id", getAdminGuide);
router.post("/country-guides", createGuide);
router.put("/country-guides/:id", updateGuide);
router.delete("/country-guides/:id", deleteGuide);

// Image upload (multipart/form-data, field name "image"). Admin only (router.use above).
router.post("/uploads", imageUploadHandler);

export default router;