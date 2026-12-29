import mongoose from "mongoose";
import ServiceInterest, {
  DETAIL_KEYS, ENQUIRY_STATUSES, FINAL_STATUSES, FIRST_ENQUIRY_NUMBER, MAX_ENQUIRY_MESSAGES, MAX_ENQUIRY_NOTES,
  REFERENCE_PREFIX, SERVICE_KINDS, statusOf,
} from "../models/serviceInterest.js";
import User from "../models/user.js";
import ServicePackage from "../models/servicePackage.js";
import Opportunity from "../models/opportunity.js";
import Order, { PAYABLE_STATUSES } from "../models/order.js";
import { createOrderForEnquiry } from "../utils/payments.js";
import { mimeForPath, receiveOptionalAttachment } from "../middleware/uploadMiddleware.js";
import { deleteUploadIfUnused } from "../utils/fileUsage.js";
import { keyForStoredPath, signedDownloadLink, statFile } from "../utils/storage.js";
import {
  approveMessageSchema, editMessageSchema, enquiryMessageSchema, enquiryNoteSchema, enquiryQuoteSchema, enquiryUpdateSchema,
  applySchema, quoteDecisionSchema, returnMessageSchema, serviceInterestSchema, teamMessageSchema,
} from "../validators/serviceValidators.js";
import { formatDay, formatNumber, normalizeLanguage, translator } from "../utils/messages.js";
import { notify, notifyAdmins } from "../utils/notify.js";
import { sendEmail } from "../utils/email.js";
import { audit } from "../utils/audit.js";
import { isTeam } from "../middleware/authMiddleware.js";
import { loadHolidays, overdueCutoff, replyDueAt as dueAfter } from "../utils/workingDays.js";
import { buildJourney, CHECKLIST_ITEMS } from "../utils/enquiryJourney.js";
import { primaryClientUrl } from "../config/env.js";

// ============================================================================
// Service enquiries (cases): "Ask for free help" on a service page, the customer's
// "My enquiries", and Admin -> Service requests (its API paths still say "waitlist", from when
// the services were upcoming). See models/serviceInterest.js for what a case holds.
//
// Privacy: a customer only ever reaches their OWN enquiries (every query includes { user });
// internal notes, status reasons and admin names are never sent to customers.
// ============================================================================

const firstIssue = (result) => result.error.issues[0].message;
const HOUR = 60 * 60 * 1000;
const appBase = () => primaryClientUrl();

// The service's name in messages, in the reader's language.
export const SERVICE_NAMES = {
  en: { medical: "medical treatment", travel: "travel", jobs: "overseas jobs", academic: "academic careers", relocation: "relocation", study: "study abroad" },
  bn: { medical: "চিকিৎসা", travel: "ভ্রমণ", jobs: "বিদেশে চাকরি", academic: "একাডেমিক ক্যারিয়ার", relocation: "স্থানান্তর", study: "বিদেশে পড়াশোনা" },
};
const serviceName = (kind, lang) => (SERVICE_NAMES[lang] || SERVICE_NAMES.en)[kind];
const taka = (amount, lang) => `৳${formatNumber(amount, lang)}`;
const THANKS = "Thank you! We've received your request and will reply within 2 working days.";

// ---------- helpers ----------

// A new enquiry gets the next number ("MED-1001"). Two created at once could pick the same number:
// the unique index refuses the second, and it simply tries again.
async function createWithNumber(data) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await ServiceInterest.findOne({ number: { $type: "number" } }).sort({ number: -1 }).select("number").lean();
    const number = (last?.number || FIRST_ENQUIRY_NUMBER - 1) + 1;
    try {
      return await ServiceInterest.create({ ...data, number, reference: `${REFERENCE_PREFIX[data.service]}-${number}` });
    } catch (err) {
      if (err.code !== 11000 || !/number|reference/.test(err.message)) throw err;
    }
  }
  throw new Error("Could not give the enquiry a reference");
}

// A request saved before references existed (and before the migration ran) gets one the first
// time someone works on it, so every message to the customer can name it.
export async function ensureReference(entry) {
  if (entry.reference) return entry;
  for (let attempt = 0; attempt < 5; attempt++) {
    const last = await ServiceInterest.findOne({ number: { $type: "number" } }).sort({ number: -1 }).select("number").lean();
    const number = (last?.number || FIRST_ENQUIRY_NUMBER - 1) + 1;
    const done = await ServiceInterest.updateOne(
      { _id: entry._id, reference: { $not: { $type: "string" } } },
      { $set: { number, reference: `${REFERENCE_PREFIX[entry.service]}-${number}` } },
    ).catch((err) => { if (err.code !== 11000) throw err; return null; });
    if (done) break;
  }
  const fresh = await ServiceInterest.findById(entry._id).select("number reference").lean();
  if (!fresh?.reference) throw new Error("Could not give the enquiry a reference");
  entry.set({ number: fresh.number, reference: fresh.reference });
  return entry;
}

function setStatus(entry, status, { by = null, byName = "", reason = "" } = {}) {
  if (statusOf(entry) === status) return false;
  entry.status = status;
  entry.history.push({ status, reason, by, byName, at: new Date() });
  entry.closedAt = FINAL_STATUSES.includes(status) ? new Date() : null;
  return true;
}

// Only the customer's service-specific answers that belong to this service.
function cleanDetails(service, details) {
  if (!details) return undefined;
  const allowed = DETAIL_KEYS[service] || [];
  const kept = Object.entries(details).filter(([key, value]) => allowed.includes(key) && value);
  return kept.length ? Object.fromEntries(kept) : undefined;
}

// The first reply is due by the end of the 2nd working day (Sun-Thu, not public holidays) after the
// enquiry arrived: see utils/workingDays.js. `holidays` = the holidays an admin added.
const replyDueAt = (entry, holidays) => dueAfter(entry.createdAt, holidays);
const isOverdue = (entry, holidays, now = Date.now()) =>
  !entry.firstReplyAt && !FINAL_STATUSES.includes(statusOf(entry)) && replyDueAt(entry, holidays).getTime() < now;
const needsCustomer = (entry) => statusOf(entry) === "waiting-customer" || entry.quote?.status === "proposed";

// What the browser may know about an attached file: never its stored path.
const fileInfo = (a) => (a?.fileUrl ? { fileName: a.fileName, fileSize: a.fileSize, fileType: a.fileType } : null);

// Reads a message sent as a form with an optional private file (or as plain JSON). A saved file
// is removed again if the message is then refused.
async function readForm(req, res) {
  const attachment = await receiveOptionalAttachment(req, res);
  return { attachment, discard: () => attachment && deleteUploadIfUnused(attachment.fileUrl) };
}

// A short-lived signed link to the file of one message of this enquiry.
// forCustomer: a staff message still waiting for an admin's check is not theirs to open yet.
async function sendFileLink(res, entry, messageId, { forCustomer = false } = {}) {
  const message = entry && mongoose.isValidObjectId(messageId) ? entry.messages.id(messageId) : null;
  const file = message && !(forCustomer && message.review) ? message.attachment : null;
  const key = file?.fileUrl && keyForStoredPath(file.fileUrl);
  if (!key || !(await statFile(key))) return res.status(404).json({ message: "File not found" }); // also for "not yours"
  const link = await signedDownloadLink(key, { fileName: file.fileName || "attachment", contentType: mimeForPath(file.fileUrl) });
  res.set("Cache-Control", "private, no-store");
  res.json(link);
}

