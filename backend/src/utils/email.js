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
//   - "gmail": real emails from a Gmail account, through Google's Gmail API over HTTPS
//     (https://gmail.googleapis.com). Not SMTP on purpose: Render's free plan blocks the SMTP
//     ports (25, 465, 587). Needs GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN
//     (made once with "npm run gmail:token") and EMAIL_FROM (that Gmail address).
//     A personal Gmail account can send about 500 emails a day.
//
// The dev inbox shows working links, so it is NEVER available when NODE_ENV=production.
// ============================================================================

export const EMAIL_PROVIDERS = ["mock", "gmail"];
// The services that really deliver email, and the name shown to admins.
export const REAL_EMAIL_PROVIDERS = { gmail: "Gmail" };
// Services GLOBENTRA used before Gmail. A server still set to one of them starts in test mode
// (nothing is sent) and Admin -> Email says so, instead of the whole site refusing to start.
export const RETIRED_EMAIL_PROVIDERS = ["brevo", "mailjet"];
const configuredProvider = () => String(process.env.EMAIL_PROVIDER || "mock").trim().toLowerCase();
export const retiredEmailProvider = () => (RETIRED_EMAIL_PROVIDERS.includes(configuredProvider()) ? configuredProvider() : null);
export const emailProvider = () => (retiredEmailProvider() ? "mock" : configuredProvider());
export const isMockEmail = () => emailProvider() === "mock";
// Off in production, unless ALLOW_DEV_INBOX=1 is set on purpose: useful for an online DEMO
// (e.g. a practicum presentation), where no real email service exists. The inbox stays admin-only.
export const devInboxEnabled = () =>
  isMockEmail() && (process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_INBOX === "1");

const outbox = [];
const OUTBOX_SIZE = 50;

export const getMockOutbox = () => [...outbox];
export const clearMockOutbox = () => { outbox.length = 0; };

// The real emails sent since the server started (newest 50): to whom, what, when, and whether
// Gmail accepted it. Never the email text (it can hold sign-in links). Shown in Admin -> Email,
// so a presentation can show emails really leaving the live site. Lost on restart.
const deliveries = [];
export const getRecentDeliveries = () => [...deliveries];
export const clearRecentDeliveries = () => { deliveries.length = 0; };
function recordDelivery(entry) {
  deliveries.unshift({ id: crypto.randomUUID(), at: new Date().toISOString(), ...entry });
  deliveries.length = Math.min(deliveries.length, OUTBOX_SIZE);
}

export const senderName = () => (process.env.EMAIL_FROM_NAME || "GLOBENTRA").slice(0, 70);
export const senderEmail = () => String(process.env.EMAIL_FROM || "").trim();

// ---------- Gmail ----------
// Two HTTPS calls to Google: swap the long-lived refresh token for a short-lived access token
// (reused until a minute before it expires), then send the email. Kept in an object so tests can
// replace it (they never contact Google). The secrets are only read here, never logged or returned.
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";
const NEW_TOKEN_HINT = 'run "npm run gmail:token" again and put the new GMAIL_REFRESH_TOKEN in Render';

async function callGoogle(url, options, what) {
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(15000) });
  } catch (error) {
    throw new Error(`Could not reach ${what} (${error.name === "TimeoutError" ? "timed out" : error.message})`);
  }
}

async function readJson(response) {
  try { return await response.json(); } catch { return {}; }
}

