import { z } from "zod";
import User, { SERVICE_INTERESTS } from "../models/user.js";
import { publicUser } from "./authController.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import Application from "../models/application.js";
import DocumentRequest from "../models/documentRequest.js";
import Order from "../models/order.js";
import Notification from "../models/notification.js";
import SavedSearch from "../models/savedSearch.js";
import Consultation from "../models/consultation.js";
import CostPlan from "../models/costPlan.js";
import InterviewPractice from "../models/interviewPractice.js";
import SupportTicket from "../models/supportTicket.js";
import ServiceInterest from "../models/serviceInterest.js";
import CommunityPost from "../models/communityPost.js";
import CommunityAnswer from "../models/communityAnswer.js";
import { removeUserAndData } from "../utils/accountDeletion.js";

// ============================================================================
// "Your data" (Module 15): a person can download everything GLOBENTRA keeps about them,
// and delete their account. Every query here is limited to the signed-in user.
// ============================================================================

// Only plain facts about a file, never its storage path (paths are internal).
const fileFacts = (file) => (file?.fileUrl ? { fileName: file.fileName, fileSize: file.fileSize, fileType: file.fileType } : null);

// GET /api/account/export -> a JSON file with the person's own data
export const exportMyData = async (req, res) => {
  try {
    const userId = req.user._id;
    const [user, saved, applications, requests, orders, notifications, searches, posts, answers, consultations, costPlans, interviewPractices, supportTickets, waitlists] = await Promise.all([
      // The default query never includes the password or token hashes (select: false fields).
      User.findById(userId).select("fullName email role emailVerified emailNotifications language serviceInterests studyProfile isActive createdAt updatedAt").lean(),
      SavedOpportunity.find({ user: userId }).populate("opportunity", "title country").sort({ createdAt: -1 }).lean(),
      Application.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      DocumentRequest.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      Order.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      Notification.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      SavedSearch.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      CommunityPost.find({ author: userId }).select("kind title body country programme anonymous status rejectReason createdAt publishedAt").sort({ createdAt: -1 }).lean(),
      CommunityAnswer.find({ author: userId }).select("post body anonymous status rejectReason createdAt publishedAt").sort({ createdAt: -1 }).lean(),
      Consultation.find({ student: userId }).select("startsAt durationMinutes status topic question meetingLink cancelReason bookedAt -_id").sort({ startsAt: -1 }).lean(),
      CostPlan.find({ user: userId }).select("-user -__v").sort({ updatedAt: -1 }).lean(),
      InterviewPractice.find({ user: userId }).select("country questions answered score createdAt -_id").sort({ createdAt: -1 }).lean(),
      SupportTicket.find({ user: userId }).select("number subject category status link.kind link.label messages lastMessageAt closedAt createdAt -_id").sort({ createdAt: -1 }).lean(),
      // The customer's enquiries with their messages (the team's internal notes are not theirs).
      ServiceInterest.find({ $or: [{ user: req.user._id }, { email: req.user.email }] }).select("reference service name email phone contactBy country option message details status messages.from messages.body messages.createdAt messages.attachment.fileName nextStep quote createdAt -_id").sort({ createdAt: -1 }).lean(),
    ]);

    const data = {
      exportedAt: new Date().toISOString(),
      about: "Everything GLOBENTRA stores about your account. Files you uploaded can be downloaded from the Document Studio.",
      profile: user,
      savedOpportunities: saved.map((s) => ({ savedAt: s.createdAt, title: s.opportunity?.title || "(no longer available)", country: s.opportunity?.country || "" })),
      applications: applications.map(({ user: _u, __v, ...a }) => a),
      documentRequests: requests.map(({ user: _u, __v, reviewedBy: _r, userFile, correctedFile, ...r }) => ({
        ...r,
        yourFile: fileFacts(userFile),
        returnedFile: fileFacts(correctedFile),
      })),
      orders: orders.map(({ user: _u, __v, ...o }) => o),
      notifications: notifications.map(({ user: _u, __v, dedupeKey: _d, ...n }) => n),
      savedSearches: searches.map(({ user: _u, __v, ...s }) => s),
      communityPosts: posts,
      communityAnswers: answers,
      consultations,
      costPlans,
      interviewPractices, // scores only: answers are never stored
      serviceWaitlists: waitlists, // upcoming services you asked to hear about (by your email)
      // The conversation, without staff ids or file locations (attachments open from the ticket page).
      supportTickets: supportTickets.map((t) => ({
        ...t,
        messages: t.messages.map((m) => ({
          from: m.from, author: m.from === "team" ? "GLOBENTRA team" : m.authorName, body: m.body, sentAt: m.createdAt,
          attachment: m.attachment?.fileName || null,
        })),
      })),
    };

    const day = new Date().toISOString().slice(0, 10);
    res.set("Content-Disposition", `attachment; filename="globentra-my-data-${day}.json"`);
    res.set("Cache-Control", "private, no-store");
    res.type("application/json").send(JSON.stringify(data, null, 2));
  } catch (error) {
    console.error("Export data error:", error.message);
    res.status(500).json({ message: "Could not prepare your data. Please try again." });
  }
};

// DELETE /api/account   { password, confirm: "DELETE" }
const deleteSchema = z.object({
  password: z.string({ error: "Please enter your password" }).min(1, "Please enter your password").max(200),
  confirm: z.literal("DELETE", { error: 'Type DELETE to confirm' }),
});

export const deleteMyAccount = async (req, res) => {
  try {
    const parsed = deleteSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });

    const user = await User.findById(req.user._id).select("+password");
    if (!user || !(await user.comparePassword(parsed.data.password))) {
      return res.status(400).json({ message: "That password is not correct" });
    }

    // Never leave the platform without an administrator.
    if (user.role === "admin") {
      const otherAdmins = await User.countDocuments({ role: "admin", isActive: true, _id: { $ne: user._id } });
      if (otherAdmins === 0) {
        return res.status(409).json({ message: "You are the only administrator. Make another account an admin before deleting yours." });
      }
    }

    await removeUserAndData(user._id);

    res.json({ message: "Your account and your data have been deleted." });
  } catch (error) {
    console.error("Delete account error:", error.message);
    res.status(500).json({ message: "Could not delete your account. Please try again." });
  }
};

// PUT /api/account/interests   body: { interests: ["medical", "travel", ...] }
// What the person needs help with; it shapes their dashboard. Any of the six, or none.
const interestsSchema = z.object({
  interests: z.array(z.enum(SERVICE_INTERESTS)).max(SERVICE_INTERESTS.length).transform((list) => [...new Set(list)]),
});
export const updateServiceInterests = async (req, res) => {
  try {
    const parsed = interestsSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: "Please choose from the listed services." });
    const user = await User.findByIdAndUpdate(req.user._id, { $set: { serviceInterests: parsed.data.interests } }, { returnDocument: "after" });
    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error("Update service interests error:", error.message);
    res.status(500).json({ message: "Could not save your choice" });
  }
};
