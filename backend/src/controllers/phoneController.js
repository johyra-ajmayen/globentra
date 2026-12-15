import { z } from "zod";
import User from "../models/user.js";
import { publicUser } from "./authController.js";
import { checkSecondFactor, WITH_SECRETS } from "./twoFactorController.js";
import { audit } from "../utils/audit.js";
import {
  createSmsCode, hashSmsCode, maskPhone, normaliseBdMobile, sameHash, sendSms, smsAvailable,
  SMS_CODE_ATTEMPTS, SMS_CODE_MINUTES,
} from "../utils/sms.js";

// ============================================================================
// Admin phone number + SMS codes
//
// 1. POST /api/auth/phone { phone, currentPassword, authCode? }: texts a 6-digit code to the number.
//    Replacing a number that is already verified also needs the authenticator code, so a stolen
//    password alone cannot move the SMS check to another phone.
// 2. POST /api/auth/phone/verify { code }: the code proves the admin has that phone; it is saved.
// 3. POST /api/auth/email-change/sms-code: texts a code to the verified phone. The admin then sends
//    it with the email change (authController.requestEmailChange).
//
// Codes: 6 digits, 10 minutes, 5 tries, used once, stored only as a fingerprint.
// ============================================================================

const first = (r) => r.error.issues[0].message;
const SMS_FIELDS = "+smsCode.hash +smsCode.purpose +smsCode.number +smsCode.expiresAt +smsCode.attempts";
const NO_SMS = "Text messages are not set up on this server yet, so the code cannot be sent.";
const EXPIRED = "This code has expired or was not requested. Ask for a new code.";

const phoneSchema = z.object({
  phone: z.string().trim().min(1, "Enter your mobile number").max(30, "Phone number is too long"),
  currentPassword: z.string().min(1, "Current password is required").max(200),
  authCode: z.string().trim().max(20).optional(),
});
const codeSchema = z.object({ code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the text message") });

// Saves a new code (replacing any older one) and texts it. Returns false if it could not be sent.
async function issueCode(user, purpose, number, text) {
  const code = createSmsCode();
  await User.updateOne(
    { _id: user._id },
    { $set: { smsCode: { hash: hashSmsCode(user._id, purpose, code), purpose, number, expiresAt: new Date(Date.now() + SMS_CODE_MINUTES * 60_000), attempts: 0 } } }
  );
  try {
    await sendSms({ to: number, text: text(code) });
    return true;
  } catch (error) {
    console.error("SMS send error:", error.message);
    await User.updateOne({ _id: user._id }, { $unset: { smsCode: "" } });
    return false;
  }
}

// Checks a code for this purpose and uses it up. Every try counts BEFORE the code is compared
// (one atomic update), so even many requests at once get at most 5 tries.
// Returns { ok: true, number } or { ok: false, message }.
export async function consumeSmsCode(userId, purpose, code) {
  const counted = await User.findOneAndUpdate(
    { _id: userId, "smsCode.purpose": purpose, "smsCode.expiresAt": { $gt: new Date() }, "smsCode.attempts": { $lt: SMS_CODE_ATTEMPTS } },
    { $inc: { "smsCode.attempts": 1 } },
    { returnDocument: "after" }
  ).select(SMS_FIELDS);
  if (!counted?.smsCode?.hash) {
    const waiting = await User.exists({ _id: userId, "smsCode.purpose": purpose, "smsCode.expiresAt": { $gt: new Date() } });
    return { ok: false, message: waiting ? "Too many wrong codes. Ask for a new code." : EXPIRED };
  }
  const { hash, number } = counted.smsCode;
  if (!/^\d{6}$/.test(String(code ?? "").trim()) || !sameHash(hashSmsCode(userId, purpose, code), hash)) {
    return { ok: false, message: "That code is not right. Check the text message and try again." };
  }
  // Used once: only the request that removes it wins.
  const used = await User.updateOne({ _id: userId, "smsCode.hash": hash }, { $unset: { smsCode: "" } });
  if (used.modifiedCount !== 1) return { ok: false, message: EXPIRED };
  return { ok: true, number };
}

// POST /api/auth/phone
export const startPhoneVerification = async (req, res) => {
  try {
    const parsed = phoneSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: first(parsed) });
    const number = normaliseBdMobile(parsed.data.phone);
    if (!number) return res.status(400).json({ message: "Enter a Bangladesh mobile number, e.g. 01712 345678 or +880 1712 345678." });

    const user = await User.findById(req.user._id).select(`+password ${WITH_SECRETS}`);
    if (!(await user.comparePassword(parsed.data.currentPassword))) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }
    if (user.phone?.verifiedAt) {
      if (user.phone.number === number) return res.status(409).json({ message: "This number is already verified." });
      if (!parsed.data.authCode) {
        return res.status(400).json({ message: "To replace your verified number, also enter the 6-digit code from your authenticator app.", code: "AUTH_CODE_REQUIRED" });
      }
      if (!(await checkSecondFactor(user, parsed.data.authCode))) {
        return res.status(401).json({ message: "That authenticator code is not right." });
      }
    }
    if (!smsAvailable()) return res.status(503).json({ message: NO_SMS });

    const sent = await issueCode(user, "verify-phone", number,
      (code) => `GLOBENTRA: ${code} is your code to verify this phone. It expires in ${SMS_CODE_MINUTES} minutes. Do not share it.`);
    if (!sent) return res.status(503).json({ message: NO_SMS });
    res.json({ message: `We sent a 6-digit code to ${maskPhone(number)}. It works for ${SMS_CODE_MINUTES} minutes.` });
  } catch (error) {
    console.error("Phone start error:", error.message);
    res.status(500).json({ message: "Could not send the code. Please try again." });
  }
};

// POST /api/auth/phone/verify
export const verifyPhone = async (req, res) => {
  try {
    const parsed = codeSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: first(parsed) });
    const result = await consumeSmsCode(req.user._id, "verify-phone", parsed.data.code);
    if (!result.ok) return res.status(400).json({ message: result.message });

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { "phone.number": result.number, "phone.verifiedAt": new Date() } },
      { returnDocument: "after" }
    );
    await audit(req, { action: "user.phone-verify", targetType: "user", targetId: updated._id, summary: `Verified the admin phone ${maskPhone(result.number)}` });
    res.json({ message: "Your phone number is verified.", user: publicUser(updated) });
  } catch (error) {
    console.error("Phone verify error:", error.message);
    res.status(500).json({ message: "Could not verify the phone. Please try again." });
  }
};

// POST /api/auth/email-change/sms-code
export const sendEmailChangeSmsCode = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user.phone?.verifiedAt || !user.phone.number) {
      return res.status(409).json({ message: "Add and verify your phone number first.", code: "PHONE_REQUIRED" });
    }
    if (!smsAvailable()) return res.status(503).json({ message: NO_SMS });
    const sent = await issueCode(user, "email-change", user.phone.number,
      (code) => `GLOBENTRA: ${code} is your code to change the admin email. It expires in ${SMS_CODE_MINUTES} minutes. If you did not ask for this, change your password now.`);
    if (!sent) return res.status(503).json({ message: NO_SMS });
    res.json({ message: `We sent a 6-digit code to ${maskPhone(user.phone.number)}.` });
  } catch (error) {
    console.error("Email change SMS error:", error.message);
    res.status(500).json({ message: "Could not send the code. Please try again." });
  }
};
