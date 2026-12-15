import crypto from "crypto";

// ============================================================================
// Sending SMS (text messages)
//
// Used for the admin's phone number: a 6-digit code by SMS approves an admin email change.
//
// SMS_PROVIDER chooses how messages leave the server:
//   - "mock" (the default): nothing is sent. Messages are kept in a small in-memory "outbox"
//     (newest 50, lost on restart) that admins can read in Admin -> Email (dev inbox), so the
//     flow can be demonstrated without a paid SMS service.
//   - A real provider (paid per message) can be added later in sendSms() below. Until one is
//     added, any other value is refused, so the site never pretends a text message was sent.
//
// The mock outbox shows working codes, so it follows the same rule as the email dev inbox:
// never available when NODE_ENV=production, unless ALLOW_DEV_INBOX=1 is set on purpose.
// ============================================================================

export const smsProvider = () => process.env.SMS_PROVIDER || "mock";
export const isMockSms = () => smsProvider() === "mock";
export const smsDevInboxEnabled = () =>
  isMockSms() && (process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_INBOX === "1");

// Can a code be delivered at all? (mock in production without the dev inbox: nobody could read it)
export const smsAvailable = () => isMockSms() && smsDevInboxEnabled();

const outbox = [];
const OUTBOX_SIZE = 50;
export const getMockSmsOutbox = () => [...outbox];
export const clearMockSmsOutbox = () => { outbox.length = 0; };

export async function sendSms({ to, text }) {
  if (!isMockSms()) {
    throw new Error(`SMS provider "${smsProvider()}" is not set up in this version`);
  }
  if (!smsDevInboxEnabled()) throw new Error("SMS is not configured on this server");
  outbox.unshift({ id: crypto.randomUUID(), to, text, sentAt: new Date().toISOString() });
  outbox.length = Math.min(outbox.length, OUTBOX_SIZE);
}

// ---------- Bangladesh mobile numbers ----------
// Accepts 01XXXXXXXXX, 8801XXXXXXXXX or +8801XXXXXXXXX (spaces and dashes allowed) and returns
// +8801XXXXXXXXX. Bangladesh mobile numbers start with 013-019. Anything else returns null.
export function normaliseBdMobile(input) {
  const digits = String(input ?? "").replace(/[\s()-]/g, "");
  const m = /^(?:\+?880|0)?(1[3-9]\d{8})$/.exec(digits);
  return m ? `+880${m[1]}` : null;
}

// Shows only the last three digits: +880 1••• •••789
export const maskPhone = (phone) => (phone ? `+880 1••• •••${String(phone).slice(-3)}` : "");

// ---------- One-time SMS codes ----------
export const SMS_CODE_MINUTES = 10;
export const SMS_CODE_ATTEMPTS = 5;

export const createSmsCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
// Tied to the account and the purpose, so a code for one thing cannot be used for another.
export const hashSmsCode = (userId, purpose, code) =>
  crypto.createHash("sha256").update(`globentra-sms:${userId}:${purpose}:${String(code).trim()}`).digest("hex");

export function sameHash(a, b) {
  const x = Buffer.from(String(a || ""), "hex");
  const y = Buffer.from(String(b || ""), "hex");
  return x.length === 32 && x.length === y.length && crypto.timingSafeEqual(x, y);
}
