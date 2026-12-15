import { z } from "zod";
import User from "../models/user.js";
import generateToken from "../utils/generateToken.js";
import { publicUser } from "./authController.js";
import { audit } from "../utils/audit.js";
import {
  decryptSecret, encryptSecret, generateRecoveryCodes, generateSecret, hashRecoveryCode,
  looksLikeRecoveryCode, otpauthUrl, readChallenge, trustNewDevice, verifyCode, TRUST_DAYS,
} from "../utils/twoFactor.js";

// Two-step sign-in (feature 2). Setup, turning it off and new recovery codes are for signed-in
// ADMINS (routes); the verify step finishes a sign-in that the password step started.

const codeSchema = z.object({ code: z.string().trim().min(6, "Enter the 6-digit code").max(20) });
const verifySchema = z.object({
  challenge: z.string().min(10).max(2000),
  code: z.string().trim().min(6, "Enter the 6-digit code").max(20),
  rememberDevice: z.boolean().optional(), // "Trust this device for 30 days"
});
const disableSchema = z.object({ password: z.string().min(1, "Enter your password").max(200), code: z.string().trim().min(6, "Enter the 6-digit code").max(20) });
const first = (r) => r.error.issues[0].message;
export const WITH_SECRETS = "+twoFactor.secret +twoFactor.pendingSecret +twoFactor.recoveryCodes +twoFactor.lastUsedStep";
const WRONG_CODE = "That code is not right. Check the time on your phone, or use a recovery code.";

// Checks a 6-digit code (once only) or a recovery code (used up). Returns "code" | "recovery" | null.
export async function checkSecondFactor(user, code) {
  if (looksLikeRecoveryCode(code)) {
    const hash = hashRecoveryCode(code);
    // Atomic: the same recovery code can never be used twice, even by two requests at once.
    const used = await User.updateOne({ _id: user._id, "twoFactor.recoveryCodes": hash }, { $pull: { "twoFactor.recoveryCodes": hash } });
    return used.modifiedCount === 1 ? "recovery" : null;
  }
  let secret;
  try { secret = decryptSecret(user.twoFactor.secret); } catch { return null; }
  const step = verifyCode(secret, code, { lastStep: user.twoFactor.lastUsedStep ?? null });
  if (step == null) return null;
  // Atomic: this time step is recorded as used, so the same code cannot be replayed.
  const saved = await User.updateOne(
    { _id: user._id, $or: [{ "twoFactor.lastUsedStep": { $lt: step } }, { "twoFactor.lastUsedStep": null }, { "twoFactor.lastUsedStep": { $exists: false } }] },
    { $set: { "twoFactor.lastUsedStep": step } }
  );
  return saved.modifiedCount === 1 ? "code" : null;
}