export const gmail = {
  token: null, // { value, expiresAt }

  async accessToken() {
    if (gmail.token && gmail.token.expiresAt > Date.now() + 60_000) return gmail.token.value;
    const response = await callGoogle(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GMAIL_CLIENT_ID || "",
        client_secret: process.env.GMAIL_CLIENT_SECRET || "",
        refresh_token: process.env.GMAIL_REFRESH_TOKEN || "",
        grant_type: "refresh_token",
      }).toString(),
    }, "Google");
    const body = await readJson(response);
    if (!response.ok || !body.access_token) {
      let hint = "";
      // "invalid_grant": the permission expired (consent screen left in "Testing") or was removed
      // (e.g. the Gmail password was changed).
      if (body.error === "invalid_grant") hint = ` The Gmail permission expired or was removed: ${NEW_TOKEN_HINT}.`;
      else if (body.error === "invalid_client" || body.error === "unauthorized_client") hint = " GMAIL_CLIENT_ID or GMAIL_CLIENT_SECRET is wrong.";
      throw new Error(`Google refused the Gmail sign-in (${response.status}${body.error ? ` ${body.error}` : ""}).${hint}`);
    }
    gmail.token = { value: body.access_token, expiresAt: Date.now() + (Number(body.expires_in) || 3600) * 1000 };
    return gmail.token.value;
  },

  // raw: the whole email (MIME text), as built by buildMimeMessage().
  async send(raw) {
    const post = async () => callGoogle(GMAIL_SEND_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${await gmail.accessToken()}`, "content-type": "application/json" },
      body: JSON.stringify({ raw: Buffer.from(raw, "utf8").toString("base64url") }),
    }, "Gmail");
    let response = await post();
    if (response.status === 401) { gmail.token = null; response = await post(); } // the access token ended early
    const body = await readJson(response);
    if (!response.ok) {
      const reason = body.error?.message || "no reason given";
      const hint = response.status === 429 || /limit/i.test(reason)
        ? " Gmail's daily sending limit may be reached; it resets within 24 hours." : "";
      throw new Error(`Gmail refused the email (${response.status}): ${reason}${hint}`);
    }
    return { messageId: body.id || "" };
  },
};

// ---------- building the email (MIME) ----------
// One email with a plain-text and an HTML version, all UTF-8 so Bangla shows everywhere.
// Header values lose any line break, so nothing typed into a name or subject can add a header.
const oneLine = (value) => String(value ?? "").replace(/[\r\n]+/g, " ").trim();
const isPlainAscii = (value) => /^[\x20-\x7E]*$/.test(value);

// Non-English text in a header becomes "=?UTF-8?B?...?=" pieces of at most 45 bytes each,
// never splitting a letter in two (RFC 2047).
export function encodeHeaderText(value) {
  const text = oneLine(value);
  if (isPlainAscii(text)) return text;
  const pieces = [];
  let current = "";
  for (const char of text) {
    if (current && Buffer.byteLength(current + char, "utf8") > 45) { pieces.push(current); current = ""; }
    current += char;
  }
  if (current) pieces.push(current);
  return pieces.map((piece) => `=?UTF-8?B?${Buffer.from(piece, "utf8").toString("base64")}?=`).join("\r\n ");
}

function addressHeader(name, address) {
  const email = oneLine(address).replace(/[<>",;\s]/g, "");
  const label = oneLine(name);
  if (!label) return email;
  const shown = isPlainAscii(label) ? `"${label.replace(/["\\]/g, "")}"` : encodeHeaderText(label);
  return `${shown} <${email}>`;
}

const base64Body = (text) => Buffer.from(String(text), "utf8").toString("base64").replace(/.{1,76}/g, "$&\r\n");

export function buildMimeMessage({ fromName, fromEmail, to, toName = "", replyTo = "", subject, text, html, tag = "" }) {
  const boundary = `globentra-${crypto.randomBytes(12).toString("hex")}`;
  const lines = [
    `From: ${addressHeader(fromName, fromEmail)}`,
    `To: ${addressHeader(toName, to)}`,
    ...(replyTo ? [`Reply-To: ${addressHeader(fromName, replyTo)}`] : []),
    `Subject: ${encodeHeaderText(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    ...(tag ? [`X-GLOBENTRA-Type: ${oneLine(tag).replace(/[^\w.-]/g, "").slice(0, 64)}`] : []),
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    base64Body(text),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    base64Body(html),
    `--${boundary}--`,
    "",
  ];
  return lines.join("\r\n");
}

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
// Optional: toName, lang ("en"/"bn", for the HTML), tag (the kind of email, e.g. "verify-email",
// shown in Admin -> Email's list of sent emails).
export async function sendEmail({ to, toName = "", subject, text, lang = "en", tag = "" }) {
  if (emailProvider() === "gmail") {
    const raw = buildMimeMessage({
      fromName: senderName(), fromEmail: senderEmail(), to, toName: String(toName).slice(0, 70),
      replyTo: await replyToAddress(), subject, text, html: renderEmailHtml(text, { lang }), tag,
    });
    try {
      const result = await gmail.send(raw);
      recordDelivery({ to, subject, type: tag, ok: true });
      return result;
    } catch (error) {
      recordDelivery({ to, subject, type: tag, ok: false, error: error.message });
      throw error;
    }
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
