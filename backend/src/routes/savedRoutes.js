import express from "express";
import { listSaved, getSavedIds, saveOpportunity, unsaveOpportunity } from "../controllers/savedController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Every saved route needs a logged-in user (any role)
router.use(protect);

router.get("/", listSaved);
router.get("/ids", getSavedIds);
router.post("/:opportunityId", saveOpportunity);
router.delete("/:opportunityId", unsaveOpportunity);

export default router;