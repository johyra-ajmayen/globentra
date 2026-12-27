import crypto from "crypto";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import User from "../models/user.js";
import generateToken from "../utils/generateToken.js";
import { createChallenge, isTrustedDevice } from "../utils/twoFactor.js";
import { publicUser } from "./authController.js";
import { LANGUAGES } from "../utils/messages.js";

// ============================================================================
// "Sign in with Google" (Google Identity Services)
//
// The browser shows Google's own button. After the person picks their Google account, Google
// gives the browser a signed ID token (a JWT) and the browser posts it here. We check it with
// Google's library: signature, audience (our GOOGLE_CLIENT_ID), issuer and expiry. Only then is
// the person signed in. We never see their Google password.
//
// GOOGLE_CLIENT_ID (a public OAuth "Web application" client id) turns it on. Without it the
// button is hidden and this endpoint answers 503.
// ============================================================================

export const googleClientId = () => String(process.env.GOOGLE_CLIENT_ID || "").trim();

let client;
// An object, so tests can swap verify() for a fake one (no calls to Google in tests).
export const googleVerifier = {
  async verify(idToken, audience) {
    client ??= new OAuth2Client();
    const ticket = await client.verifyIdToken({ idToken, audience });
    return ticket.getPayload();
  },
};

const schema = z.object({
  credential: z.string().min(20).max(5000),
  deviceKey: z.string().max(200).optional(),
  language: z.enum(LANGUAGES).optional(),
});

const randomPassword = () => crypto.randomBytes(32).toString("base64url"); // never shown; "Forgot password" sets a real one

function nameFrom(payload, email) {
  const name = String(payload.name || "").trim().slice(0, 80);
  if (name.length >= 2) return name;
  const local = email.split("@")[0].slice(0, 80);
  return local.length >= 2 ? local : "Member";
}

// GET /api/auth/google/config -> { clientId } (null when Google sign-in is off). The client id is public.
export const getGoogleConfig = (req, res) => {
  res.json({ clientId: googleClientId() || null });
};

// POST /api/auth/google { credential, deviceKey?, language? }
export const googleSignIn = async (req, res) => {
  const clientId = googleClientId();
  if (!clientId) return res.status(503).json({ message: "Google sign-in is not set up on this server." });
  try {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ message: "Google sign-in did not send the expected details. Please try again." });
    const { credential, deviceKey, language } = parsed.data;

    let payload;
    try {
      payload = await googleVerifier.verify(credential, clientId);
    } catch {
      return res.status(401).json({ message: "We could not confirm this Google sign-in. Please try again." });
    }
    if (!payload?.sub || !payload.email) {
      return res.status(401).json({ message: "We could not confirm this Google sign-in. Please try again." });
    }
    if (payload.email_verified !== true) {
      return res.status(401).json({ message: "Your Google account's email is not verified yet. Verify it with Google, or sign in with a password." });
    }
    const email = String(payload.email).trim().toLowerCase();
    const fields = "+twoFactor.trustedDevices +googleId";

    // 1. Signed in with Google before: the same Google account.
    let user = await User.findOne({ googleId: payload.sub }).select(fields);
    let created = false;

    if (!user) {
      user = await User.findOne({ email }).select(fields);
      if (user) {
        // 2. An account with this email exists: link it (Google has proved the person owns the address).
        if (user.googleId && user.googleId !== payload.sub) {
          return res.status(409).json({ message: "This email is linked to a different Google account. Sign in with your password instead." });
        }
        const update = { $set: { googleId: payload.sub, emailVerified: true } };
        if (!user.emailVerified) {
          // Nobody had proved owning this address. Someone else could have signed up with it and
          // set the password, so that password and every session made with it stop working now.
          // The real owner can set their own password any time with "Forgot password".
          update.$set.password = await bcrypt.hash(randomPassword(), 10); // updates skip the model hook, so hash here
          update.$set.passwordChangedAt = new Date();
          update.$inc = { tokenVersion: 1 };
        }
        user = await User.findByIdAndUpdate(user._id, update, { returnDocument: "after" }).select(fields);
      } else {
        // 3. New here: create an ordinary (applicant) account, already verified.
        user = await User.create({
          fullName: nameFrom(payload, email),
          email,
          password: randomPassword(),
          emailVerified: true,
          googleId: payload.sub,
          ...(language && { language }),
        });
        created = true;
      }
    }

    if (!user.isActive) return res.status(403).json({ message: "This account has been deactivated" });

    // Someone with two-step sign-in on still needs their code, exactly as with a password sign-in.
    if (user.twoFactor?.enabled && !isTrustedDevice(user, deviceKey)) {
      return res.json({ twoFactorRequired: true, challenge: createChallenge(user) });
    }
    res.status(created ? 201 : 200).json({ token: generateToken(user), user: publicUser(user), created });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "Please try signing in with Google again." }); // two sign-ins raced
    }
    console.error("Google sign-in error:", error.message);
    res.status(500).json({ message: "Something went wrong. Please try again." });
  }
};
