import mongoose from "mongoose";
import SupportTicket, { FIRST_TICKET_NUMBER, MAX_MESSAGES, MAX_OPEN_TICKETS, REOPEN_DAYS } from "../models/supportTicket.js";
import Order from "../models/order.js";
import DocumentRequest from "../models/documentRequest.js";
import User from "../models/user.js";
import { adminStatusSchema, newTicketSchema, replySchema } from "../validators/supportValidators.js";
import { receiveOptionalAttachment, mimeForPath } from "../middleware/uploadMiddleware.js";
import { hasAdminAccess } from "../middleware/authMiddleware.js";
import { deleteUploadIfUnused } from "../utils/fileUsage.js";
import { keyForStoredPath, signedDownloadLink, statFile } from "../utils/storage.js";
import { notify, notifyAdmins } from "../utils/notify.js";
import { audit } from "../utils/audit.js";

// ============================================================================
// Support tickets (Phase 5). A signed-in student opens a ticket (optionally about one of their
// orders or document requests, optionally with a picture or PDF) and talks with the team on the
// site. The team's replies reach the student by notification and email.
//   open      - waiting for the team
//   answered  - the team replied; waiting for the student
//   closed    - done; the student can reopen it by replying within REOPEN_DAYS days
// ============================================================================

const DAY = 24 * 60 * 60 * 1000;
const TEAM_NAME = "GLOBENTRA team";
const firstIssue = (result) => result.error.issues[0].message;
const bad = (res, message, status = 400) => res.status(status).json({ message });

// What the student sees of a message: the team's messages carry no staff name or id.
const forStudent = (t) => {
  const { messages = [], ...rest } = typeof t.toJSON === "function" ? t.toJSON() : t;
  return {
    ...rest,
    messages: messages.map((m) => ({
      _id: m._id, from: m.from, authorName: m.from === "team" ? TEAM_NAME : m.authorName, body: m.body, createdAt: m.createdAt,
      attachment: m.attachment ? { fileName: m.attachment.fileName, fileSize: m.attachment.fileSize, fileType: m.attachment.fileType } : null,
    })),
  };
};
// A list row: no message texts, just who wrote last and how many there are.
const summary = (t) => ({
  _id: t._id, number: t.number, subject: t.subject, category: t.category, status: t.status, link: t.link,
  lastMessageAt: t.lastMessageAt, createdAt: t.createdAt, closedAt: t.closedAt,
  messageCount: t.messages?.length || 0, lastFrom: t.messages?.at(-1)?.from || "student",
});

// Reads the multipart form (text fields + an optional file). Any file saved for a message that is
// then refused is removed again.
async function readForm(req, res) {
  const attachment = await receiveOptionalAttachment(req, res);
  return { attachment, discard: () => attachment && deleteUploadIfUnused(attachment.fileUrl) };
}
const formError = (res, err, what) => {
  if (err.status === 400) return bad(res, err.message);
  console.error(`${what} error:`, err.message);
  return res.status(500).json({ message: "Something went wrong. Please try again." });
};

// The next ticket number. Two tickets created at once could pick the same number: the unique
// index refuses the second, and it simply tries again.
async function createWithNumber(data) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await SupportTicket.findOne().sort({ number: -1 }).select("number").lean();
    try {
      return await SupportTicket.create({ ...data, number: (last?.number || FIRST_TICKET_NUMBER - 1) + 1 });
    } catch (err) {
      if (err.code !== 11000) throw err;
    }
  }
  throw new Error("Could not give the ticket a number");
}

// ---------- the student ----------

// GET /api/support/tickets
export const listMyTickets = async (req, res) => {
  const tickets = await SupportTicket.find({ user: req.user._id }).sort({ lastMessageAt: -1 }).lean();
  res.json({ tickets: tickets.map(summary), maxOpen: MAX_OPEN_TICKETS });
};

// GET /api/support/link-options: the student's own orders and document requests to choose from.
export const linkOptions = async (req, res) => {
  const [orders, requests] = await Promise.all([
    Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20).select("itemTitle status createdAt").lean(),
    DocumentRequest.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20).select("title serviceType status createdAt").lean(),
  ]);
  res.json({
    orders: orders.map((o) => ({ id: o._id, label: o.itemTitle, status: o.status })),
    requests: requests.map((r) => ({ id: r._id, label: r.title, status: r.status })),
  });
};

async function findLink(userId, kind, id) {
  if (!kind || !id) return { kind: "", id: null, label: "" };
  const record = kind === "order"
    ? await Order.findOne({ _id: id, user: userId }).select("itemTitle").lean()
    : await DocumentRequest.findOne({ _id: id, user: userId }).select("title").lean();
  if (!record) return null;
  return { kind, id: record._id, label: (kind === "order" ? record.itemTitle : record.title) || "" };
}

