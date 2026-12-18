import User from "../models/user.js";
import generateToken from "../utils/generateToken.js";
import { createChallenge, isTrustedDevice } from "../utils/twoFactor.js";
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  changeEmailSchema,
  confirmEmailChangeSchema,
} from "../validators/authValidators.js";
import { appLink, createEmailToken, devInboxEnabled, emailProvider, hashEmailToken, sendEmail } from "../utils/email.js";
import { translator } from "../utils/messages.js";
import { audit } from "../utils/audit.js";
import ServiceInterest from "../models/serviceInterest.js";
import { maskPhone } from "../utils/sms.js";
import { consumeSmsCode } from "./phoneController.js";

// The user details the browser is allowed to see (never the password or token hashes).
export const publicUser = (user) => ({
  id: user._id,
  fullName: user.fullName,
  email: user.email,
  role: user.role,
  ...(user.role === "staff" && { staffServices: user.staffServices || [] }),
  emailVerified: Boolean(user.emailVerified),
  language: user.language || "en",
  serviceInterests: user.serviceInterests || [],
  twoFactorEnabled: Boolean(user.twoFactor?.enabled),
  pendingEmail: user.pendingEmail || null, // a new address waiting for its confirmation link
  // Admins: the verified phone, shown only as its last digits (+880 1••• •••789).
  phone: user.phone?.verifiedAt && user.phone.number ? maskPhone(user.phone.number) : null,
});

const HOUR = 60 * 60 * 1000;

// Creates a new verification link (valid 24 hours) and emails it.
// Returns false if the email could not be sent; the caller decides whether that matters.
async function sendVerificationEmail(user) {
  const { raw, hash } = createEmailToken();
  await User.updateOne(
    { _id: user._id },
    { $set: { emailVerificationTokenHash: hash, emailVerificationExpires: new Date(Date.now() + 24 * HOUR) } }
  );
  const t = translator(user.language); // in the person's language
  try {
    await sendEmail({
      to: user.email,
      toName: user.fullName,
      lang: user.language,
      tag: "verify-email",
      subject: t("verify.subject"),
      text: `${t("email.hi", { name: user.fullName })}\n\n${t("verify.body", { link: appLink("/verify-email", raw) })}`,
    });
    return true;
  } catch (error) {
    console.error("Verification email error:", error.message);
    return false;
  }
}

