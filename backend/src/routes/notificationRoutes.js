import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  listMyNotifications,
  getUnreadCount,
  markOneRead,
  markAllRead,
  getPreferences,
  updatePreferences,
} from "../controllers/notificationController.js";

const router = express.Router();

// Signed-in users (any role). Everyone only ever sees their own notifications.
router.use(protect);

router.get("/", listMyNotifications);
router.get("/unread-count", getUnreadCount);
router.post("/read-all", markAllRead);
router.get("/preferences", getPreferences);
router.patch("/preferences", updatePreferences);
router.patch("/:id/read", markOneRead);

export default router;