// POST /api/support/tickets  (multipart: subject, category, body, linkKind?, linkId?, file?)
export const createTicket = async (req, res) => {
  let form;
  try {
    form = await readForm(req, res);
    const parsed = newTicketSchema.safeParse(req.body ?? {});
    if (!parsed.success) { await form.discard(); return bad(res, firstIssue(parsed)); }
    const d = parsed.data;
    const active = await SupportTicket.countDocuments({ user: req.user._id, status: { $in: ["open", "answered"] } });
    if (active >= MAX_OPEN_TICKETS) {
      await form.discard();
      return bad(res, `You have ${MAX_OPEN_TICKETS} open tickets. Please wait for an answer, or close one you no longer need.`);
    }
    const link = await findLink(req.user._id, d.linkKind, d.linkId);
    if (!link) { await form.discard(); return bad(res, "That order or request was not found in your account."); }

    const ticket = await createWithNumber({
      user: req.user._id, subject: d.subject, category: d.category, link,
      messages: [{ from: "student", author: req.user._id, authorName: req.user.fullName, body: d.body, attachment: form.attachment }],
      lastMessageAt: new Date(),
    });
    await notifyAdmins({
      type: "support",
      title: (t) => t("admin.support.new.title", { number: ticket.number, subject: ticket.subject }),
      message: (t) => t("admin.support.new.message", { name: req.user.fullName, category: t(`support.category.${ticket.category}`) }),
      link: `/admin/support?ticket=${ticket._id}`,
    });
    res.status(201).json({ ticket: forStudent(ticket) });
  } catch (err) {
    await form?.discard();
    formError(res, err, "Create ticket");
  }
};

const findMine = (req) => (mongoose.isValidObjectId(req.params.id) ? SupportTicket.findOne({ _id: req.params.id, user: req.user._id }) : null);

// GET /api/support/tickets/:id
export const getMyTicket = async (req, res) => {
  const ticket = await findMine(req);
  if (!ticket) return bad(res, "Ticket not found", 404);
  res.json({ ticket: forStudent(ticket), reopenDays: REOPEN_DAYS });
};

// POST /api/support/tickets/:id/messages  (multipart: body, file?)
// Replying sends the ticket back to the team; a recently closed ticket opens again.
export const replyToMyTicket = async (req, res) => {
  let form;
  try {
    form = await readForm(req, res);
    const parsed = replySchema.safeParse(req.body ?? {});
    if (!parsed.success) { await form.discard(); return bad(res, firstIssue(parsed)); }
    const ticket = await findMine(req);
    if (!ticket) { await form.discard(); return bad(res, "Ticket not found", 404); }
    if (ticket.status === "closed" && Date.now() - (ticket.closedAt?.getTime() || 0) > REOPEN_DAYS * DAY) {
      await form.discard();
      return bad(res, `This ticket was closed more than ${REOPEN_DAYS} days ago. Please open a new one.`);
    }
    if (ticket.messages.length >= MAX_MESSAGES) { await form.discard(); return bad(res, "This ticket is very long. Please open a new one."); }

    ticket.messages.push({ from: "student", author: req.user._id, authorName: req.user.fullName, body: parsed.data.body, attachment: form.attachment });
    ticket.status = "open";
    ticket.closedAt = null;
    ticket.lastMessageAt = new Date();
    await ticket.save();
    await notifyAdmins({
      type: "support",
      title: (t) => t("admin.support.reply.title", { number: ticket.number }),
      message: (t) => t("admin.support.reply.message", { name: req.user.fullName, subject: ticket.subject }),
      link: `/admin/support?ticket=${ticket._id}`,
    });
    res.status(201).json({ ticket: forStudent(ticket) });
  } catch (err) {
    await form?.discard();
    formError(res, err, "Reply to ticket");
  }
};

// POST /api/support/tickets/:id/close  ("my problem is solved")
export const closeMyTicket = async (req, res) => {
  const ticket = await findMine(req);
  if (!ticket) return bad(res, "Ticket not found", 404);
  if (ticket.status !== "closed") {
    ticket.status = "closed";
    ticket.closedAt = new Date();
    await ticket.save();
  }
  res.json({ ticket: forStudent(ticket) });
};

// GET /api/support/tickets/:id/files/:messageId/link  (the ticket's student, or an admin)
// A short-lived signed link to a message's attachment.
export const attachmentLink = async (req, res) => {
  try {
    const { id, messageId } = req.params;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(messageId)) return bad(res, "File not found", 404);
    const ticket = await SupportTicket.findById(id).select("user messages._id messages.attachment").lean();
    const allowed = ticket && (String(ticket.user) === String(req.user._id) || hasAdminAccess(req.user));
    const file = allowed && ticket.messages.find((m) => String(m._id) === messageId)?.attachment;
    const key = file && keyForStoredPath(file.fileUrl);
    if (!key || !(await statFile(key))) return bad(res, "File not found", 404); // the same answer for "not yours"
    const link = await signedDownloadLink(key, { fileName: file.fileName || "attachment", contentType: mimeForPath(file.fileUrl) });
    res.set("Cache-Control", "private, no-store");
    res.json(link);
  } catch (err) {
    console.error("Ticket attachment link error:", err.message);
    res.status(500).json({ message: "Could not prepare the download" });
  }
};

