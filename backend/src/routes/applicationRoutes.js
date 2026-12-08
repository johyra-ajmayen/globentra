import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  listMyApplications,
  createApplication,
  getMyApplication,
  updateMyApplication,
  deleteMyApplication,
  getAfterOffer,
  tickAfterOffer,
} from "../controllers/applicationController.js";

const router = express.Router();

// Every route needs a logged-in user (any role). Users only ever see their own applications.
router.use(protect);

router.get("/", listMyApplications);
router.post("/", createApplication);
router.get("/:id", getMyApplication);
router.patch("/:id", updateMyApplication);
router.delete("/:id", deleteMyApplication);
// After an offer (task 14): visa checklist, housing tips and pre-departure checklist.
router.get("/:id/after-offer", getAfterOffer);
router.patch("/:id/after-offer", tickAfterOffer);

export default router;
