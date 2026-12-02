import mongoose from "mongoose";
import { z } from "zod";
import Notification from "../models/notification.js";
import User from "../models/user.js";

// Every handler works ONLY on the signed-in user's own notifications ({ user: req.user._id }).

// GET /api/notifications?limit=20
export const listMyNotifications = async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(limit),
      Notification.countDocuments({ user: req.user._id, readAt: null }),
    ]);
    res.json({ notifications, unreadCount });
  } catch (error) {
    console.error("List notifications error:", error.message);
    res.status(500).json({ message: "Could not load notifications" });
  }
};

// GET /api/notifications/unread-count  (small and cheap, polled by the bell)
export const getUnreadCount = async (req, res) => {
  try {
    res.json({ unreadCount: await Notification.countDocuments({ user: req.user._id, readAt: null }) });
  } catch (error) {
    console.error("Unread count error:", error.message);
    res.status(500).json({ message: "Could not load notifications" });
  }
};

// PATCH /api/notifications/:id/read
export const markOneRead = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid notification id" });
    const notification = await Notification.findOne({ _id: req.params.id, user: req.user._id });
    if (!notification) return res.status(404).json({ message: "Notification not found" });
    if (!notification.readAt) {
      notification.readAt = new Date(); // keep the FIRST time it was read
      await notification.save();
    }
    res.json({ notification });
  } catch (error) {
    console.error("Mark read error:", error.message);
    res.status(500).json({ message: "Could not update the notification" });
  }
};

// POST /api/notifications/read-all
export const markAllRead = async (req, res) => {
  try {
    const result = await Notification.updateMany({ user: req.user._id, readAt: null }, { $set: { readAt: new Date() } });
    res.json({ updated: result.modifiedCount, unreadCount: 0 });
  } catch (error) {
    console.error("Mark all read error:", error.message);
    res.status(500).json({ message: "Could not update notifications" });
  }
};

// GET / PATCH /api/notifications/preferences   { emailNotifications: boolean }
const preferencesSchema = z.object({ emailNotifications: z.boolean({ error: "Choose on or off" }) });

export const getPreferences = (req, res) => {
  res.json({ emailNotifications: req.user.emailNotifications !== false });
};

export const updatePreferences = async (req, res) => {
  try {
    const parsed = preferencesSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
    await User.updateOne({ _id: req.user._id }, { $set: { emailNotifications: parsed.data.emailNotifications } });
    res.json({ emailNotifications: parsed.data.emailNotifications });
  } catch (error) {
    console.error("Notification preferences error:", error.message);
    res.status(500).json({ message: "Could not save your preference" });
  }
};
