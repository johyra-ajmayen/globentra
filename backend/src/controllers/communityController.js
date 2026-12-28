import mongoose from "mongoose";
import CommunityPost, { REPORTS_TO_HIDE } from "../models/communityPost.js";
import CommunityAnswer from "../models/communityAnswer.js";
import User from "../models/user.js";
import {
  alumniSchema, answerCreateSchema, listQuerySchema, moderateSchema, postCreateSchema, reportSchema,
} from "../validators/communityValidators.js";
import { escapeRegex } from "../utils/escapeRegex.js";
import { notify, notifyAdmins } from "../utils/notify.js";
import { audit } from "../utils/audit.js";

// ============================================================================
// Community (Phase 3, task 15): success stories and alumni Q&A from Bangladeshi students.
// - Members with a confirmed email address are published straight away; other accounts wait for
//   an admin ("pending"). The team can still hide or delete anything afterwards.
// - Questions get answers, success stories get comments (both CommunityAnswer), and any of them
//   can get replies (parent). Members can mark posts and answers "helpful", and report them; after
//   REPORTS_TO_HIDE reports an item is hidden until an admin checks it.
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
const isTeamMember = (user) => user?.role === "admin" || user?.role === "staff";
// Confirmed email (or the team): no waiting for an admin.
const publishesNow = (user) => Boolean(user?.emailVerified) || isTeamMember(user);
const sameId = (a, b) => String(a) === String(b);
// Helpful count + "did I mark it", never the list of who did.
const helpfulOf = (item, user) => ({
  helpfulCount: item.helpful?.length || 0,
  helpedByMe: Boolean(user && item.helpful?.some((id) => sameId(id, user._id))),
});

// ---------- PUBLIC (published only) ----------

// GET /api/community?kind=question|story&country=&q=&show=unanswered&page=
export const listPosts = async (req, res) => {
  try {
    const parsed = listQuerySchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const { kind, country, q, show, page = 1 } = parsed.data;
    const filter = { status: "published" };
    if (kind) filter.kind = kind;
    if (country) filter.country = sameCountry(country);
    if (q) filter.$or = [{ title: { $regex: escapeRegex(q), $options: "i" } }, { body: { $regex: escapeRegex(q), $options: "i" } }];
    if (show === "unanswered") {
      // Posts with no published answer (replies always belong to an answer, so answers are enough).
      const answered = await CommunityAnswer.distinct("post", { status: "published", parent: null });
      filter._id = { $nin: answered };
    }

    const [posts, total, countries] = await Promise.all([
      CommunityPost.find(filter).sort({ publishedAt: -1 }).skip((page - 1) * PAGE_SIZE).limit(PAGE_SIZE)
        .select("kind title body country programme anonymous author publishedAt helpful").populate("author", AUTHOR_FIELDS).lean(),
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
        ...helpfulOf(p, req.user), mine: Boolean(req.user && p.author && sameId(p.author._id, req.user._id)),
      })),
      total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      countries: countries.filter(Boolean).sort(),
    });
  } catch (error) {
    console.error("Community list error:", error.message);
    res.status(500).json({ message: "Could not load the community" });
  }
};

// GET /api/community/:id  -> one published post with its published answers (or comments) and
// their replies. Signed in (optional): helpedByMe and mine on each item.
export const getPost = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Post not found" });
    const post = await CommunityPost.findOne({ _id: req.params.id, status: "published" })
      .select("kind title body country programme anonymous author publishedAt helpful").populate("author", AUTHOR_FIELDS).lean();
    if (!post) return res.status(404).json({ message: "Post not found" });
    const all = await CommunityAnswer.find({ post: post._id, status: "published" }).sort({ publishedAt: 1 })
      .select("body anonymous author publishedAt parent helpful").populate("author", AUTHOR_FIELDS).lean();
    const me = req.user;
    const shown = (a) => ({
      _id: a._id, body: a.body, publishedAt: a.publishedAt, parent: a.parent || null,
      author: publicAuthor(a.author, a.anonymous), mine: Boolean(me && a.author && sameId(a.author._id, me._id)), ...helpfulOf(a, me),
    });
    // A reply is shown only while the answer it belongs to is shown.
    const topIds = new Set(all.filter((a) => !a.parent).map((a) => String(a._id)));
    res.json({
      post: {
        ...post, helpful: undefined, author: publicAuthor(post.author, post.anonymous), anonymous: undefined,
        mine: Boolean(me && post.author && sameId(post.author._id, me._id)), ...helpfulOf(post, me),
      },
      answers: all.filter((a) => !a.parent || topIds.has(String(a.parent))).map(shown),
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
    const now = publishesNow(req.user);
    const post = await CommunityPost.create({
      kind: data.kind, title: data.title, body: data.body, country: data.country || "",
      programme: data.kind === "story" ? data.programme || "" : "", anonymous: Boolean(data.anonymous), author: req.user._id,
      ...(now ? { status: "published", publishedAt: new Date() } : {}),
    });
    await notifyAdmins({
      type: "community",
      title: (t) => t(now ? "admin.community.newTitle" : "admin.community.title", { kind: t(`community.kind.${post.kind}`) }),
      message: (t) => t("admin.community.message", { name: req.user.fullName, title: post.title }),
      link: now ? `/community/${post._id}` : "/admin/community",
    });
    res.status(201).json({
      post, published: now,
      message: now ? "Published! Other members can see it now." : "Thank you! Please confirm your email address to publish straight away; until then our team checks your post first.",
    });
  } catch (error) {
    console.error("Community create error:", error.message);
    res.status(500).json({ message: "Could not send your post" });
  }
};

