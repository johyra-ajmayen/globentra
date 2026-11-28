import express from "express";
import { listPublicDocuments } from "../controllers/documentController.js";

const router = express.Router();

// Public: no login needed, active templates only
router.get("/", listPublicDocuments);

export default router;