// The simple progress a customer sees (the team works with the detailed statuses):
//   submitted -> payment-pending -> paid -> under-review / documents-required -> processing
//   -> completed, or rejected (closed or cancelled by the team) / cancelled (by the customer).
export function stageOf(entry) {
  const status = statusOf(entry);
  const payment = entry.quote?.status === "accepted" ? entry.quote.paymentStatus : "";
  if (status === "completed") return "completed";
  if (status === "cancelled" || status === "closed") {
    const last = [...(entry.history || [])].reverse().find((h) => h.status === status);
    return last?.byName === "Customer" ? "cancelled" : "rejected";
  }
  if (payment === "unpaid") return "payment-pending";
  if (status === "waiting-customer") return "documents-required";
  if (status === "in-progress") return "processing";
  if (["under-review", "proposal", "awaiting-decision"].includes(status)) return "under-review";
  if (payment === "paid") return "paid";
  return "submitted";
}

// The application form as the customer filled it in (no internal ids except the opportunity's).
const applicationView = (a) => ({
  packageTitle: a.packageTitle, dateOfBirth: a.dateOfBirth, address: a.address, passportStatus: a.passportStatus,
  education: a.education, institution: a.institution, result: a.result, englishTest: a.englishTest,
  target: a.target, opportunity: a.opportunity, opportunityTitle: a.opportunityTitle, deadline: a.deadline,
  notes: a.notes, submittedAt: a.submittedAt,
});

// What a customer sees of their enquiry: no internal notes, no reasons, no admin names.
function customerView(entry, holidays) {
  return {
    reference: entry.reference,
    service: entry.service,
    status: statusOf(entry),
    name: entry.name, email: entry.email, phone: entry.phone, contactBy: entry.contactBy,
    country: entry.country, option: entry.option, message: entry.message,
    details: entry.details ? Object.fromEntries(entry.details instanceof Map ? entry.details : Object.entries(entry.details)) : {},
    language: entry.language,
    timeline: (entry.history || []).map((h) => ({ status: h.status === "contacted" ? "acknowledged" : h.status, at: h.at })),
    // Staff messages waiting for an admin's check are not shown yet.
    messages: (entry.messages || []).filter((m) => !m.review)
      .map((m) => ({ _id: m._id, from: m.from, auto: Boolean(m.auto), body: m.body, createdAt: m.createdAt, attachment: fileInfo(m.attachment), deliverable: Boolean(m.deliverable && m.attachment) })),
    stage: stageOf(entry),
    application: entry.application ? applicationView(entry.application) : null,
    journey: buildJourney(entry, holidays),
    checklistDone: entry.checklistDone || [],
    nextStep: entry.nextStep,
    quote: entry.quote && entry.quote.status !== "withdrawn" ? entry.quote : null,
    replyDueAt: replyDueAt(entry, holidays),
    firstReplyAt: entry.firstReplyAt,
    needsAction: needsCustomer(entry),
    createdAt: entry.createdAt,
    lastActivityAt: entry.lastActivityAt,
  };
}

// Tells the customer about a change: in the app and by email when they have an account (and
// allow emails); otherwise by email only (a visitor), with how to follow the enquiry.
async function tellCustomer(entry, { title, message, emailText }) {
  const link = `/enquiries/${entry.reference}`;
  if (entry.user) {
    await notify(entry.user, { type: "service-enquiry", title, message, link, email: true, emailMessage: emailText });
    return;
  }
  try {
    const lang = normalizeLanguage(entry.language);
    const t = translator(lang);
    const write = (v) => (typeof v === "function" ? v(t, lang) : v);
    await sendEmail({
      to: entry.email,
      lang,
      tag: "service-enquiry",
      subject: t("email.subject", { title: write(title) }),
      text: `${t("email.hi", { name: entry.name })}\n\n${write(emailText || message)}\n\n${t("enquiry.email.open", { link: `${appBase()}/enquiries` })}`,
    });
  } catch (error) {
    console.error("Enquiry email error:", error.message); // the change itself is saved
  }
}

// An order not yet paid can no longer be paid once its enquiry is cancelled or deleted.
async function cancelUnpaidOrders(entry) {
  await Order.updateMany({ enquiry: entry._id, status: { $in: PAYABLE_STATUSES } }, { $set: { status: "cancelled", cancelledAt: new Date() } });
}

const statusTitle = (entry, status) => (t) =>
  t("enquiry.update.title", { reference: entry.reference, status: t(`enquiry.status.${status}`) });

// The site's own first message on a new enquiry, in the customer's language: the reference, when a
// person will reply, and what to get ready. Marked auto, so it never counts as the team's reply.
export async function acknowledge(entry, language) {
  const t = translator(language);
  const holidays = await loadHolidays();
  entry.messages.push({
    from: "team", auto: true,
    body: t("enquiry.auto.ack", { reference: entry.reference, service: serviceName(entry.service, language), date: formatDay(dueAfter(entry.createdAt, holidays), language) }),
  });
  await entry.save();
}

// A chosen package as a quote on the enquiry: its title, fixed price, parts and exclusions in the
// customer's language, valid 14 days. The enquiry keeps this copy, so editing or deleting the package
// later changes nothing here. An estimate already waiting for a decision (or accepted) is kept.
const PACKAGE_QUOTE_DAYS = 14;
// accepted: the customer chose it with "Apply and pay" (they confirm the price there), so it is
// accepted at once and the order to pay it can be made.
export async function attachPackage(entry, pkg, language, { accepted = false } = {}) {
  if (["proposed", "accepted"].includes(entry.quote?.status)) return false;
  const bn = language === "bn";
  const parts = bn && pkg.bn?.parts?.length === pkg.parts.length && pkg.bn.parts.every(Boolean) ? pkg.bn.parts : pkg.parts.map((p) => p.name);
  const excludes = bn && pkg.bn?.excludes?.length === pkg.excludes.length && pkg.bn.excludes.every(Boolean) ? pkg.bn.excludes : pkg.excludes;
  const until = new Date(Date.now() + PACKAGE_QUOTE_DAYS * 24 * HOUR);
  const day = until.toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }); // YYYY-MM-DD in Bangladesh
  entry.quote = {
    title: (bn && pkg.bn?.title) || pkg.title, amount: pkg.price, currency: "BDT", kind: "quote",
    includes: parts, excludes, note: translator(language)("enquiry.package.note"),
    validUntil: new Date(`${day}T23:59:59+06:00`), status: accepted ? "accepted" : "proposed", sentAt: new Date(),
    decidedAt: accepted ? new Date() : null, declineReason: "",
  };
  if (accepted) {
    entry.quote.note = translator(language)("enquiry.package.applied");
    entry.history.push({ status: statusOf(entry), byName: "Customer", reason: `Applied for the package "${pkg.title}" (৳${pkg.price})`, at: new Date() });
  } else {
    setStatus(entry, "awaiting-decision", { byName: "Customer", reason: `Chose the package "${pkg.title}" (৳${pkg.price})` });
  }
  entry.lastActivityAt = new Date();
  entry.markModified("quote");
  await entry.save();
  return true;
}