// POST /api/auth/register
export const registerUser = async (req, res) => {
  try {
    // 1. Validate the data sent by the frontend
    const result = registerSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }
    const { fullName, email, password, language } = result.data;

    // 2. Stop if this email is already registered
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: "This email is already registered" });
    }

    // 3. Create the user (the password is hashed automatically by the model)
    // Note: role is NOT taken from the request, so everyone starts as "applicant"
    const user = await User.create({ fullName, email, password, ...(language && { language }) });

    // Ask them to verify their email. Registration still succeeds if the email cannot be sent:
    // they can ask for a new link later from their dashboard or settings.
    await sendVerificationEmail(user);

    // 4. Send back a token and safe user info (never the password)
    res.status(201).json({
      token: generateToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    // Two signups can pass the findOne check at the same time and then collide
    // on MongoDB's unique email index. Treat that race as a normal duplicate email.
    if (error?.code === 11000 && (error.keyPattern?.email || error.keyValue?.email)) {
      return res.status(409).json({ message: "This email is already registered" });
    }
    console.error("Register error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};
// POST /api/auth/login
export const loginUser = async (req, res) => {
  try {
    const result = loginSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }
    const { email, password, deviceKey } = result.data;

    // "+password" asks Mongoose to include the hidden password field, because we need it to compare
    // (and the trusted devices, for two-step sign-in).
    const user = await User.findOne({ email }).select("+password +twoFactor.trustedDevices");

    // Same message for "no such email" and "wrong password", so attackers cannot learn which emails exist
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // A blocked account cannot log in
    if (!user.isActive) {
      return res.status(403).json({ message: "This account has been deactivated" });
    }

    // Two-step sign-in (feature 2): the password was right, now the code is needed.
    // No sign-in token yet: only a 5-minute challenge for POST /api/auth/2fa/verify.
    // A device the person chose to trust (for 30 days, after a correct code) skips the code.
    if (user.twoFactor?.enabled && !isTrustedDevice(user, deviceKey)) {
      return res.json({ twoFactorRequired: true, challenge: createChallenge(user) });
    }

    res.json({
      token: generateToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

// GET /api/auth/me  (protected: returns the currently logged-in user)
export const getMe = async (req, res) => {
  // req.user is attached by the "protect" middleware (we write it next)
  const user = req.user;
  res.json({
    user: publicUser(user),
  });
};
// PATCH /api/auth/profile  (protected)
export const updateProfile = async (req, res) => {
  try {
    const result = updateProfileSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    // We update ONLY fullName and language. Even if someone sends { "role": "admin" } in the request,
    // it is ignored, because we never pass req.body straight to the database.
    const changes = {};
    if (result.data.fullName !== undefined) changes.fullName = result.data.fullName;
    if (result.data.language !== undefined) changes.language = result.data.language;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      changes,
      { returnDocument: "after", runValidators: true }
    );

    res.json({ user: publicUser(user) });
  } catch (error) {
    console.error("Update profile error:", error.message);
    res.status(500).json({ message: "Could not update your profile" });
  }
};

// PATCH /api/auth/password  (protected)
export const changePassword = async (req, res) => {
  try {
    const result = changePasswordSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }
    const { currentPassword, newPassword } = result.data;

    // We need the hidden password hash to check the current password
    const user = await User.findById(req.user._id).select("+password");

    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    user.password = newPassword;          // the model hashes it automatically when saving
    user.passwordChangedAt = new Date();  // every older token is now invalid...
    user.tokenVersion = (user.tokenVersion || 0) + 1; // ...including ones made in this same second
    await user.save();

    // Send a fresh token so THIS device stays logged in
    res.json({ token: generateToken(user), message: "Password changed" });
  } catch (error) {
    console.error("Change password error:", error.message);
    res.status(500).json({ message: "Could not change your password" });
  }
};
// ---------- ACCOUNT RECOVERY (Module 9) ----------

// The same answer whether or not the email exists, so nobody can test which emails are registered.
const FORGOT_MESSAGE = "If an account exists for that email, we've sent a link to reset the password. It works for 1 hour.";

// GET /api/auth/email-status (public) -> lets the frontend explain test mode honestly
export const getEmailStatus = (req, res) => {
  res.json({ mode: emailProvider(), devInbox: devInboxEnabled() });
};

// POST /api/auth/forgot-password  { email }
export const forgotPassword = async (req, res) => {
  try {
    const result = forgotPasswordSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });

    const user = await User.findOne({ email: result.data.email });
    // Blocked accounts get no link (they could not sign in afterwards anyway).
    if (user && user.isActive) {
      const { raw, hash } = createEmailToken();
      await User.updateOne(
        { _id: user._id },
        { $set: { passwordResetTokenHash: hash, passwordResetExpires: new Date(Date.now() + HOUR) } }
      );
      try {
        await sendEmail({
          to: user.email,
          toName: user.fullName,
          lang: user.language,
          tag: "password-reset",
          subject: translator(user.language)("reset.subject"),
          text: `${translator(user.language)("email.hi", { name: user.fullName })}\n\n${translator(user.language)("reset.body", { link: appLink("/reset-password", raw) })}`,
        });
      } catch (error) {
        // Still give the same answer, so the response never reveals whether the account exists.
        console.error("Reset email error:", error.message);
      }
    }
    res.json({ message: FORGOT_MESSAGE });
  } catch (error) {
    console.error("Forgot password error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};

// POST /api/auth/reset-password  { token, password }
export const resetPassword = async (req, res) => {
  try {
    const result = resetPasswordSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });

    const user = await User.findOne({
      passwordResetTokenHash: hashEmailToken(result.data.token),
      passwordResetExpires: { $gt: new Date() },
    }).select("+password +passwordResetTokenHash");
    if (!user || !user.isActive) {
      return res.status(400).json({ message: "This reset link is invalid or has expired. Please ask for a new one." });
    }

    user.password = result.data.password;                // hashed automatically when saving
    user.passwordChangedAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1;    // signs out every device
    user.passwordResetTokenHash = undefined;             // the link works only once
    user.passwordResetExpires = undefined;
    user.emailVerified = true;                           // opening the emailed link proves they own the address
    await user.save();

    res.json({ message: "Your password has been changed. Please sign in with your new password." });
  } catch (error) {
    console.error("Reset password error:", error.message);
    res.status(500).json({ message: "Could not reset the password. Please try again." });
  }
};

// POST /api/auth/verify-email  { token }
export const verifyEmail = async (req, res) => {
  try {
    const result = verifyEmailSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });

    const user = await User.findOneAndUpdate(
      { emailVerificationTokenHash: hashEmailToken(result.data.token), emailVerificationExpires: { $gt: new Date() } },
      { $set: { emailVerified: true }, $unset: { emailVerificationTokenHash: "", emailVerificationExpires: "" } },
      { returnDocument: "after" }
    );
    if (!user) {
      return res.status(400).json({ message: "This verification link is invalid or has expired. You can ask for a new one after signing in." });
    }
    res.json({ message: "Thank you! Your email is verified.", user: publicUser(user) });
  } catch (error) {
    console.error("Verify email error:", error.message);
    res.status(500).json({ message: "Could not verify your email. Please try again." });
  }
};

// ---------- CHANGING THE EMAIL ----------
// 1. POST /api/auth/email-change { newEmail, currentPassword } (signed in): checks the password and
//    emails a confirmation link to the NEW address. Nothing changes yet.
// 2. POST /api/auth/email-change/confirm { token }: opening that link proves the person owns the
//    new address. Only then does the account switch, and the OLD address is told about it.
// DELETE /api/auth/email-change cancels a waiting change.

const emailTaken = async (email, ownId) => Boolean(await User.exists({ email, _id: { $ne: ownId } }));

export const requestEmailChange = async (req, res) => {
  try {
    const result = changeEmailSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });
    const { newEmail, currentPassword } = result.data;

    const user = await User.findById(req.user._id).select("+password");
    if (!(await user.comparePassword(currentPassword))) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }
    if (newEmail === user.email) {
      return res.status(400).json({ message: "This is already your email" });
    }
    if (await emailTaken(newEmail, user._id)) {
      return res.status(409).json({ message: "This email is already registered" });
    }
    // Admins: the email is the key to the admin area, so a change also needs the code texted to
    // their verified phone (phoneController.js). A stolen password alone is not enough.
    if (user.role === "admin") {
      if (!user.phone?.verifiedAt || !user.phone.number) {
        return res.status(409).json({ message: "Add and verify your phone number first. Admin email changes need a code sent to it by SMS.", code: "PHONE_REQUIRED" });
      }
      if (!result.data.smsCode) {
        return res.status(400).json({ message: "Enter the 6-digit code we texted to your phone.", code: "SMS_CODE_REQUIRED" });
      }
      const sms = await consumeSmsCode(user._id, "email-change", result.data.smsCode);
      if (!sms.ok) return res.status(400).json({ message: sms.message });
    }

    const { raw, hash } = createEmailToken();
    await User.updateOne(
      { _id: user._id },
      { $set: { pendingEmail: newEmail, emailChangeTokenHash: hash, emailChangeExpires: new Date(Date.now() + 24 * HOUR) } }
    );
    const t = translator(user.language);
    try {
      await sendEmail({
        to: newEmail,
        toName: user.fullName,
        lang: user.language,
        tag: "email-change",
        subject: t("emailChange.subject"),
        text: `${t("email.hi", { name: user.fullName })}\n\n${t("emailChange.body", { link: appLink("/confirm-email-change", raw) })}`,
      });
    } catch (error) {
      // No link reached them, so do not leave a change waiting that can never be confirmed.
      console.error("Email change email error:", error.message);
      await User.updateOne({ _id: user._id }, { $unset: { pendingEmail: "", emailChangeTokenHash: "", emailChangeExpires: "" } });
      return res.status(503).json({ message: "We couldn't send the email right now. Please try again later." });
    }

    const updated = await User.findById(user._id);
    res.json({
      message: `We've sent a link to ${newEmail}. Open it within 24 hours to finish the change. Until then, keep using ${user.email}.`,
      user: publicUser(updated),
    });
  } catch (error) {
    console.error("Request email change error:", error.message);
    res.status(500).json({ message: "Could not start the email change. Please try again." });
  }
};