// The people to tell about a newly published answer or reply: the one who wrote the post, and for
// a reply also the one who wrote the answer (never yourself, never twice).
async function tellAboutAnswer(answer, post) {
  const title = post.title;
  const link = `/community/${post._id}`;
  const told = new Set([String(answer.author)]);
  if (answer.parent) {
    const parent = await CommunityAnswer.findById(answer.parent).select("author").lean();
    if (parent && !told.has(String(parent.author))) {
      told.add(String(parent.author));
      await notify(parent.author, {
        type: "community", link, dedupeKey: `community-reply-${answer._id}`,
        title: (t) => t("community.replied.title", { title }),
        message: (t) => t("community.replied.message", { title }),
      });
    }
  }
  if (!told.has(String(post.author))) {
    const key = post.kind === "story" ? "commented" : "answered";
    await notify(post.author, {
      type: "community", link, dedupeKey: `community-answer-${answer._id}`,
      title: (t) => t(`community.${key}.title`, { title }),
      message: (t) => t(`community.${key}.message`, { title }),
    });
  }
}

// POST /api/community/:id/answers   { body, anonymous?, parent? }
// An answer to a question, a comment on a story, or (parent) a reply to one of them.
export const createAnswer = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Post not found" });
    const parsed = answerCreateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const post = await CommunityPost.findOne({ _id: req.params.id, status: "published" }).select("kind title author");
    if (!post) return res.status(404).json({ message: "Post not found" });

    // Replies stay one level deep: a reply to a reply joins the same thread.
    let parent = null;
    if (parsed.data.parent) {
      const target = await CommunityAnswer.findOne({ _id: parsed.data.parent, post: post._id, status: "published" }).select("parent").lean();
      if (!target) return res.status(404).json({ message: "The answer you are replying to is no longer there" });
      parent = target.parent || target._id;
    }

    const now = publishesNow(req.user);
    const answer = await CommunityAnswer.create({
      post: post._id, parent, author: req.user._id, body: parsed.data.body, anonymous: Boolean(parsed.data.anonymous),
      ...(now ? { status: "published", publishedAt: new Date() } : {}),
    });
    if (now) {
      await tellAboutAnswer(answer, post);
    } else {
      await notifyAdmins({
        type: "community",
        title: (t) => t("admin.community.title", { kind: t("community.kind.answer") }),
        message: (t) => t("admin.community.message", { name: req.user.fullName, title: post.title }),
        link: "/admin/community",
      });
    }
    res.status(201).json({
      answer, published: now,
      message: now ? "Published." : "Thank you! Please confirm your email address to publish straight away; until then our team checks it first.",
    });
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
    await CommunityAnswer.deleteMany({ parent: answer._id }); // its replies go with it
    res.json({ message: "Answer deleted" });
  } catch (error) {
    console.error("Community delete answer error:", error.message);
    res.status(500).json({ message: "Could not delete the answer" });
  }
};

// "posts" or "answers" in the address -> the model.
const MODELS = { posts: CommunityPost, answers: CommunityAnswer };

