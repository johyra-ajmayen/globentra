import { z } from "zod";
import User from "../models/user.js";
import SavedOpportunity from "../models/savedOpportunity.js";
import Application from "../models/application.js";
import DocumentRequest from "../models/documentRequest.js";
import Order, { PAYABLE_STATUSES } from "../models/order.js";
import Notification from "../models/notification.js";
import SavedSearch from "../models/savedSearch.js";
import CommunityPost from "../models/communityPost.js";
import CommunityAnswer from "../models/communityAnswer.js";
import { listFiles } from "../utils/storage.js";
import { deleteUploadIfUnused } from "../utils/fileUsage.js";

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
    const [user, saved, applications, requests, orders, notifications, searches, posts, answers] = await Promise.all([
      // The default query never includes the password or token hashes (select: false fields).
      User.findById(userId).select("fullName email role emailVerified emailNotifications language studyProfile isActive createdAt updatedAt").lean(),
      SavedOpportunity.find({ user: userId }).populate("opportunity", "title country").sort({ createdAt: -1 }).lean(),
      Application.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      DocumentRequest.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      Order.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      Notification.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      SavedSearch.find({ user: userId }).sort({ createdAt: -1 }).lean(),
      CommunityPost.find({ author: userId }).select("kind title body country programme anonymous status rejectReason createdAt publishedAt").sort({ createdAt: -1 }).lean(),
      CommunityAnswer.find({ author: userId }).select("post body anonymous status rejectReason createdAt publishedAt").sort({ createdAt: -1 }).lean(),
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

    const userId = user._id;
    const requests = await DocumentRequest.find({ user: userId }).select("userFile correctedFile").lean();

    // 1. The person's own records.
    await Promise.all([
      SavedOpportunity.deleteMany({ user: userId }),
      Application.deleteMany({ user: userId }),
      Notification.deleteMany({ user: userId }),
      DocumentRequest.deleteMany({ user: userId }),
      SavedSearch.deleteMany({ user: userId }),
      // Community (task 15): their answers, and their posts with the answers others gave on them.
      CommunityAnswer.deleteMany({ author: userId }),
      CommunityPost.find({ author: userId }).select("_id").lean()
        .then((posts) => Promise.all([
          CommunityAnswer.deleteMany({ post: { $in: posts.map((p) => p._id) } }),
          CommunityPost.deleteMany({ author: userId }),
        ])),
    ]);

    // 2. Orders are financial records: unpaid ones are cancelled, and all of them are anonymised
    //    (amounts, dates and references stay; the link to the person is removed).
    const now = new Date();
    await Order.updateMany({ user: userId, status: { $in: PAYABLE_STATUSES } }, { $set: { status: "cancelled", cancelledAt: now } });
    await Order.updateMany({ user: userId }, { $set: { user: null, customerDeleted: true } });

    // 3. Files: drafts and returned files of their requests, plus any private upload carrying their
    //    id that was never attached. Each is removed only if nothing else still uses it.
    const files = new Set(requests.flatMap((r) => [r.userFile?.fileUrl, r.correctedFile?.fileUrl]).filter(Boolean));
    for (const file of await listFiles(`private/${userId}-`).catch(() => [])) files.add(`/${file.key}`);
    for (const fileUrl of files) await deleteUploadIfUnused(fileUrl);

    // 4. Finally the account itself. Any token it had stops working at once (user not found).
    await User.deleteOne({ _id: userId });

    res.json({ message: "Your account and your data have been deleted." });
  } catch (error) {
    console.error("Delete account error:", error.message);
    res.status(500).json({ message: "Could not delete your account. Please try again." });
  }
};
