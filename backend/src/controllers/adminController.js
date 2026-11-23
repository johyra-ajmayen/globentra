import mongoose from "mongoose";
import User from "../models/user.js";

// GET /api/admin/stats  -> numbers for the dashboard cards
export const getStats = async (req, res) => {
  try {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Promise.all runs all counts at the same time (faster than one by one)
    const [totalUsers, applicants, admins, inactive, newThisWeek] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "applicant" }),
      User.countDocuments({ role: "admin" }),
      User.countDocuments({ isActive: false }),
      User.countDocuments({ createdAt: { $gte: weekAgo } }),
    ]);

    res.json({ stats: { totalUsers, applicants, admins, inactive, newThisWeek } });
  } catch (error) {
    console.error("Stats error:", error.message);
    res.status(500).json({ message: "Could not load statistics" });
  }
};

// GET /api/admin/users?search=ali&page=1  -> user list with search and pages
export const getUsers = async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = 10;
    const search = (req.query.search || "").trim();

    // Escape special characters so the search text is treated as plain text
    const safe = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const filter = search
      ? { $or: [{ fullName: { $regex: safe, $options: "i" } }, { email: { $regex: safe, $options: "i" } }] }
      : {};

    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      User.countDocuments(filter),
    ]);

    res.json({ users, total, page, pages: Math.ceil(total / limit) || 1 });
  } catch (error) {
    console.error("Users error:", error.message);
    res.status(500).json({ message: "Could not load users" });
  }
};

// PATCH /api/admin/users/:id/status  -> activate or deactivate an account
export const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid user id" });
    }
    // An admin must not lock themselves out
    if (id === req.user._id.toString()) {
      return res.status(400).json({ message: "You cannot deactivate your own account" });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.isActive = !user.isActive; // flip true <-> false
    await user.save();

    res.json({ user });
  } catch (error) {
    console.error("Status error:", error.message);
    res.status(500).json({ message: "Could not update the user" });
  }
};