// ---------- POST /api/services/interest (anyone; signed-in people get it on their account) ----------
export const requestService = async (req, res) => {
  try {
    const parsed = serviceInterestSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const { website, details: rawDetails, package: packageId, ...fields } = parsed.data;
    // The hidden trap field was filled in: a bot. Answer as usual, but keep nothing.
    if (website) return res.status(201).json({ message: THANKS });

    // A package chosen on the service page: it must still be published, for this service.
    let pkg = null;
    if (packageId) {
      pkg = await ServicePackage.findOne({ _id: packageId, service: fields.service, status: "published" }).lean();
      if (!pkg) return res.status(400).json({ message: "This package is no longer available. Please choose another one, or just ask." });
      if (!fields.option) fields.option = pkg.title;
    }

    const language = normalizeLanguage(req.body?.language);
    const details = cleanDetails(fields.service, rawDetails);
    const user = isTeam(req.user) ? null : req.user || null; // admins and staff testing the form stay visitors

    // Still an open enquiry for this service and email? The new text is added to it as a message,
    // so the person and the team keep one conversation.
    let entry = await ServiceInterest.findOne({ service: fields.service, email: fields.email, status: { $nin: FINAL_STATUSES } });
    let added = false;
    if (entry) {
      if (entry.messages.length >= MAX_ENQUIRY_MESSAGES) return res.status(400).json({ message: "This enquiry has too many messages. Please wait for our reply." });
      entry.messages.push({ from: "customer", author: user?._id || null, body: [fields.option && `(${fields.option})`, fields.message].filter(Boolean).join(" ") });
      for (const key of ["phone", "contactBy", "country"]) if (fields[key]) entry[key] = fields[key];
      if (details) entry.details = { ...Object.fromEntries(entry.details || []), ...details };
      if (user && !entry.user) entry.user = user._id;
      if (statusOf(entry) === "waiting-customer") setStatus(entry, "under-review", { byName: "Customer", reason: "The customer replied" });
      entry.lastActivityAt = new Date();
      await entry.save();
      added = true;
    } else {
      const data = {
        ...fields, details, language, user: user?._id || null, status: "new",
        history: [{ status: "new", byName: "Customer", at: new Date() }], lastActivityAt: new Date(),
      };
      try {
        entry = await createWithNumber(data);
      } catch (error) {
        // An older database still has the waitlist's "one entry per email and service" rule: the
        // earlier (finished) enquiry is reopened instead, with the new request as a message.
        if (error?.code !== 11000) throw error;
        entry = await ServiceInterest.findOne({ service: fields.service, email: fields.email });
        if (!entry) throw error;
        entry.messages.push({ from: "customer", author: user?._id || null, body: fields.message });
        Object.assign(entry, { option: fields.option || entry.option, country: fields.country || entry.country, phone: fields.phone || entry.phone, contactBy: fields.contactBy, language });
        if (user) entry.user = user._id;
        if (!entry.reference) {
          const last = await ServiceInterest.findOne({ number: { $type: "number" } }).sort({ number: -1 }).select("number").lean();
          entry.number = (last?.number || FIRST_ENQUIRY_NUMBER - 1) + 1;
          entry.reference = `${REFERENCE_PREFIX[entry.service]}-${entry.number}`;
        }
        setStatus(entry, "new", { byName: "Customer", reason: "Asked again" });
        entry.lastActivityAt = new Date();
        await entry.save();
      }
    }
    // A new enquiry (not one added to): the site answers at once (failing that, the request stays saved).
    if (!added) await acknowledge(entry, language).catch((error) => console.error("Acknowledgement error:", error.message));
    // The package becomes a quote at its fixed price, for the customer to accept on "My enquiries".
    const packaged = pkg ? await attachPackage(entry, pkg, language).catch((error) => { console.error("Package quote error:", error.message); return false; }) : false;

    await notifyAdmins({
      type: "service-interest",
      title: (t, lang) => (added
        ? t("admin.enquiry.reply.title", { name: entry.name, reference: entry.reference })
        : t("admin.serviceInterest.title", { name: entry.name, service: serviceName(entry.service, lang) })),
      message: `${entry.reference} · ${fields.option ? `${fields.option} · ` : ""}${fields.country ? `${fields.country} · ` : ""}${fields.message.slice(0, 120)}`,
      emailMessage: (t, lang) => t("admin.email.case", { reference: entry.reference, service: serviceName(entry.service, lang) }),
      link: `/admin/service-waitlist?case=${entry._id}`,
    }, { email: true, service: entry.service });

    // A short confirmation by email, with the reference. It repeats nothing the person typed
    // (not even the name), so the form cannot be used to send someone else a message.
    if (!added) {
      try {
        const t = translator(language);
        const service = serviceName(entry.service, language);
        await sendEmail({
          to: entry.email,
          lang: language,
          tag: "service-request",
          subject: t("service.request.subject", { service }),
          text: `${t("service.request.body", { service, contact: t(`service.contact.${entry.contactBy}`) })}\n\n${t("service.request.reference", { reference: entry.reference, link: `${appBase()}/enquiries` })}`,
        });
      } catch (error) {
        console.error("Service request email error:", error.message); // the request itself is saved
      }
    }
    res.status(201).json({ message: THANKS, reference: entry.reference, added, signedIn: Boolean(user), packaged });
  } catch (error) {
    console.error("Service request error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again in a moment." });
  }
};

