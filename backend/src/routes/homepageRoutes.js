import express from "express";
import { getPublicHomepage } from "../controllers/homepageController.js";

const router = express.Router();

// GET /api/homepage  (public) -> the published homepage configuration
router.get("/", getPublicHomepage);

export default router;