export const cancelEmailChange = async (req, res) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $unset: { pendingEmail: "", emailChangeTokenHash: "", emailChangeExpires: "" } },
      { returnDocument: "after" }
    );
    res.json({ message: "The email change was cancelled.", user: publicUser(user) });
  } catch (error) {
    console.error("Cancel email change error:", error.message);
    res.status(500).json({ message: "Could not cancel the email change." });
  }
};

export const confirmEmailChange = async (req, res) => {
  const invalid = "This link is invalid or has expired. You can ask for a new one in Settings.";
  try {
    const result = confirmEmailChangeSchema.safeParse(req.body ?? {});
    if (!result.success) return res.status(400).json({ message: result.error.issues[0].message });

    const user = await User.findOne({
      emailChangeTokenHash: hashEmailToken(result.data.token),
      emailChangeExpires: { $gt: new Date() },
    });
    if (!user || !user.pendingEmail || !user.isActive) return res.status(400).json({ message: invalid });

    const oldEmail = user.email;
    const newEmail = user.pendingEmail;
    // Someone may have signed up with that address since the request.
    if (await emailTaken(newEmail, user._id)) {
      await User.updateOne({ _id: user._id }, { $unset: { pendingEmail: "", emailChangeTokenHash: "", emailChangeExpires: "" } });
      return res.status(409).json({ message: "This email is already registered" });
    }

    user.email = newEmail;
    user.emailVerified = true; // opening the link proves they own the new address
    user.pendingEmail = undefined;
    user.emailChangeTokenHash = undefined; // the link works only once
    user.emailChangeExpires = undefined;
    await user.save();

    // Waitlist sign-ups are kept by email: move them to the new address (a clash is skipped).
    await ServiceInterest.updateMany({ email: oldEmail }, { $set: { email: newEmail } }).catch(() => {});

    if (user.role === "admin") {
      await audit({ user }, { action: "user.email-change", targetType: "user", targetId: user._id, summary: `Changed the admin email from ${oldEmail} to ${newEmail}` });
    }

    // Tell the OLD address, so a change the owner did not make is noticed.
    const t = translator(user.language);
    try {
      await sendEmail({
        to: oldEmail,
        toName: user.fullName,
        lang: user.language,
        tag: "email-changed",
        subject: t("emailChanged.subject"),
        text: `${t("email.hi", { name: user.fullName })}\n\n${t("emailChanged.body", { email: newEmail })}`,
      });
    } catch (error) {
      console.error("Email changed notice error:", error.message);
    }

    res.json({ message: `Your email is now ${newEmail}. Use it the next time you sign in.`, user: publicUser(user) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "This email is already registered" });
    console.error("Confirm email change error:", error.message);
    res.status(500).json({ message: "Could not change your email. Please try again." });
  }
};

// POST /api/auth/resend-verification  (signed in)
export const resendVerification = async (req, res) => {
  try {
    if (req.user.emailVerified) return res.json({ message: "Your email is already verified." });
    const sent = await sendVerificationEmail(req.user);
    if (!sent) return res.status(503).json({ message: "We couldn't send the email right now. Please try again later." });
    res.json({ message: `We've sent a new verification link to ${req.user.email}.` });
  } catch (error) {
    console.error("Resend verification error:", error.message);
    res.status(500).json({ message: "Could not send the verification email." });
  }
};