// ---------- POST /api/services/apply (signed-in customers) ----------
// "Apply and pay" on the Pricing page: a fixed-price package with the person's details. It makes
// (or continues) the request for that service, with the package's price already accepted, and the
// order to pay it. The amount always comes from the saved package, never from the browser.
// One open request per service and person: a second application for the same service is refused
// while the first is open and already has a price, so nobody pays twice for the same help.
export const applyForPackage = async (req, res) => {
  try {
    const parsed = applySchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    if (isTeam(req.user)) return res.status(403).json({ message: "Team accounts can't apply for services. Please use a customer account." });
    const data = parsed.data;
    const pkg = await ServicePackage.findOne({ _id: data.package, status: "published" }).lean();
    if (!pkg) return res.status(400).json({ message: "This package is no longer available. Please choose another one." });
    const opportunity = data.opportunity
      ? await Opportunity.findOne({ _id: data.opportunity, status: "published" }).select("title").lean()
      : null;
    const language = normalizeLanguage(data.language);
    const user = req.user;

    let entry = await ServiceInterest.findOne({
      service: pkg.service, status: { $nin: FINAL_STATUSES }, $or: [{ user: user._id }, { email: user.email }],
    });
    if (entry && (["proposed", "accepted"].includes(entry.quote?.status) || entry.application?.submittedAt)) {
      await ensureReference(entry);
      return res.status(409).json({
        message: `You already have an open request for this service (${entry.reference}). Please continue there, or cancel it first.`,
        reference: entry.reference,
      });
    }

    const application = {
      package: pkg._id, packageTitle: pkg.title,
      dateOfBirth: data.dateOfBirth, address: data.address, passportStatus: data.passportStatus,
      education: data.education, institution: data.institution, result: data.result, englishTest: data.englishTest,
      target: data.target, opportunity: opportunity?._id || null, opportunityTitle: opportunity?.title || "",
      deadline: data.deadline, notes: data.notes, termsAcceptedAt: new Date(), submittedAt: new Date(),
    };
    const message = [data.target, data.notes].filter(Boolean).join("\n\n").slice(0, 1000);
    const isNew = !entry;
    if (entry) {
      // A free question already open for this service: the application continues it.
      entry.application = application;
      entry.user = user._id;
      for (const key of ["phone", "contactBy", "country"]) if (data[key]) entry[key] = data[key];
      if (!entry.option) entry.option = pkg.title;
      entry.lastActivityAt = new Date();
      await entry.save();
      await ensureReference(entry);
    } else {
      entry = await createWithNumber({
        service: pkg.service, name: user.fullName, email: user.email, phone: data.phone, contactBy: data.contactBy,
        country: data.country, option: pkg.title, message, language, user: user._id, application, status: "new",
        history: [{ status: "new", byName: "Customer", reason: "Applied with the form", at: new Date() }], lastActivityAt: new Date(),
      });
      await acknowledge(entry, language).catch((error) => console.error("Acknowledgement error:", error.message));
    }
    await attachPackage(entry, pkg, language, { accepted: true });
    const order = await createOrderForEnquiry(entry);
    if (order) {
      entry.quote.order = order._id;
      entry.quote.paymentStatus = "unpaid";
      entry.markModified("quote");
      await entry.save();
    }

    await notifyAdmins({
      type: "service-interest",
      title: (t) => t("admin.enquiry.applied.title", { name: entry.name, reference: entry.reference }),
      message: `${pkg.title} · ৳${pkg.price} · ${data.target.slice(0, 120)}`,
      emailMessage: (t, lang) => t("admin.email.case", { reference: entry.reference, service: serviceName(entry.service, lang) }),
      link: `/admin/service-waitlist?case=${entry._id}`,
    }, { email: true, service: entry.service });
    await audit(req, { action: "service-enquiry.applied", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: applied for "${pkg.title}" (৳${pkg.price})` });

    res.status(201).json({ reference: entry.reference, order: order?._id || null, isNew });
  } catch (error) {
    console.error("Apply for package error:", error.message);
    res.status(500).json({ message: "Could not send your application. Please try again in a moment." });
  }
};

// ---------- POST /api/services/enquiries/:reference/documents  (form: file, label) ----------
// One document for the request (a transcript, a passport copy, a draft SOP). It is kept as a
// message with the file, like any other, but the team is only alerted when they had asked for it
// (the request was waiting for the customer), so uploading five files does not send five emails.
export const uploadMyDocument = async (req, res) => {
  let form;
  try {
    form = await readForm(req, res);
    const refuse = async (status, message) => { await form.discard(); return res.status(status).json({ message }); };
    if (!form.attachment) return refuse(400, "Please choose a file to upload.");
    const entry = await findMine(req);
    if (!entry) return refuse(404, "Enquiry not found");
    if (FINAL_STATUSES.includes(statusOf(entry))) return refuse(400, "This request is closed.");
    if (entry.messages.length >= MAX_ENQUIRY_MESSAGES) return refuse(400, "This request has too many messages. Please wait for our reply.");
    const label = String(req.body?.label || "").trim().slice(0, 120);
    entry.messages.push({ from: "customer", author: req.user._id, body: label ? `Document: ${label}` : "Document uploaded", attachment: form.attachment });
    const answered = statusOf(entry) === "waiting-customer";
    if (answered) setStatus(entry, "under-review", { by: req.user._id, byName: "Customer", reason: "The customer sent documents" });
    entry.lastActivityAt = new Date();
    await entry.save();
    if (answered) {
      await notifyAdmins({
        type: "service-interest",
        title: (t) => t("admin.enquiry.reply.title", { name: entry.name, reference: entry.reference }),
        message: label || form.attachment.fileName,
        emailMessage: (t, lang) => t("admin.email.case", { reference: entry.reference, service: serviceName(entry.service, lang) }),
        link: `/admin/service-waitlist?case=${entry._id}`,
      }, { email: true, service: entry.service });
    }
    res.status(201).json({ enquiry: customerView(entry, await loadHolidays()) });
  } catch (error) {
    await form?.discard();
    if (error.status === 400) return res.status(400).json({ message: error.message });
    console.error("Upload enquiry document error:", error.message);
    res.status(500).json({ message: "Could not upload the document" });
  }
};

// ============================================================================
// The customer's own enquiries
// ============================================================================

// Enquiries sent as a visitor with this (verified) email become part of the account.
async function linkVisitorEnquiries(user) {
  if (!user.emailVerified) return;
  await ServiceInterest.updateMany({ user: null, email: user.email }, { $set: { user: user._id } });
}

// ---------- GET /api/services/enquiries ----------
export const listMyEnquiries = async (req, res) => {
  try {
    await linkVisitorEnquiries(req.user);
    const entries = await ServiceInterest.find({ user: req.user._id }).sort({ lastActivityAt: -1 }).limit(100).lean();
    const holidays = await loadHolidays();
    // Enquiries sent with this email that wait for the email to be verified before they show.
    const waiting = req.user.emailVerified ? 0 : await ServiceInterest.countDocuments({ user: null, email: req.user.email });
    res.json({
      enquiries: entries.map((e) => {
        const view = customerView(e, holidays);
        return {
          reference: view.reference, service: view.service, status: view.status, stage: view.stage, option: view.option,
          message: view.message.slice(0, 160), nextStep: view.nextStep, needsAction: view.needsAction,
          quote: view.quote ? { status: view.quote.status, amount: view.quote.amount, title: view.quote.title } : null,
          createdAt: view.createdAt, lastActivityAt: view.lastActivityAt,
        };
      }),
      waitingForVerification: waiting,
    });
  } catch (error) {
    console.error("List my enquiries error:", error.message);
    res.status(500).json({ message: "Could not load your enquiries" });
  }
};

// One of MY enquiries, by its reference ("MED-1001"); anyone else's is "not found".
async function findMine(req) {
  await linkVisitorEnquiries(req.user);
  return ServiceInterest.findOne({ reference: String(req.params.reference || "").toUpperCase(), user: req.user._id });
}

// ---------- PATCH /api/services/enquiries/:reference/checklist  { item: 1-5, done } ----------
// The customer ticks what they have ready from the service's "Get ready" list. The team sees it.
export const updateMyChecklist = async (req, res) => {
  try {
    const item = Number(req.body?.item);
    const done = req.body?.done;
    if (!Number.isInteger(item) || item < 1 || item > CHECKLIST_ITEMS || typeof done !== "boolean") {
      return res.status(400).json({ message: "Choose an item from the list" });
    }
    const entry = await findMine(req);
    if (!entry) return res.status(404).json({ message: "Enquiry not found" });
    const set = new Set(entry.checklistDone || []);
    if (done) set.add(item); else set.delete(item);
    entry.checklistDone = [...set].sort((a, b) => a - b);
    await entry.save();
    res.json({ checklistDone: entry.checklistDone });
  } catch (error) {
    console.error("Checklist error:", error.message);
    res.status(500).json({ message: "Could not save the list" });
  }
};

// ---------- GET /api/services/enquiries/:reference ----------
export const getMyEnquiry = async (req, res) => {
  try {
    const entry = await findMine(req);
    if (!entry) return res.status(404).json({ message: "Enquiry not found" });
    res.json({ enquiry: customerView(entry, await loadHolidays()) });
  } catch (error) {
    console.error("Get my enquiry error:", error.message);
    res.status(500).json({ message: "Could not load the enquiry" });
  }
};

// ---------- GET /api/services/enquiries/:reference/files/:messageId/link ----------
export const myEnquiryFileLink = async (req, res) => {
  try {
    await sendFileLink(res, await findMine(req), req.params.messageId, { forCustomer: true });
  } catch (error) {
    console.error("Enquiry file link error:", error.message);
    res.status(500).json({ message: "Could not prepare the download" });
  }
};

// ---------- POST /api/services/enquiries/:reference/messages  { body } (+ optional file) ----------
export const replyToMyEnquiry = async (req, res) => {
  let form;
  try {
    form = await readForm(req, res);
    const refuse = async (status, message) => { await form.discard(); return res.status(status).json({ message }); };
    const parsed = enquiryMessageSchema.safeParse(req.body ?? {});
    if (!parsed.success) return refuse(400, firstIssue(parsed));
    const entry = await findMine(req);
    if (!entry) return refuse(404, "Enquiry not found");
    if (FINAL_STATUSES.includes(statusOf(entry))) return refuse(400, "This enquiry is closed. Please send a new request on the service's page.");
    if (entry.messages.length >= MAX_ENQUIRY_MESSAGES) return refuse(400, "This enquiry has too many messages. Please wait for our reply.");
    entry.messages.push({ from: "customer", author: req.user._id, body: parsed.data.body, attachment: form.attachment });
    if (statusOf(entry) === "waiting-customer") setStatus(entry, "under-review", { by: req.user._id, byName: "Customer", reason: "The customer replied" });
    entry.lastActivityAt = new Date();
    await entry.save();
    await notifyAdmins({
      type: "service-interest",
      title: (t) => t("admin.enquiry.reply.title", { name: entry.name, reference: entry.reference }),
      message: parsed.data.body.slice(0, 160),
      emailMessage: (t, lang) => t("admin.email.case", { reference: entry.reference, service: serviceName(entry.service, lang) }),
      link: `/admin/service-waitlist?case=${entry._id}`,
    }, { email: true, service: entry.service });
    res.status(201).json({ enquiry: customerView(entry, await loadHolidays()) });
  } catch (error) {
    await form?.discard();
    if (error.status === 400) return res.status(400).json({ message: error.message });
    console.error("Reply to enquiry error:", error.message);
    res.status(500).json({ message: "Could not send your message" });
  }
};

// ---------- POST /api/services/enquiries/:reference/quote  { decision, reason } ----------
export const decideMyQuote = async (req, res) => {
  try {
    const parsed = quoteDecisionSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const entry = await findMine(req);
    if (!entry) return res.status(404).json({ message: "Enquiry not found" });
    if (entry.quote?.status !== "proposed") return res.status(400).json({ message: "There is no estimate waiting for your decision." });
    if (entry.quote.validUntil && new Date(entry.quote.validUntil).getTime() + 24 * HOUR < Date.now()) {
      return res.status(400).json({ message: "This estimate has expired. Please ask the team for a new one." });
    }
    const accepted = parsed.data.decision === "accept";
    entry.quote.status = accepted ? "accepted" : "declined";
    entry.quote.decidedAt = new Date();
    entry.quote.declineReason = accepted ? "" : parsed.data.reason;
    setStatus(entry, accepted ? "in-progress" : "under-review", {
      by: req.user._id, byName: "Customer", reason: accepted ? "The customer accepted the estimate" : `The customer declined the estimate${parsed.data.reason ? `: ${parsed.data.reason}` : ""}`,
    });
    entry.lastActivityAt = new Date();
    entry.markModified("quote");
    await entry.save();
    // Accepting is the customer's confirmation of the price: the order to pay it is made now
    // (the amount comes from the saved estimate, never from the browser).
    if (accepted) {
      const order = await createOrderForEnquiry(entry);
      if (order) {
        entry.quote.order = order._id;
        entry.quote.paymentStatus = "unpaid";
        entry.markModified("quote");
        await entry.save();
      }
    }
    await notifyAdmins({
      type: "service-interest",
      title: (t) => t(accepted ? "admin.enquiry.accepted.title" : "admin.enquiry.declined.title", { name: entry.name, reference: entry.reference }),
      message: accepted ? entry.quote.title : parsed.data.reason.slice(0, 160),
      emailMessage: (t, lang) => t("admin.email.case", { reference: entry.reference, service: serviceName(entry.service, lang) }),
      link: `/admin/service-waitlist?case=${entry._id}`,
    }, { email: true, service: entry.service });
    res.json({ enquiry: customerView(entry, await loadHolidays()) });
  } catch (error) {
    console.error("Quote decision error:", error.message);
    res.status(500).json({ message: "Could not save your decision" });
  }
};

// ---------- POST /api/services/enquiries/:reference/cancel ----------
export const cancelMyEnquiry = async (req, res) => {
  try {
    const entry = await findMine(req);
    if (!entry) return res.status(404).json({ message: "Enquiry not found" });
    if (FINAL_STATUSES.includes(statusOf(entry))) return res.status(400).json({ message: "This enquiry is already closed." });
    setStatus(entry, "cancelled", { by: req.user._id, byName: "Customer", reason: "Cancelled by the customer" });
    if (entry.quote?.status === "proposed") { entry.quote.status = "withdrawn"; entry.markModified("quote"); }
    entry.lastActivityAt = new Date();
    await entry.save();
    await cancelUnpaidOrders(entry);
    await notifyAdmins({
      type: "service-interest",
      title: (t) => t("admin.enquiry.cancelled.title", { name: entry.name, reference: entry.reference }),
      emailMessage: (t, lang) => t("admin.email.case", { reference: entry.reference, service: serviceName(entry.service, lang) }),
      link: `/admin/service-waitlist?case=${entry._id}`,
    }, { email: true, service: entry.service });
    res.json({ enquiry: customerView(entry, await loadHolidays()) });
  } catch (error) {
    console.error("Cancel enquiry error:", error.message);
    res.status(500).json({ message: "Could not cancel the enquiry" });
  }
};

// ============================================================================
// Admin -> Service requests
// ============================================================================

// For the admin dashboard: open enquiries, new ones, those past the reply target, those waiting
// for the customer, and the open ones per service (same rules as the Service requests filters).
export async function enquiryStats(now = new Date()) {
  const open = { status: { $nin: FINAL_STATUSES } };
  const cutoff = overdueCutoff(now, await loadHolidays());
  const [openCount, newCount, overdue, waiting, byService] = await Promise.all([
    ServiceInterest.countDocuments(open),
    ServiceInterest.countDocuments({ status: "new" }),
    ServiceInterest.countDocuments({ ...open, firstReplyAt: null, createdAt: { $lt: cutoff } }),
    ServiceInterest.countDocuments({ ...open, $or: [{ status: "waiting-customer" }, { "quote.status": "proposed" }] }),
    ServiceInterest.aggregate([{ $match: open }, { $group: { _id: "$service", count: { $sum: 1 } } }]),
  ]);
  const perService = Object.fromEntries(SERVICE_KINDS.map((k) => [k, 0]));
  for (const row of byService) if (row._id in perService) perService[row._id] = row.count;
  return { open: openCount, new: newCount, overdue, waiting, byService: perService };
}

const ADMIN_VIEWS = ["open", "overdue", "waiting", "closed", "all"];

// ---------- GET /api/admin/service-waitlist?service=&view=&status=&q=&page= ----------
export const adminListWaitlist = async (req, res) => {
  try {
    const holidays = await loadHolidays();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 25;
    const filter = {};
    // Staff see only their services (req.serviceScope); admins see all (null).
    const scope = req.serviceScope;
    const visible = scope ? SERVICE_KINDS.filter((s) => scope.includes(s)) : SERVICE_KINDS;
    filter.service = visible.includes(req.query.service) ? req.query.service : { $in: visible };
    const view = ADMIN_VIEWS.includes(req.query.view) ? req.query.view : "all";
    if (ENQUIRY_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status === "acknowledged" ? { $in: ["acknowledged", "contacted"] } : req.query.status;
    } else if (view === "open" || view === "overdue") {
      filter.status = { $nin: FINAL_STATUSES };
    } else if (view === "waiting") {
      filter.$or = [{ status: "waiting-customer" }, { "quote.status": "proposed" }];
    } else if (view === "closed") {
      filter.status = { $in: FINAL_STATUSES };
    }
    if (view === "overdue") {
      filter.firstReplyAt = null;
      filter.createdAt = { $lt: overdueCutoff(new Date(), holidays) };
    }
    // Search by reference, name or email (as plain text, never as a pattern).
    const q = String(req.query.q || "").trim().slice(0, 100);
    if (q) {
      const safe = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$and = [{ $or: [{ reference: safe }, { name: safe }, { email: safe }] }];
    }
    const [entries, total, byService] = await Promise.all([
      ServiceInterest.find(filter).sort({ lastActivityAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .select("-notes -history").populate("assignedTo", "fullName").populate("contactedBy", "fullName").lean(),
      ServiceInterest.countDocuments(filter),
      ServiceInterest.aggregate([{ $match: { service: { $in: visible } } }, { $group: {
        _id: "$service",
        total: { $sum: 1 },
        new: { $sum: { $cond: [{ $eq: ["$status", "new"] }, 1, 0] } },
        open: { $sum: { $cond: [{ $in: ["$status", FINAL_STATUSES] }, 0, 1] } },
      } }]),
    ]);
    const counts = Object.fromEntries(visible.map((s) => [s, { total: 0, new: 0, open: 0 }]));
    for (const row of byService) counts[row._id] = { total: row.total, new: row.new, open: row.open };
    const now = Date.now();
    res.json({
      entries: entries.map((e) => ({ ...e, status: statusOf(e), overdue: isOverdue(e, holidays, now), replyDueAt: replyDueAt(e, holidays), needsCustomer: needsCustomer(e), messageCount: e.messages?.length || 0, messages: undefined })),
      total, page, pages: Math.max(1, Math.ceil(total / limit)), counts,
    });
  } catch (error) {
    console.error("List service waitlist error:", error.message);
    res.status(500).json({ message: "Could not load the requests" });
  }
};

// Who may handle a case: every active admin, and active staff members of its service.
const handlersOf = (service) => ({ isActive: true, $or: [{ role: "admin" }, { role: "staff", staffServices: service }] });

// The whole case for the team, with the people it can be assigned to ("admins": admins and staff).
async function adminCase(entry) {
  await entry.populate([{ path: "assignedTo", select: "fullName email" }, { path: "user", select: "fullName email emailVerified" }, { path: "messages.author", select: "fullName role" }, { path: "messages.reviewedBy", select: "fullName" }]);
  const admins = await User.find(handlersOf(entry.service)).select("fullName role").sort({ fullName: 1 }).lean();
  const plain = entry.toObject();
  const holidays = await loadHolidays();
  plain.messages = (plain.messages || []).map((m) => ({ ...m, attachment: fileInfo(m.attachment) }));
  // The order that pays this case's accepted price: how SSLCommerz confirmed it (validated on the
  // server with SSLCommerz's validation service before it was marked paid).
  const payment = entry.quote?.order
    ? await Order.findById(entry.quote.order).select("status amount currency paidAt paymentRef gatewayValId paymentMethod refundRequest.status").lean()
    : null;
  return {
    payment,
    enquiry: { ...plain, journey: buildJourney(entry, holidays), status: statusOf(entry), overdue: isOverdue(entry, holidays), replyDueAt: replyDueAt(entry, holidays), details: entry.details ? Object.fromEntries(entry.details) : {} },
    admins,
  };
}

async function findCase(req, res) {
  try {
    const entry = await ServiceInterest.findById(req.params.id);
    // A staff member asking for another service's case gets "not found", the same as a wrong id.
    if (!entry || (req.serviceScope && !req.serviceScope.includes(entry.service))) {
      res.status(404).json({ message: "Request not found" }); return null;
    }
    return await ensureReference(entry);
  } catch (error) {
    if (error.name === "CastError") { res.status(404).json({ message: "Request not found" }); return null; }
    throw error;
  }
}
const adminName = (req) => req.user.fullName || "Admin";

// ---------- GET /api/admin/service-waitlist/:id ----------
export const adminGetEnquiry = async (req, res) => {
  try {
    const entry = await findCase(req, res);
    if (!entry) return;
    res.json(await adminCase(entry));
  } catch (error) {
    console.error("Get enquiry error:", error.message);
    res.status(500).json({ message: "Could not load the request" });
  }
};

// ---------- PATCH /api/admin/service-waitlist/:id  { status, reason, nextStep, assignedTo } ----------
export const adminUpdateInterest = async (req, res) => {
  try {
    const parsed = enquiryUpdateSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const entry = await findCase(req, res);
    if (!entry) return;
    const { reason, nextStep, assignedTo } = parsed.data;
    const status = parsed.data.status === "contacted" ? "acknowledged" : parsed.data.status;
    const changes = [];

    if (assignedTo !== undefined) {
      if (assignedTo) {
        const handler = await User.exists({ _id: assignedTo, ...handlersOf(entry.service) });
        if (!handler) return res.status(400).json({ message: "Choose an active admin or a staff member of this service" });
      }
      if (String(entry.assignedTo || "") !== String(assignedTo || "")) {
        entry.assignedTo = assignedTo || null;
        changes.push(assignedTo ? "assigned it" : "unassigned it");
      }
    }
    let stepChanged = false;
    if (nextStep !== undefined && nextStep !== entry.nextStep) {
      entry.nextStep = nextStep;
      stepChanged = true;
      changes.push("changed the next step");
    }
    let statusChanged = false;
    if (status) {
      statusChanged = setStatus(entry, status, { by: req.user._id, byName: adminName(req), reason });
      if (statusChanged) {
        changes.push(`set the status to ${status}`);
        if (status === "acknowledged" && !entry.contactedAt) { entry.contactedAt = new Date(); entry.contactedBy = req.user._id; }
      }
    }
    if (!changes.length) return res.json(await adminCase(entry));
    entry.lastActivityAt = new Date();
    await entry.save();
    if (statusChanged && status === "cancelled") await cancelUnpaidOrders(entry);

    // The customer hears about a new status (with the next step, if any) or a new next step.
    if (statusChanged || stepChanged) {
      const shown = statusOf(entry);
      await tellCustomer(entry, {
        title: statusTitle(entry, shown),
        message: entry.nextStep || "",
        emailText: (t) => `${t("enquiry.update.title", { reference: entry.reference, status: t(`enquiry.status.${shown}`) })}${entry.nextStep ? `\n\n${entry.nextStep}` : ""}`,
      });
    }
    await audit(req, {
      action: "service-enquiry.updated", targetType: "service-interest", targetId: entry._id,
      summary: `${entry.reference}: ${changes.join(", ")}${reason ? ` (${reason.slice(0, 100)})` : ""}`,
    });
    res.json(await adminCase(entry));
  } catch (error) {
    console.error("Update enquiry error:", error.message);
    res.status(500).json({ message: "Could not update the request" });
  }
};

// Sends a team message to the customer: the status changes it brings, the notice/email, the log.
// Used when an admin writes, and when an admin approves a staff member's message.
async function deliverTeamMessage(req, entry, message, { askCustomer = false, sender = req.user } = {}) {
  if (!entry.firstReplyAt) entry.firstReplyAt = new Date();
  const by = { by: sender._id, byName: sender.fullName || "Admin" };
  if (askCustomer) setStatus(entry, "waiting-customer", { ...by, reason: "Asked the customer a question" });
  else if (statusOf(entry) === "new") setStatus(entry, "acknowledged", { ...by, reason: "First reply sent" });
  if (!entry.contactedAt) { entry.contactedAt = new Date(); entry.contactedBy = sender._id; }
  entry.lastActivityAt = new Date();
  await entry.save();
  // With a file attached, the email says the document is ready (and names the file).
  const { body } = message;
  const file = message.attachment?.fileName;
  await tellCustomer(entry, file ? {
    title: (t) => t("enquiry.file.title", { reference: entry.reference }),
    message: (t) => t("enquiry.file.message", { reference: entry.reference, file }),
    emailText: (t) => t("enquiry.email.file", { reference: entry.reference, file, body }),
  } : {
    title: (t) => t("enquiry.message.title", { reference: entry.reference }),
    message: body.length > 300 ? `${body.slice(0, 300)}…` : body,
    emailText: (t) => t("enquiry.email.message", { reference: entry.reference, body }),
  });
}

// A staff member's message is waiting: tell the admins (in the dashboard).
const askAdminsToCheck = (entry, staffName) =>
  notifyAdmins({
    type: "service-enquiry",
    title: (t) => t("admin.review.waiting.title", { reference: entry.reference }),
    message: (t) => t("admin.review.waiting.message", { name: staffName, reference: entry.reference }),
    link: `/admin/service-waitlist?case=${entry._id}`,
  });

// ---------- POST /api/admin/service-waitlist/:id/messages  { body, askCustomer } ----------
// An admin's message goes to the customer at once. A staff member's message waits for an admin
// to check it (review: "waiting"); the customer sees nothing until it is approved.
export const adminSendMessage = async (req, res) => {
  let form;
  try {
    form = await readForm(req, res);
    const parsed = teamMessageSchema.safeParse(req.body ?? {});
    if (!parsed.success) { await form.discard(); return res.status(400).json({ message: firstIssue(parsed) }); }
    const entry = await findCase(req, res);
    if (!entry) { await form.discard(); return; }
    if (entry.messages.length >= MAX_ENQUIRY_MESSAGES) { await form.discard(); return res.status(400).json({ message: "This request has the most messages it can hold." }); }
    const { body, askCustomer, deliverable } = parsed.data;
    if (deliverable && !form.attachment) { await form.discard(); return res.status(400).json({ message: "Attach the finished file to send it as a finished document." }); }
    const needsCheck = req.user.role === "staff";
    entry.messages.push({ from: "team", author: req.user._id, body, attachment: form.attachment, deliverable, ...(needsCheck ? { review: "waiting", askCustomer } : {}) });

    if (needsCheck) {
      entry.lastActivityAt = new Date();
      await entry.save();
      await askAdminsToCheck(entry, adminName(req));
      await audit(req, { action: "service-enquiry.message-for-check", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: wrote a message for an admin to check` });
      return res.status(201).json({ ...(await adminCase(entry)), waitingForCheck: true });
    }

    await deliverTeamMessage(req, entry, entry.messages.at(-1), { askCustomer });
    await audit(req, {
      action: "service-enquiry.message", targetType: "service-interest", targetId: entry._id,
      summary: `${entry.reference}: sent a message to the customer${askCustomer ? " and is waiting for an answer" : ""}`,
    }); // the message text stays out of the log
    res.status(201).json(await adminCase(entry));
  } catch (error) {
    await form?.discard();
    if (error.status === 400) return res.status(400).json({ message: error.message });
    console.error("Enquiry message error:", error.message);
    res.status(500).json({ message: "Could not send the message" });
  }
};