// POST /api/auth/2fa/verify   { challenge, code }  -> the real sign-in token
export const verifySignIn = async (req, res) => {
  try {
    const parsed = verifySchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: first(parsed) });
    const expired = "This sign-in step has expired. Please sign in again.";
    let challenge;
    try { challenge = readChallenge(parsed.data.challenge); } catch { return res.status(401).json({ message: expired }); }

    const user = await User.findById(challenge.id).select(`${WITH_SECRETS} +twoFactor.trustedDevices`);
    // A password change (tokenVersion) or a deactivation since the password step ends it too.
    if (!user || !user.isActive || !user.twoFactor?.enabled || (user.tokenVersion || 0) !== challenge.v) {
      return res.status(401).json({ message: expired });
    }
    const via = await checkSecondFactor(user, parsed.data.code);
    if (!via) return res.status(401).json({ message: WRONG_CODE });

    // "Trust this device": a key for this browser only; the code is skipped there for 30 days.
    let trusted = {};
    if (parsed.data.rememberDevice) {
      const { key, devices } = trustNewDevice(user);
      await User.updateOne({ _id: user._id }, { $set: { "twoFactor.trustedDevices": devices } });
      trusted = { deviceKey: key, trustedDays: TRUST_DAYS };
    }

    const left = via === "recovery" ? (await User.findById(user._id).select("+twoFactor.recoveryCodes").lean()).twoFactor.recoveryCodes.length : undefined;
    res.json({ token: generateToken(user), user: publicUser(user), ...trusted, ...(left !== undefined ? { recoveryCodesLeft: left } : {}) });
  } catch (error) {
    console.error("Two-step verify error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

// POST /api/auth/2fa/setup  -> a new secret to add to the authenticator app (not active yet)
export const startSetup = async (req, res) => {
  try {
    if (req.user.twoFactor?.enabled) return res.status(409).json({ message: "Two-step sign-in is already on." });
    const secret = generateSecret();
    await User.updateOne({ _id: req.user._id }, { $set: { "twoFactor.pendingSecret": encryptSecret(secret) } });
    res.json({ secret, otpauthUrl: otpauthUrl(secret, req.user.email) });
  } catch (error) {
    console.error("Two-step setup error:", error.message);
    res.status(500).json({ message: "Could not start the setup" });
  }
};

// POST /api/auth/2fa/enable   { code }  -> on, with recovery codes (shown ONCE)
export const enableTwoFactor = async (req, res) => {
  try {
    const parsed = codeSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: first(parsed) });
    const user = await User.findById(req.user._id).select(WITH_SECRETS);
    if (user.twoFactor?.enabled) return res.status(409).json({ message: "Two-step sign-in is already on." });
    if (!user.twoFactor?.pendingSecret) return res.status(400).json({ message: "Start the setup first." });
    const secret = decryptSecret(user.twoFactor.pendingSecret);
    const step = verifyCode(secret, parsed.data.code);
    if (step == null) return res.status(400).json({ message: "That code is not right. Check that you scanned the new code, and try the next one." });

    const { codes, hashes } = generateRecoveryCodes();
    // Turning it on signs out every other device (old sign-ins did not have the second step).
    const updated = await User.findByIdAndUpdate(
      user._id,
      {
        $set: { "twoFactor.enabled": true, "twoFactor.enabledAt": new Date(), "twoFactor.secret": user.twoFactor.pendingSecret, "twoFactor.recoveryCodes": hashes, "twoFactor.lastUsedStep": step },
        $unset: { "twoFactor.pendingSecret": "" },
        $inc: { tokenVersion: 1 },
      },
      { returnDocument: "after" }
    );
    await audit(req, { action: "user.2fa-on", targetType: "user", targetId: user._id, summary: "Turned on two-step sign-in" });
    res.json({ message: "Two-step sign-in is on.", recoveryCodes: codes, token: generateToken(updated), user: publicUser(updated) });
  } catch (error) {
    console.error("Two-step enable error:", error.message);
    res.status(500).json({ message: "Could not turn on two-step sign-in" });
  }
};

// POST /api/auth/2fa/disable   { password, code }
export const disableTwoFactor = async (req, res) => {
  try {
    const parsed = disableSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: first(parsed) });
    const user = await User.findById(req.user._id).select(`+password ${WITH_SECRETS}`);
    if (!user.twoFactor?.enabled) return res.status(409).json({ message: "Two-step sign-in is already off." });
    if (!(await user.comparePassword(parsed.data.password))) return res.status(401).json({ message: "That password is not correct" });
    if (!(await checkSecondFactor(user, parsed.data.code))) return res.status(401).json({ message: WRONG_CODE });

    const updated = await User.findByIdAndUpdate(
      user._id,
      { $set: { "twoFactor.enabled": false, "twoFactor.enabledAt": null }, $unset: { "twoFactor.secret": "", "twoFactor.pendingSecret": "", "twoFactor.recoveryCodes": "", "twoFactor.lastUsedStep": "", "twoFactor.trustedDevices": "" } },
      { returnDocument: "after" }
    );
    await audit(req, { action: "user.2fa-off", targetType: "user", targetId: user._id, summary: "Turned off two-step sign-in" });
    res.json({ message: "Two-step sign-in is off.", user: publicUser(updated) });
  } catch (error) {
    console.error("Two-step disable error:", error.message);
    res.status(500).json({ message: "Could not turn off two-step sign-in" });
  }
};

// POST /api/auth/2fa/recovery-codes   { code }  -> a fresh set (the old ones stop working)
export const renewRecoveryCodes = async (req, res) => {
  try {
    const parsed = codeSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: first(parsed) });
    const user = await User.findById(req.user._id).select(WITH_SECRETS);
    if (!user.twoFactor?.enabled) return res.status(409).json({ message: "Two-step sign-in is off." });
    if (looksLikeRecoveryCode(parsed.data.code) || (await checkSecondFactor(user, parsed.data.code)) !== "code") {
      return res.status(401).json({ message: "Enter the current 6-digit code from your authenticator app." });
    }
    const { codes, hashes } = generateRecoveryCodes();
    await User.updateOne({ _id: user._id }, { $set: { "twoFactor.recoveryCodes": hashes } });
    await audit(req, { action: "user.2fa-codes", targetType: "user", targetId: user._id, summary: "Created new two-step recovery codes" });
    res.json({ message: "New recovery codes created. The old ones no longer work.", recoveryCodes: codes });
  } catch (error) {
    console.error("Recovery codes error:", error.message);
    res.status(500).json({ message: "Could not create new recovery codes" });
  }
};