// ---------- admin ----------

const VIEWS = { open: ["open"], answered: ["answered"], closed: ["closed"], all: ["open", "answered", "closed"] };

// GET /api/admin/support?view=open|answered|closed|all&page=1
export const adminListTickets = async (req, res) => {
  const view = VIEWS[req.query.view] ? req.query.view : "open";
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = 20;
  const filter = { status: { $in: VIEWS[view] } };
  const [tickets, total, counts] = await Promise.all([
    SupportTicket.find(filter).sort({ lastMessageAt: view === "open" ? 1 : -1 }) // waiting longest first
      .skip((page - 1) * limit).limit(limit).populate("user", "fullName email").lean(),
    SupportTicket.countDocuments(filter),
    SupportTicket.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  res.json({
    view, page, pages: Math.max(1, Math.ceil(total / limit)), total,
    counts: Object.fromEntries(["open", "answered", "closed"].map((s) => [s, counts.find((c) => c._id === s)?.n || 0])),
    tickets: tickets.map((t) => ({ ...summary(t), user: t.user ? { _id: t.user._id, fullName: t.user.fullName, email: t.user.email } : null })),
  });
};

const adminView = async (ticket) => {
  const user = await User.findById(ticket.user).select("fullName email").lean();
  const t = ticket.toJSON();
  return {
    ...t,
    user: user ? { _id: user._id, fullName: user.fullName, email: user.email } : null,
    messages: t.messages.map(({ attachment, ...m }) => ({ ...m, attachment: attachment ? { fileName: attachment.fileName, fileSize: attachment.fileSize, fileType: attachment.fileType } : null })),
  };
};
const findById = (req) => (mongoose.isValidObjectId(req.params.id) ? SupportTicket.findById(req.params.id) : null);

// GET /api/admin/support/:id
export const adminGetTicket = async (req, res) => {
  const ticket = await findById(req);
  if (!ticket) return bad(res, "Ticket not found", 404);
  res.json({ ticket: await adminView(ticket) });
};

const tellClosed = (ticket) => notify(ticket.user, {
  type: "support",
  title: (t) => t("support.closed.title", { number: ticket.number }),
  message: (t) => t("support.closed.message", { subject: ticket.subject, days: REOPEN_DAYS }),
  link: `/support/${ticket._id}`,
});

// POST /api/admin/support/:id/messages  (multipart: body, close?, file?)
export const adminReply = async (req, res) => {
  let form;
  try {
    form = await readForm(req, res);
    const parsed = replySchema.safeParse(req.body ?? {});
    if (!parsed.success) { await form.discard(); return bad(res, firstIssue(parsed)); }
    const ticket = await findById(req);
    if (!ticket) { await form.discard(); return bad(res, "Ticket not found", 404); }
    if (ticket.messages.length >= MAX_MESSAGES) { await form.discard(); return bad(res, "This ticket has reached its message limit. Close it and ask the student to open a new one."); }

    const close = parsed.data.close === "true";
    ticket.messages.push({ from: "team", author: req.user._id, authorName: req.user.fullName, body: parsed.data.body, attachment: form.attachment });
    ticket.status = close ? "closed" : "answered";
    ticket.closedAt = close ? new Date() : null;
    ticket.lastMessageAt = new Date();
    await ticket.save();
    await notify(ticket.user, {
      type: "support",
      title: (t) => t("support.reply.title", { number: ticket.number }),
      message: (t) => t("support.reply.message", { subject: ticket.subject }),
      link: `/support/${ticket._id}`,
      email: true,
    });
    await audit(req, { action: close ? "support.reply-close" : "support.reply", targetType: "support", targetId: ticket._id, summary: `Replied to support ticket #${ticket.number}${close ? " and closed it" : ""}` });
    res.status(201).json({ ticket: await adminView(ticket) });
  } catch (err) {
    await form?.discard();
    formError(res, err, "Admin ticket reply");
  }
};

// PATCH /api/admin/support/:id  { status: "closed" | "open" }
export const adminSetStatus = async (req, res) => {
  const parsed = adminStatusSchema.safeParse(req.body ?? {});
  if (!parsed.success) return bad(res, firstIssue(parsed));
  const ticket = await findById(req);
  if (!ticket) return bad(res, "Ticket not found", 404);
  const { status } = parsed.data;
  if (status === "closed" && ticket.status !== "closed") {
    ticket.status = "closed";
    ticket.closedAt = new Date();
    await ticket.save();
    await tellClosed(ticket);
  } else if (status === "open" && ticket.status === "closed") {
    ticket.status = ticket.messages.at(-1)?.from === "team" ? "answered" : "open";
    ticket.closedAt = null;
    await ticket.save();
  }
  await audit(req, { action: `support.${status === "closed" ? "close" : "reopen"}`, targetType: "support", targetId: ticket._id, summary: `${status === "closed" ? "Closed" : "Reopened"} support ticket #${ticket.number}` });
  res.json({ ticket: await adminView(ticket) });
};