// The message of this case that is waiting for (or was returned from) an admin's check.
function messageForCheck(entry, req, res) {
  const message = mongoose.isValidObjectId(req.params.messageId) ? entry.messages.id(req.params.messageId) : null;
  if (!message || !message.review) { res.status(404).json({ message: "There is no message waiting for a check here" }); return null; }
  return message;
}

// ---------- POST /api/admin/service-waitlist/:id/messages/:messageId/approve  { body? } (admins) ----------
// Sends a staff member's message to the customer (with the admin's corrections, if any).
export const adminApproveMessage = async (req, res) => {
  try {
    const parsed = approveMessageSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const entry = await findCase(req, res);
    if (!entry) return;
    const message = messageForCheck(entry, req, res);
    if (!message) return;
    if (message.review !== "waiting") return res.status(409).json({ message: "This message was returned to the staff member. Wait for their new version." });
    const edited = parsed.data.body !== undefined && parsed.data.body !== message.body;
    if (parsed.data.body !== undefined) message.body = parsed.data.body;
    message.review = "";
    message.reviewNote = "";
    message.reviewedBy = req.user._id;
    message.reviewedAt = new Date();
    // The customer sees it as sent now, after the messages written in the meantime.
    message.createdAt = new Date();
    const author = await User.findById(message.author).select("fullName").lean();
    await deliverTeamMessage(req, entry, message, { askCustomer: message.askCustomer, sender: author || req.user });
    if (author) {
      await notify(author._id, {
        type: "service-enquiry",
        title: (t) => t("staff.review.approved.title", { reference: entry.reference }),
        message: (t) => t(edited ? "staff.review.approved.edited" : "staff.review.approved.message", { reference: entry.reference }),
        link: `/admin/service-waitlist?case=${entry._id}`,
      });
    }
    await audit(req, {
      action: "service-enquiry.message-approved", targetType: "service-interest", targetId: entry._id,
      summary: `${entry.reference}: approved a staff message${edited ? " (with changes)" : ""} and sent it to the customer`,
    });
    res.json(await adminCase(entry));
  } catch (error) {
    console.error("Approve message error:", error.message);
    res.status(500).json({ message: "Could not approve the message" });
  }
};

