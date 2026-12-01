import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  listMyApplications,
  createApplication,
  getMyApplication,
  updateMyApplication,
  deleteMyApplication,
} from "../controllers/applicationController.js";

const router = express.Router();

// Every route needs a logged-in user (any role). Users only ever see their own applications.
router.use(protect);

router.get("/", listMyApplications);
router.post("/", createApplication);
router.get("/:id", getMyApplication);
router.patch("/:id", updateMyApplication);
router.delete("/:id", deleteMyApplication);

export default router;
