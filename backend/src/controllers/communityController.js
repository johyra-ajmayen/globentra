import mongoose from "mongoose";
import CommunityPost from "../models/communityPost.js";
import CommunityAnswer from "../models/communityAnswer.js";
import User from "../models/user.js";
import {
  alumniSchema, answerCreateSchema, listQuerySchema, moderateSchema, postCreateSchema,
} from "../validators/communityValidators.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { notify, notifyAdmins } from "../utils/notify.js";
import { audit } from "../utils/audit.js";

// ============================================================================
// Community (Phase 3, task 15): success stories and alumni Q&A from Bangladeshi students.
// - Everything a member writes waits for an admin ("pending") and is public only once approved.
// - Authors are shown as first name + initial ("Amina R."), or "a member" when they chose to post
//   anonymously. Admins always see who wrote it.
// - Anyone signed in can answer a question; members an admin marked as alumni (User.alumniOf)
//   get an "Alumni · studied in <country>" badge (not shown on anonymous answers).
// ============================================================================

const PAGE_SIZE = 10;
const AUTHOR_FIELDS = "fullName alumniOf";

// "Amina Rahman" -> "Amina R."; "Amina" -> "Amina".
export function shortName(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts.at(-1)[0].toUpperCase()}.`;
}

// What the public sees about an author: { name, alumniOf }, or { name: null } when anonymous.
const publicAuthor = (user, anonymous) =>
  anonymous || !user ? { name: null, alumniOf: "" } : { name: shortName(user.fullName), alumniOf: user.alumniOf || "" };

const excerpt = (text, max = 220) => (text.length > max ? `${text.slice(0, max).trimEnd()}…` : text);
const sameCountry = (country) => ({ $regex: `^${escapeRegex(country)}$`, $options: "i" });
const firstIssue = (result) => result.error.issues[0].message;

// ---------- PUBLIC (published only) ----------

// GET /api/community?kind=question|story&country=&page=
export const listPosts = async (req, res) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const { kind, country, page = 1 } = parsed.data;
    const filter = { status: "published" };
    if (kind) filter.kind = kind;
    if (country) filter.country = sameCountry(country);

    const [posts, total, countries] = await Promise.all([
      CommunityPost.find(filter).sort({ publishedAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)
        .select("kind title body country programme anonymous author publishedAt").populate("author", AUTHOR_FIELDS).lean(),
      CommunityPost.countDocuments(filter),
      CommunityPost.distinct("country", { status: "published", ...(kind ? { kind } : {}) }),
    ]);
    const counts = await CommunityAnswer.aggregate([
      { $match: { post: { $in: posts.map((p) => p._id) }, status: "published" } },
      { $group: { _id: "$post", n: { $sum: 1 } } },
    ]);
    const answers = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));

    res.json({
      posts: posts.map((p) => ({
        _id: p._id, kind: p.kind, title: p.title, excerpt: excerpt(p.body), country: p.country, programme: p.programme,
        author: publicAuthor(p.author, p.anonymous), publishedAt: p.publishedAt, answerCount: answers[String(p._id)] || 0,
      })),
      total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      countries: countries.filter(Boolean).sort(),
    });
  } catch (error) {
    console.error("Community list error:", error.message);
    res.status(500).json({ message: "Could not load the community" });
  }
};

// GET /api/community/:id  -> one published post with its published answers
export const getPost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Post not found" });
    const post = await CommunityPost.findOne({ _id: req.params.id, status: "published" })
      .select("kind title body country programme anonymous author publishedAt").populate("author", AUTHOR_FIELDS).lean();
    if (!post) return res.status(404).json({ message: "Post not found" });
    const answers = post.kind === "question"
      ? await CommunityAnswer.find({ post: post._id, status: "published" }).sort({ publishedAt: 1 })
        .select("body anonymous author publishedAt").populate("author", AUTHOR_FIELDS).lean()
      : [];
    res.json({
      post: { ...post, author: publicAuthor(post.author, post.anonymous), anonymous: undefined },
      answers: answers.map((a) => ({ _id: a._id, body: a.body, publishedAt: a.publishedAt, author: publicAuthor(a.author, a.anonymous) })),
    });
  } catch (error) {
    console.error("Community post error:", error.message);
    res.status(500).json({ message: "Could not load the post" });
  }
};

// ---------- MEMBERS (signed in) ----------

// POST /api/community   { kind, title, body, country?, programme?, anonymous? }
export const createPost = async (req, res) => {
  try {
    const parsed = postCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const data = parsed.data;
    const post = await CommunityPost.create({
      kind: data.kind, title: data.title, body: data.body, country: data.country || "",
      programme: data.kind === "story" ? data.programme || "" : "", anonymous: Boolean(data.anonymous), author: req.user._id,
    });
    await notifyAdmins({
      type: "community",
      title: (t) => t("admin.community.title", { kind: t(`community.kind.${post.kind}`) }),
      message: (t) => t("admin.community.message", { name: req.user.fullName, title: post.title }),
      link: "/admin/community",
    });
    res.status(201).json({ post, message: "Thank you! Our team checks every post before it appears." });
  } catch (error) {
    console.error("Community create error:", error.message);
    res.status(500).json({ message: "Could not send your post" });
  }
};

// POST /api/community/:id/answers   { body, anonymous? }   (published questions only)
export const createAnswer = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Post not found" });
    const parsed = answerCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const post = await CommunityPost.findOne({ _id: req.params.id, status: "published" }).select("kind title");
    if (!post) return res.status(404).json({ message: "Post not found" });
    if (post.kind !== "question") return res.status(400).json({ message: "Only questions can be answered" });

    const answer = await CommunityAnswer.create({
      post: post._id, author: req.user._id, body: parsed.data.body, anonymous: Boolean(parsed.data.anonymous),
    });
    await notifyAdmins({
      type: "community",
      title: (t) => t("admin.community.title", { kind: t("community.kind.answer") }),
      message: (t) => t("admin.community.message", { name: req.user.fullName, title: post.title }),
      link: "/admin/community",
    });
    res.status(201).json({ answer, message: "Thank you! Our team checks every answer before it appears." });
  } catch (error) {
    console.error("Community answer error:", error.message);
    res.status(500).json({ message: "Could not send your answer" });
  }
};

// GET /api/community/mine  -> everything I wrote, with its review status
export const listMine = async (req, res) => {
  try {
    const [posts, answers] = await Promise.all([
      CommunityPost.find({ author: req.user._id }).sort({ createdAt: -1 }).limit(100)
        .select("kind title country status rejectReason anonymous createdAt publishedAt").lean(),
      CommunityAnswer.find({ author: req.user._id }).sort({ createdAt: -1 }).limit(100)
        .select("post body status rejectReason anonymous createdAt publishedAt").populate("post", "title status").lean(),
    ]);
    res.json({
      posts,
      answers: answers.map((a) => ({
        ...a, excerpt: excerpt(a.body, 160), body: undefined,
        post: a.post ? { _id: a.post._id, title: a.post.title, published: a.post.status === "published" } : null,
      })),
    });
  } catch (error) {
    console.error("Community mine error:", error.message);
    res.status(500).json({ message: "Could not load your posts" });
  }
};

// DELETE /api/community/mine/posts/:id  (with its answers)
export const deleteMyPost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Post not found" });
    const post = await CommunityPost.findOneAndDelete({ _id: req.params.id, author: req.user._id });
    if (!post) return res.status(404).json({ message: "Post not found" });
    await CommunityAnswer.deleteMany({ post: post._id });
    res.json({ message: "Post deleted" });
  } catch (error) {
    console.error("Community delete error:", error.message);
    res.status(500).json({ message: "Could not delete the post" });
  }
};

// DELETE /api/community/mine/answers/:id
export const deleteMyAnswer = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Answer not found" });
    const answer = await CommunityAnswer.findOneAndDelete({ _id: req.params.id, author: req.user._id });
    if (!answer) return res.status(404).json({ message: "Answer not found" });
    res.json({ message: "Answer deleted" });
  } catch (error) {
    console.error("Community delete answer error:", error.message);
    res.status(500).json({ message: "Could not delete the answer" });
  }
};

// ---------- ADMIN (protect + adminOnly) ----------

const ADMIN_AUTHOR = "fullName email alumniOf";

// GET /api/admin/community?status=pending|published|rejected
// -> { posts, answers, pending: { posts, answers } }  (pending: oldest first, so nothing waits long)
export const listForReview = async (req, res) => {
  try {
    const status = ["pending", "published", "rejected"].includes(req.query.status) ? req.query.status : "pending";
    const sort = status === "pending" ? { createdAt: 1 } : { updatedAt: -1 };
    const [posts, answers, pendingPosts, pendingAnswers] = await Promise.all([
      CommunityPost.find({ status }).sort(sort).limit(100).populate("author", ADMIN_AUTHOR).lean(),
      CommunityAnswer.find({ status }).sort(sort).limit(100).populate("author", ADMIN_AUTHOR).populate("post", "title kind status").lean(),
      CommunityPost.countDocuments({ status: "pending" }),
      CommunityAnswer.countDocuments({ status: "pending" }),
    ]);
    res.json({ posts, answers, pending: { posts: pendingPosts, answers: pendingAnswers } });
  } catch (error) {
    console.error("Community review list error:", error.message);
    res.status(500).json({ message: "Could not load the community queue" });
  }
};

// Publishing or rejecting one item; tells its author (and, for a new answer, the asker).
async function moderate(req, res, Model, what) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: `Invalid ${what} id` });
  const parsed = moderateSchema.safeParse(req.body ?? {});
  if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
  const { status, reason = "" } = parsed.data;

  const item = await Model.findById(req.params.id);
  if (!item) return res.status(404).json({ message: `${what === "post" ? "Post" : "Answer"} not found` });
  const post = what === "answer" ? await CommunityPost.findById(item.post).select("title kind status author") : item;
  if (what === "answer" && status === "published" && post?.status !== "published") {
    return res.status(409).json({ message: "Publish the question first" });
  }
  const previous = item.status;
  const wasPublished = previous === "published";
  item.status = status;
  item.rejectReason = status === "rejected" ? reason : "";
  item.reviewedBy = req.user._id;
  item.reviewedAt = new Date();
  if (status === "published" && !item.publishedAt) item.publishedAt = new Date();
  await item.save();

  const title = post?.title || "";
  const kindKey = what === "answer" ? "answer" : item.kind;
  const link = status === "published" ? `/community/${post._id}` : "/community?tab=mine";
  if (status !== previous) {
    await notify(item.author, {
      type: "community",
      title: (t) => t(`community.${status}.title`, { title }),
      message: (t) => t(`community.${status}.message`, { kind: t(`community.kind.${kindKey}`) }) + (reason && status === "rejected" ? t("community.reason", { reason }) : ""),
      link,
    });
  }
  // A newly published answer: tell the person who asked (once per answer).
  if (what === "answer" && status === "published" && !wasPublished && String(post.author) !== String(item.author)) {
    await notify(post.author, {
      type: "community",
      title: (t) => t("community.answered.title", { title }),
      message: (t) => t("community.answered.message", { title }),
      link: `/community/${post._id}`,
      dedupeKey: `community-answer-${item._id}`,
    });
  }
  await audit(req, {
    action: `community.${what}.${status === "published" ? "publish" : "reject"}`,
    targetType: "community", targetId: item._id,
    summary: `${status === "published" ? "Published" : "Rejected"} a community ${what === "answer" ? "answer" : item.kind}: ${title}`,
    details: reason ? { reason } : {},
  });
  res.json({ [what]: item });
}

// PATCH /api/admin/community/posts/:id     { status: "published" | "rejected", reason? }
export const moderatePost = async (req, res) => {
  try { await moderate(req, res, CommunityPost, "post"); } catch (error) {
    console.error("Community moderate error:", error.message);
    res.status(500).json({ message: "Could not update the post" });
  }
};

// PATCH /api/admin/community/answers/:id   { status, reason? }
export const moderateAnswer = async (req, res) => {
  try { await moderate(req, res, CommunityAnswer, "answer"); } catch (error) {
    console.error("Community moderate answer error:", error.message);
    res.status(500).json({ message: "Could not update the answer" });
  }
};

// DELETE /api/admin/community/posts/:id   (with its answers)
export const adminDeletePost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid post id" });
    const post = await CommunityPost.findByIdAndDelete(req.params.id);
    if (!post) return res.status(404).json({ message: "Post not found" });
    const { deletedCount } = await CommunityAnswer.deleteMany({ post: post._id });
    await audit(req, { action: "community.post.delete", targetType: "community", targetId: post._id, summary: `Deleted a community ${post.kind}: ${post.title}`, details: { answers: deletedCount } });
    res.json({ message: "Post deleted" });
  } catch (error) {
    console.error("Community admin delete error:", error.message);
    res.status(500).json({ message: "Could not delete the post" });
  }
};

// DELETE /api/admin/community/answers/:id
export const adminDeleteAnswer = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid answer id" });
    const answer = await CommunityAnswer.findByIdAndDelete(req.params.id);
    if (!answer) return res.status(404).json({ message: "Answer not found" });
    await audit(req, { action: "community.answer.delete", targetType: "community", targetId: answer._id, summary: "Deleted a community answer" });
    res.json({ message: "Answer deleted" });
  } catch (error) {
    console.error("Community admin delete answer error:", error.message);
    res.status(500).json({ message: "Could not delete the answer" });
  }
};

// PATCH /api/admin/users/:id/alumni   { alumniOf: "Germany" | "" }
export const setAlumni = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid user id" });
    const parsed = alumniSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const user = await User.findByIdAndUpdate(req.params.id, { $set: { alumniOf: parsed.data.alumniOf } }, { returnDocument: "after" });
    if (!user) return res.status(404).json({ message: "User not found" });
    await audit(req, {
      action: parsed.data.alumniOf ? "user.alumni" : "user.alumni.remove", targetType: "user", targetId: user._id,
      summary: parsed.data.alumniOf ? `Marked ${user.email} as alumni (${parsed.data.alumniOf})` : `Removed the alumni badge of ${user.email}`,
    });
    res.json({ user });
  } catch (error) {
    console.error("Alumni error:", error.message);
    res.status(500).json({ message: "Could not update the user" });
  }
};