// ---------- POST /api/admin/service-waitlist/:id/messages/:messageId/return  { note } (admins) ----------
export const adminReturnMessage = async (req, res) => {
  try {
    const parsed = returnMessageSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const entry = await findCase(req, res);
    if (!entry) return;
    const message = messageForCheck(entry, req, res);
    if (!message) return;
    message.review = "returned";
    message.reviewNote = parsed.data.note;
    message.reviewedBy = req.user._id;
    message.reviewedAt = new Date();
    await entry.save();
    if (message.author) {
      await notify(message.author, {
        type: "service-enquiry",
        title: (t) => t("staff.review.returned.title", { reference: entry.reference }),
        message: (t) => t("staff.review.returned.message", { reference: entry.reference, note: parsed.data.note }),
        link: `/admin/service-waitlist?case=${entry._id}`,
      });
    }
    await audit(req, { action: "service-enquiry.message-returned", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: returned a staff message with a note` });
    res.json(await adminCase(entry));
  } catch (error) {
    console.error("Return message error:", error.message);
    res.status(500).json({ message: "Could not return the message" });
  }
};

// The writer (or an admin) may change or withdraw a message that is not sent yet.
const mayChange = (req, message) => req.user.role === "admin" || String(message.author) === String(req.user._id);

// ---------- PATCH /api/admin/service-waitlist/:id/messages/:messageId  { body, askCustomer? } (team) ----------
// A corrected version goes back to the admins to check.
export const adminEditPendingMessage = async (req, res) => {
  try {
    const parsed = editMessageSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const entry = await findCase(req, res);
    if (!entry) return;
    const message = messageForCheck(entry, req, res);
    if (!message) return;
    if (!mayChange(req, message)) return res.status(403).json({ message: "Only the person who wrote it can change this message" });
    message.body = parsed.data.body;
    if (parsed.data.askCustomer !== undefined) message.askCustomer = parsed.data.askCustomer;
    message.review = "waiting";
    message.reviewNote = "";
    await entry.save();
    await askAdminsToCheck(entry, adminName(req));
    await audit(req, { action: "service-enquiry.message-for-check", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: corrected a message for an admin to check` });
    res.json(await adminCase(entry));
  } catch (error) {
    console.error("Edit pending message error:", error.message);
    res.status(500).json({ message: "Could not save the message" });
  }
};

