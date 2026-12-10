import crypto from "crypto";
import jwt from "jsonwebtoken";

// ============================================================================
// Two-step sign-in (feature 2): the 6-digit codes of authenticator apps (Google Authenticator,
// Microsoft Authenticator, ...). This is the standard TOTP method (RFC 6238: HMAC-SHA1, 30-second
// steps, 6 digits), written with Node's own crypto, so no extra library is needed.
//
// - The secret is stored ENCRYPTED (AES-256-GCM), so a copy of the database alone is not enough.
// - Recovery codes are stored only as SHA-256 fingerprints, and each works once.
// - A code is accepted only once (the last used time step is remembered).
// - Between "password OK" and "code OK", the browser holds a short "challenge" ticket. It is
//   signed with a DIFFERENT key than sign-in tokens, so it can never be used as a sign-in token.
// ============================================================================

const STEP_SECONDS = 30;
const DIGITS = 6;
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; // base32 (RFC 4648)

export function base32Encode(buffer) {
  let bits = 0, value = 0, out = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text) {
  const clean = String(text).toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0, value = 0;
  const bytes = [];
  for (const char of clean) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) throw new Error("Invalid base32 character");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export const generateSecret = () => base32Encode(crypto.randomBytes(20)); // 160 bits, as RFC 4226 recommends

// The code for one 30-second step (RFC 4226 HOTP with the step as the counter).
export function codeAt(secret, step, digits = DIGITS) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const number = (hmac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(number).padStart(digits, "0");
}

export const currentStep = (now = Date.now()) => Math.floor(now / 1000 / STEP_SECONDS);

// Returns the matching time step (the previous, current or next one, to allow for a phone clock
// that is a little off), or null. A step at or before lastStep was already used: refused.
export function verifyCode(secret, code, { now = Date.now(), lastStep = null } = {}) {
  const clean = String(code || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(clean)) return null;
  const step = currentStep(now);
  for (const candidate of [step - 1, step, step + 1]) {
    if (lastStep != null && candidate <= lastStep) continue;
    const expected = codeAt(secret, candidate);
    if (crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(clean))) return candidate;
  }
  return null;
}

export const otpauthUrl = (secret, email) =>
  `otpauth://totp/${encodeURIComponent(`GLOBENTRA:${email}`)}?secret=${secret}&issuer=GLOBENTRA&algorithm=SHA1&digits=${DIGITS}&period=${STEP_SECONDS}`;

// ---------- the secret, encrypted at rest ----------
// The key comes from TWO_FACTOR_ENCRYPTION_KEY (recommended), or else from JWT_SECRET.
// Changing the key makes existing secrets unreadable: people then sign in with a recovery code.
const encryptionKey = () =>
  crypto.createHash("sha256").update(`${process.env.TWO_FACTOR_ENCRYPTION_KEY || process.env.JWT_SECRET}|globentra-2fa-secret`).digest();

export function encryptSecret(secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), data.toString("base64")].join(":");
}

export function decryptSecret(stored) {
  const [version, iv, tag, data] = String(stored || "").split(":");
  if (version !== "v1") throw new Error("Unknown secret format");
  const decipher = crypto.createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

// ---------- recovery codes ----------
const normaliseRecovery = (code) => String(code || "").toUpperCase().replace(/[\s-]/g, "");
export const looksLikeRecoveryCode = (code) => /^[A-Z2-7]{10}$/.test(normaliseRecovery(code));
export const hashRecoveryCode = (code) => crypto.createHash("sha256").update(`globentra-recovery:${normaliseRecovery(code)}`).digest("hex");

// 8 codes like "K7PQ2-XM4RA" (50 random bits each), shown once; only their hashes are stored.
export function generateRecoveryCodes(count = 8) {
  const codes = Array.from({ length: count }, () => {
    const raw = base32Encode(crypto.randomBytes(7)).slice(0, 10);
    return `${raw.slice(0, 5)}-${raw.slice(5)}`;
  });
  return { codes, hashes: codes.map(hashRecoveryCode) };
}

// ---------- "Trust this device for 30 days" ----------
// After a correct code, the browser can get a random device key (kept in that browser only). The
// next password sign-in with that key skips the code until it expires. Only a fingerprint of the
// key is stored, at most MAX_TRUSTED_DEVICES per person; a password change (tokenVersion) or
// turning two-step off ends every trust.
export const TRUST_DAYS = 30;
export const MAX_TRUSTED_DEVICES = 5;
const hashDeviceKey = (key) => crypto.createHash("sha256").update(`globentra-device:${key}`).digest("hex");

// A new key, and the user's list with it added (expired ones and the oldest beyond the limit dropped).
export function trustNewDevice(user, now = Date.now()) {
  const key = crypto.randomBytes(32).toString("base64url");
  const kept = (user.twoFactor?.trustedDevices || []).filter((d) => d.expiresAt && new Date(d.expiresAt).getTime() > now);
  const devices = [...kept, { hash: hashDeviceKey(key), v: user.tokenVersion || 0, expiresAt: new Date(now + TRUST_DAYS * 86400000) }]
    .slice(-MAX_TRUSTED_DEVICES);
  return { key, devices };
}

// True when the key belongs to a trusted, unexpired device of this user (same password version).
export function isTrustedDevice(user, key, now = Date.now()) {
  if (typeof key !== "string" || key.length < 20 || key.length > 200) return false;
  const hash = hashDeviceKey(key);
  return (user.twoFactor?.trustedDevices || []).some((d) =>
    d.hash === hash && d.v === (user.tokenVersion || 0) && d.expiresAt && new Date(d.expiresAt).getTime() > now);
}

// ---------- the challenge between "password OK" and "code OK" ----------
const challengeKey = () => `${process.env.JWT_SECRET}|globentra-2fa-challenge`;

export const createChallenge = (user) =>
  jwt.sign({ id: String(user._id), v: user.tokenVersion || 0, purpose: "2fa" }, challengeKey(), { expiresIn: "5m" });

export function readChallenge(token) {
  const payload = jwt.verify(String(token || ""), challengeKey());
  if (payload.purpose !== "2fa") throw new Error("Not a two-step challenge");
  return payload;
}
