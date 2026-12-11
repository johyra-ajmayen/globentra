import crypto from "crypto";
import { primaryClientUrl } from "../config/env.js";
import SiteInfo from "../models/siteInfo.js";

// ============================================================================
// Sending email
//
// EMAIL_PROVIDER chooses how emails leave the server:
//   - "mock" (the default): nothing is sent. Emails are kept in a small in-memory "outbox"
//     (newest 50, lost on restart) that admins can read in Admin -> Email, so password
//     reset and verification can be demonstrated without an email service.
//   - "brevo" (Module 32): real emails through Brevo's HTTPS API (https://api.brevo.com).
//     Not SMTP on purpose: Render's free plan blocks the SMTP ports (25, 465, 587).
//     Needs BREVO_API_KEY and EMAIL_FROM (a sender address verified in Brevo).
//   - "mailjet": real emails through Mailjet's HTTPS Send API v3.1 (https://api.mailjet.com),
//     a free alternative to Brevo. Needs MAILJET_API_KEY, MAILJET_SECRET_KEY and EMAIL_FROM
//     (a sender address verified in Mailjet).
//
// The dev inbox shows working links, so it is NEVER available when NODE_ENV=production.
// ============================================================================

export const EMAIL_PROVIDERS = ["mock", "brevo", "mailjet"];
// The services that really deliver email, and the name shown to admins.
export const REAL_EMAIL_PROVIDERS = { brevo: "Brevo", mailjet: "Mailjet" };
export const emailProvider = () => process.env.EMAIL_PROVIDER || "mock";
export const isMockEmail = () => emailProvider() === "mock";
// Off in production, unless ALLOW_DEV_INBOX=1 is set on purpose: useful for an online DEMO
// (e.g. a practicum presentation), where no real email service exists. The inbox stays admin-only.
export const devInboxEnabled = () =>
  isMockEmail() && (process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_INBOX === "1");

const outbox = [];
const OUTBOX_SIZE = 50;

export const getMockOutbox = () => [...outbox];
export const clearMockOutbox = () => { outbox.length = 0; };

export const senderName = () => (process.env.EMAIL_FROM_NAME || "GLOBENTRA").slice(0, 70);
export const senderEmail = () => String(process.env.EMAIL_FROM || "").trim();