// ---------- DELETE /api/admin/service-waitlist/:id/messages/:messageId (team) ----------
// Withdraws a message that was never sent (waiting or returned), with its file.
export const adminWithdrawPendingMessage = async (req, res) => {
  try {
    const entry = await findCase(req, res);
    if (!entry) return;
    const message = messageForCheck(entry, req, res);
    if (!message) return;
    if (!mayChange(req, message)) return res.status(403).json({ message: "Only the person who wrote it can withdraw this message" });
    const fileUrl = message.attachment?.fileUrl;
    message.deleteOne();
    await entry.save();
    if (fileUrl) await deleteUploadIfUnused(fileUrl);
    await audit(req, { action: "service-enquiry.message-withdrawn", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: withdrew a message that was not sent` });
    res.json(await adminCase(entry));
  } catch (error) {
    console.error("Withdraw message error:", error.message);
    res.status(500).json({ message: "Could not withdraw the message" });
  }
};

// ---------- GET /api/admin/service-waitlist/:id/files/:messageId/link ----------
export const adminEnquiryFileLink = async (req, res) => {
  try {
    const entry = await findCase(req, res);
    if (!entry) return;
    await sendFileLink(res, entry, req.params.messageId);
    if (res.statusCode === 200) await audit(req, { action: "service-enquiry.file-opened", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: opened a file sent with a message` });
  } catch (error) {
    console.error("Admin enquiry file link error:", error.message);
    if (!res.headersSent) res.status(500).json({ message: "Could not prepare the download" });
  }
};

