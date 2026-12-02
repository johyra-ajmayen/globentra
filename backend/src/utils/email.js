import crypto from "crypto";
import { primaryClientUrl } from "../config/env.js";

// ============================================================================
// Sending email
//
// EMAIL_PROVIDER chooses how emails leave the server:
//   - "mock" (the default): nothing is sent. Emails are kept in a small in-memory "outbox"
//     (newest 50, lost on restart) that admins can read in Admin -> Dev inbox, so password
//     reset and verification can be demonstrated without an email service.
//   - A real provider (SMTP, Resend, SendGrid, Mailgun...) can be added later in sendEmail().
//
// The dev inbox shows working links, so it is NEVER available when NODE_ENV=production.
// ============================================================================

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

// to: address   subject: short line   text: plain-text body (no HTML, so nothing can be injected)
export async function sendEmail({ to, subject, text }) {
  if (!isMockEmail()) {
    // No real provider is wired in yet. Fail loudly instead of pretending the email was sent.
    throw new Error(`Email provider "${emailProvider()}" is not implemented yet`);
  }
  outbox.unshift({ id: crypto.randomUUID(), to, subject, text, sentAt: new Date().toISOString() });
  outbox.length = Math.min(outbox.length, OUTBOX_SIZE);
  // Only who/what is logged: the body contains a secret link.
  console.log(`[mock email] to=${to} subject="${subject}"`);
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