// ---------- Brevo ----------
// One call to Brevo's "send a transactional email" API. Kept in an object so tests can replace
// it (they never contact Brevo). The API key is only read here and never logged or returned.
export const brevo = {
  async send(payload) {
    let response;
    try {
      response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: { "api-key": process.env.BREVO_API_KEY || "", "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
    } catch (error) {
      throw new Error(`Could not reach Brevo (${error.name === "TimeoutError" ? "timed out" : error.message})`);
    }
    let body = {};
    try { body = await response.json(); } catch { /* not JSON */ }
    if (!response.ok) {
      // Brevo explains refusals as { code, message }, e.g. an unverified sender or a blocked IP.
      throw new Error(`Brevo refused the email (${response.status}${body.code ? ` ${body.code}` : ""}): ${body.message || "no reason given"}`);
    }
    return { messageId: body.messageId || "" };
  },
};

// ---------- Mailjet ----------
// One call to Mailjet's Send API v3.1. Same idea as Brevo above: replaceable in tests, and the
// keys are only read here (as HTTP Basic auth) and never logged or returned.
export const mailjet = {
  async send(payload) {
    const keys = `${process.env.MAILJET_API_KEY || ""}:${process.env.MAILJET_SECRET_KEY || ""}`;
    let response;
    try {
      response = await fetch("https://api.mailjet.com/v3.1/send", {
        method: "POST",
        headers: { authorization: `Basic ${Buffer.from(keys).toString("base64")}`, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
    } catch (error) {
      throw new Error(`Could not reach Mailjet (${error.name === "TimeoutError" ? "timed out" : error.message})`);
    }
    let body = {};
    try { body = await response.json(); } catch { /* not JSON */ }
    const result = body.Messages?.[0];
    if (!response.ok || result?.Status === "error") {
      // Mailjet explains refusals either per message ({ Messages: [{ Errors: [...] }] }, e.g. an
      // unverified sender) or for the whole request ({ ErrorMessage }, e.g. wrong keys).
      const reason = result?.Errors?.map((e) => e.ErrorMessage).filter(Boolean).join("; ") || body.ErrorMessage || "no reason given";
      throw new Error(`Mailjet refused the email (${response.status}): ${reason}`);
    }
    return { messageId: String(result?.To?.[0]?.MessageUUID || "") };
  },
};

// ---------- the HTML version ----------
const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const URL_PATTERN = /(https?:\/\/[^\s<>"']+)/g;

// Plain text -> simple branded HTML. Everything is escaped first; only web addresses become
// links. Nothing a user typed can add HTML to the email.
export function renderEmailHtml(text, { lang = "en" } = {}) {
  const paragraphs = String(text).split(/\n{2,}/).map((block) => {
    const html = block.split(URL_PATTERN).map((part, i) => (i % 2 === 1
      ? `<a href="${escapeHtml(part)}" style="color:#7653B8;font-weight:600;word-break:break-all;">${escapeHtml(part)}</a>`
      : escapeHtml(part).replaceAll("\n", "<br>"))).join("");
    return `<p style="margin:0 0 16px;">${html}</p>`;
  }).join("");
  const site = escapeHtml(primaryClientUrl());
  return `<!doctype html><html lang="${lang === "bn" ? "bn" : "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F6F3FB;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F3FB;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;border:1px solid #E6DFF2;">
<tr><td style="padding:22px 28px;border-bottom:1px solid #EFE9FA;font-family:Georgia,serif;font-size:22px;font-weight:bold;color:#7653B8;">GLOBENTRA</td></tr>
<tr><td style="padding:24px 28px 8px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#282333;">${paragraphs}</td></tr>
<tr><td style="padding:16px 28px 22px;border-top:1px solid #EFE9FA;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#6B6478;">GLOBENTRA · <a href="${site}" style="color:#6B6478;">${site}</a></td></tr>
</table></td></tr></table></body></html>`;
}

// Replies go to the business's contact email (Admin -> Site & contact info), when it is set.
async function replyToAddress() {
  try {
    const info = await SiteInfo.findOne({ key: "main" }).select("email").lean();
    return info?.email || "";
  } catch {
    return "";
  }
}

// to: address   subject: short line   text: plain-text body
// Optional: toName, lang ("en"/"bn", for the HTML), tag (a short label shown in the email
// service's logs).
export async function sendEmail({ to, toName = "", subject, text, lang = "en", tag = "" }) {
  if (emailProvider() === "mailjet") {
    const replyTo = await replyToAddress();
    const message = {
      From: { Email: senderEmail(), Name: senderName() },
      To: [toName ? { Email: to, Name: String(toName).slice(0, 70) } : { Email: to }],
      Subject: subject,
      TextPart: text,
      HTMLPart: renderEmailHtml(text, { lang }),
      ...(replyTo ? { ReplyTo: { Email: replyTo, Name: senderName() } } : {}),
      ...(tag ? { CustomID: String(tag).slice(0, 64) } : {}),
    };
    return mailjet.send({ Messages: [message] });
  }
  if (emailProvider() === "brevo") {
    const replyTo = await replyToAddress();
    const payload = {
      sender: { name: senderName(), email: senderEmail() },
      to: [toName ? { email: to, name: String(toName).slice(0, 70) } : { email: to }],
      subject,
      textContent: text,
      htmlContent: renderEmailHtml(text, { lang }),
      ...(replyTo ? { replyTo: { email: replyTo, name: senderName() } } : {}),
      ...(tag ? { tags: [tag] } : {}),
    };
    return brevo.send(payload);
  }
  if (!isMockEmail()) {
    // An unknown provider: fail loudly instead of pretending the email was sent.
    throw new Error(`Email provider "${emailProvider()}" is not supported`);
  }
  outbox.unshift({ id: crypto.randomUUID(), to, subject, text, sentAt: new Date().toISOString() });
  outbox.length = Math.min(outbox.length, OUTBOX_SIZE);
  // Only who/what is logged: the body contains a secret link.
  console.log(`[mock email] to=${to} subject="${subject}"`);
  return { messageId: "" };
}

// ---------- one-time tokens for email links ----------
// The RAW token goes into the link in the email. Only its SHA-256 HASH is stored in the database,
// so someone who could read the database still could not use the links.
export function createEmailToken() {
  const raw = crypto.randomBytes(32).toString("hex");
  return { raw, hash: hashEmailToken(raw) };
}
export const hashEmailToken = (raw) => crypto.createHash("sha256").update(String(raw)).digest("hex");

// Links point at the React app (the first CLIENT_URL), which then calls the API with the token.
export const appLink = (path, token) => `${primaryClientUrl()}${path}?token=${encodeURIComponent(token)}`;