// ---------- POST /api/admin/service-waitlist/:id/notes  { body } (team only) ----------
export const adminAddNote = async (req, res) => {
  try {
    const parsed = enquiryNoteSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const entry = await findCase(req, res);
    if (!entry) return;
    if (entry.notes.length >= MAX_ENQUIRY_NOTES) return res.status(400).json({ message: "This request has the most notes it can hold." });
    entry.notes.push({ author: req.user._id, authorName: adminName(req), body: parsed.data.body });
    await entry.save();
    await audit(req, { action: "service-enquiry.note", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: added an internal note` });
    res.status(201).json(await adminCase(entry));
  } catch (error) {
    console.error("Enquiry note error:", error.message);
    res.status(500).json({ message: "Could not save the note" });
  }
};

// ---------- PUT /api/admin/service-waitlist/:id/quote  (send or replace the estimate) ----------
export const adminSetQuote = async (req, res) => {
  try {
    const parsed = enquiryQuoteSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: firstIssue(parsed) });
    const entry = await findCase(req, res);
    if (!entry) return;
    if (FINAL_STATUSES.includes(statusOf(entry))) return res.status(400).json({ message: "Reopen the request before sending an estimate." });
    if (entry.quote?.status === "accepted") return res.status(400).json({ message: "The customer already accepted the current estimate." });
    const { validUntil, ...quote } = parsed.data;
    entry.quote = { ...quote, currency: "BDT", validUntil: validUntil ? new Date(`${validUntil}T23:59:59+06:00`) : null, status: "proposed", sentAt: new Date(), decidedAt: null, declineReason: "" };
    setStatus(entry, "awaiting-decision", { by: req.user._id, byName: adminName(req), reason: `Sent ${quote.kind === "quote" ? "a quote" : "an estimate"}` });
    if (!entry.firstReplyAt) entry.firstReplyAt = new Date();
    entry.lastActivityAt = new Date();
    await entry.save();
    await tellCustomer(entry, {
      title: (t) => t("enquiry.quote.title", { reference: entry.reference }),
      message: (t, lang) => t("enquiry.quote.message", { title: quote.title, amount: taka(quote.amount, lang) }),
    });
    await audit(req, { action: "service-enquiry.quote", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: sent ${quote.kind === "quote" ? "a quote" : "an estimate"} of ৳${quote.amount}` });
    res.json(await adminCase(entry));
  } catch (error) {
    console.error("Enquiry quote error:", error.message);
    res.status(500).json({ message: "Could not save the estimate" });
  }
};

// ---------- DELETE /api/admin/service-waitlist/:id/quote  (withdraw an estimate not yet decided) ----------
export const adminWithdrawQuote = async (req, res) => {
  try {
    const entry = await findCase(req, res);
    if (!entry) return;
    if (entry.quote?.status !== "proposed") return res.status(400).json({ message: "There is no open estimate to withdraw." });
    entry.quote.status = "withdrawn";
    entry.markModified("quote");
    setStatus(entry, "under-review", { by: req.user._id, byName: adminName(req), reason: "Withdrew the estimate" });
    entry.lastActivityAt = new Date();
    await entry.save();
    await audit(req, { action: "service-enquiry.quote-withdrawn", targetType: "service-interest", targetId: entry._id, summary: `${entry.reference}: withdrew the estimate` });
    res.json(await adminCase(entry));
  } catch (error) {
    console.error("Withdraw quote error:", error.message);
    res.status(500).json({ message: "Could not withdraw the estimate" });
  }
};

// ---------- DELETE /api/admin/service-waitlist/:id ----------
export const adminDeleteInterest = async (req, res) => {
  try {
    const entry = await ServiceInterest.findByIdAndDelete(req.params.id);
    if (!entry) return res.status(404).json({ message: "Entry not found" });
    await cancelUnpaidOrders(entry); // paid orders stay: they are financial records
    for (const m of entry.messages || []) if (m.attachment?.fileUrl) await deleteUploadIfUnused(m.attachment.fileUrl);
    await audit(req, { action: "service-interest.deleted", targetType: "service-interest", targetId: entry._id, summary: `Deleted the ${entry.service} request ${entry.reference || ""}`.trim() });
    res.json({ message: "Deleted" });
  } catch (error) {
    if (error.name === "CastError") return res.status(404).json({ message: "Entry not found" });
    console.error("Delete service waitlist error:", error.message);
    res.status(500).json({ message: "Could not delete the entry" });
  }
};