// POST /api/community/posts/:id/helpful  and  /answers/:id/helpful  -> marks or unmarks it.
export const toggleHelpful = async (req, res) => {
  try {
    const Model = MODELS[req.params.type];
    if (!Model || !mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Not found" });
    const item = await Model.findOne({ _id: req.params.id, status: "published" }).select("author helpful").lean();
    if (!item) return res.status(404).json({ message: "Not found" });
    if (sameId(item.author, req.user._id)) return res.status(400).json({ message: "You cannot mark your own post as helpful" });
    const marked = item.helpful?.some((id) => sameId(id, req.user._id));
    const updated = await Model.findByIdAndUpdate(
      item._id, marked ? { $pull: { helpful: req.user._id } } : { $addToSet: { helpful: req.user._id } }, { returnDocument: "after" }
    ).select("helpful").lean();
    res.json(helpfulOf(updated, req.user));
  } catch (error) {
    console.error("Community helpful error:", error.message);
    res.status(500).json({ message: "Could not save that" });
  }
};

// POST /api/community/posts/:id/report  and  /answers/:id/report   { reason, note? }
// One report per member; the team is told; at REPORTS_TO_HIDE reports it is hidden until checked.
export const reportItem = async (req, res) => {
  try {
    const Model = MODELS[req.params.type];
    if (!Model || !mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Not found" });
    const parsed = reportSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const item = await Model.findOne({ _id: req.params.id, status: "published" }).select("author").lean();
    if (!item) return res.status(404).json({ message: "Not found" });
    if (sameId(item.author, req.user._id)) return res.status(400).json({ message: "You cannot report your own post. You can delete it instead." });

    const updated = await Model.findOneAndUpdate(
      { _id: item._id, "reports.by": { $ne: req.user._id } },
      { $push: { reports: { by: req.user._id, reason: parsed.data.reason, note: parsed.data.note || "" } } },
      { returnDocument: "after" }
    );
    if (!updated) return res.json({ message: "Thank you. You have already reported this; our team will check it." });

    const hide = updated.reports.length >= REPORTS_TO_HIDE && updated.status === "published";
    if (hide) {
      updated.status = "pending";
      updated.hiddenByReports = true;
      await updated.save();
    }
    await notifyAdmins({
      type: "community",
      title: (t) => t(hide ? "admin.community.hiddenTitle" : "admin.community.reportedTitle"),
      message: (t) => t("admin.community.reportedMessage", { count: updated.reports.length, reason: t(`community.report.${parsed.data.reason}`) }),
      link: "/admin/community?status=reported",
    });
    res.json({ message: "Thank you for telling us. Our team will check it." });
  } catch (error) {
    console.error("Community report error:", error.message);
    res.status(500).json({ message: "Could not send the report" });
  }
};

// ---------- ADMIN (protect + adminOnly) ----------

const ADMIN_AUTHOR = "fullName email alumniOf";

// GET /api/admin/community?status=pending|published|rejected
// -> { posts, answers, pending: { posts, answers } }  (pending: oldest first, so nothing waits long)
export const listForReview = async (req, res) => {
  try {
    const status = ["pending", "published", "rejected", "reported"].includes(req.query.status) ? req.query.status : "pending";
    // "reported": anything with reports that the team has not dealt with yet (shown or hidden).
    const filter = status === "reported" ? { "reports.0": { $exists: true }, status: { $ne: "rejected" } } : { status };
    const sort = status === "pending" ? { createdAt: 1 } : { updatedAt: -1 };
    const reported = { "reports.0": { $exists: true }, status: { $ne: "rejected" } };
    const [posts, answers, pendingPosts, pendingAnswers, reportedPosts, reportedAnswers] = await Promise.all([
      CommunityPost.find(filter).sort(sort).limit(100).populate("author", ADMIN_AUTHOR).lean(),
      CommunityAnswer.find(filter).sort(sort).limit(100).populate("author", ADMIN_AUTHOR).populate("post", "title kind status").lean(),
      CommunityPost.countDocuments({ status: "pending" }),
      CommunityAnswer.countDocuments({ status: "pending" }),
      CommunityPost.countDocuments(reported),
      CommunityAnswer.countDocuments(reported),
    ]);
    // Who reported stays private; the team sees the reasons and notes.
    const forTeam = (item) => ({ ...item, helpful: undefined, helpfulCount: item.helpful?.length || 0, reports: (item.reports || []).map(({ reason, note, at }) => ({ reason, note, at })) });
    res.json({
      posts: posts.map(forTeam), answers: answers.map(forTeam),
      pending: { posts: pendingPosts, answers: pendingAnswers },
      reported: { posts: reportedPosts, answers: reportedAnswers },
    });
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
  // Published again after a check: the reports have been dealt with.
  if (status === "published") { item.reports = []; item.hiddenByReports = false; }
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
  // A newly published answer (or reply): tell the people it is for (once per answer).
  if (what === "answer" && status === "published" && !wasPublished && post) await tellAboutAnswer(item, post);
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
    await CommunityAnswer.deleteMany({ parent: answer._id });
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
