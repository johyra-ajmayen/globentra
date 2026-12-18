import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { LANGUAGES } from "../utils/messages.js";
import { SERVICE_KINDS } from "./serviceInterest.js";

// Study profile choices (Phase 1). "" = not answered.
// hsc: finished or finishing HSC / A levels; bachelor-student / bachelor-done; master-student /
// master-done; working: graduated and working.
// The six services a person can say they need help with (after sign-up, or in Profile & settings).
// Empty = not chosen yet (older accounts): the site then shows everything, as before.
export const SERVICE_INTERESTS = ["study", "medical", "travel", "jobs", "academic", "relocation"];
export const CURRENT_LEVELS = ["", "hsc", "bachelor-student", "bachelor-done", "master-student", "master-done", "working"];
// moi = a "medium of instruction" letter (degree taught in English) instead of a test.
export const ENGLISH_TESTS = ["", "ielts", "toefl", "duolingo", "moi", "none"];

// A schema describes the shape of one document (one user) in MongoDB
const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },

    email: {
      type: String,
      required: true,
      unique: true,    // no two users can share an email
      lowercase: true, // "A@x.com" and "a@x.com" are treated as the same
      trim: true,
    },

    password: {
      type: String,
      required: true,
      select: false, // password is NOT returned in queries unless we ask for it
    },

    // "applicant" = a customer (any service, not only students); "admin" = the whole admin area;
    // "staff" = a team member who sees ONLY the service enquiries of the services in staffServices
    // (e.g. the medical team). Only an admin can make someone staff (Admin -> Users).
    role: { type: String, enum: ["applicant", "admin", "staff"], default: "applicant" },
    staffServices: { type: [{ type: String, enum: SERVICE_KINDS }], default: undefined },

    // Lets an admin block an account later without deleting it
    isActive: { type: Boolean, default: true },
        // Set when the password changes. Login tokens issued BEFORE this moment stop working.
    passwordChangedAt: { type: Date },

    // Goes up by one every time the password changes. Each login token remembers the number it
    // was made with, so every older token stops working at once, even within the same second
    // (passwordChangedAt alone could not tell apart two tokens made in the same second).
    tokenVersion: { type: Number, default: 0 },

    // Email verification (Module 9). It does not block signing in; the site asks the person
    // to verify. Accounts made before this existed read as "not verified yet".
    emailVerified: { type: Boolean, default: false },

    // Notification emails (review updates, payments, deadline reminders). In-app notifications
    // are always shown; this only controls the emails. Security emails (password reset,
    // verification) are always sent.
    emailNotifications: { type: Boolean, default: true },

    // The language the person reads GLOBENTRA in (Module 25): notifications and emails the
    // server writes for them use it. Chosen on the site; saved here so it follows them.
    language: { type: String, enum: LANGUAGES, default: "en" },

    // Two-step sign-in (feature 2, admins): utils/twoFactor.js. The secret is encrypted, recovery
    // codes are stored only as fingerprints, and all of it is hidden from queries (select: false).
    twoFactor: {
      enabled: { type: Boolean, default: false },
      enabledAt: { type: Date, default: null },
      secret: { type: String, select: false },        // encrypted
      pendingSecret: { type: String, select: false }, // encrypted; during setup, before the first code
      recoveryCodes: { type: [String], select: false }, // SHA-256 fingerprints; each used once
      lastUsedStep: { type: Number, select: false },  // a code is accepted only once
      // "Trust this device for 30 days": fingerprints (SHA-256) of device keys, never the keys.
      // "v" ties each to the password (tokenVersion): a password change ends every trust.
      trustedDevices: {
        type: [{ hash: String, v: Number, expiresAt: Date, _id: false }],
        select: false,
        default: undefined,
      },
    },

    // Community (task 15): set by an admin for a member who studied abroad, e.g. "Germany". Their
    // community answers then show an "Alumni · studied in Germany" badge. Empty = not alumni.
    alumniOf: { type: String, trim: true, default: "" },

    // Study profile (feature 1): optional, filled in by the student in Profile & settings, and used
    // ONLY to recommend opportunities (dashboard, recommendations page, AI guide).
    serviceInterests: { type: [{ type: String, enum: SERVICE_INTERESTS }], default: [] },

    studyProfile: {
      degree: { type: String, enum: ["", "bachelor", "master", "phd", "other"], default: "" },
      fields: { type: [String], default: [] },     // e.g. ["Computer Science", "Data Science"], up to 5
      countries: { type: [String], default: [] },  // preferred countries, as written in the listings, up to 5
      ieltsScore: { type: Number, min: 0, max: 9, default: null }, // kept in step with englishTest "ielts"
      funding: { type: String, enum: ["", "fully-funded", "partially-funded"], default: "" },
      // Phase 1 (profile): where the student is now, and what they can show.
      currentLevel: { type: String, enum: CURRENT_LEVELS, default: "" },
      backgroundSubject: { type: String, trim: true, default: "" }, // e.g. "Electrical Engineering"
      cgpa: { type: Number, min: 0, max: 100, default: null },
      cgpaScale: { type: Number, enum: [4, 5, 10, 100], default: 4 },
      budgetBdt: { type: Number, min: 0, default: null },           // per year, tuition + living, in taka
      englishTest: { type: String, enum: ENGLISH_TESTS, default: "" },
      englishScore: { type: Number, min: 0, max: 160, default: null }, // on that test's own scale
      // Set when the student finished or skipped the short profile step after signing up.
      onboardedAt: { type: Date, default: null },
      updatedAt: { type: Date, default: null },
    },

    // One-time links sent by email. Only the HASH of each token is stored, never the token itself,
    // and these fields are hidden from every query unless asked for (select: false).
    emailVerificationTokenHash: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    passwordResetTokenHash: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },

    // Changing the email: the new address waits here until its owner opens the link we send to it.
    // Until then, signing in and all emails still use the current address.
    pendingEmail: { type: String, lowercase: true, trim: true, default: undefined },
    emailChangeTokenHash: { type: String, select: false },
    emailChangeExpires: { type: Date, select: false },

    // Admin phone (utils/sms.js): a verified Bangladesh mobile number. An admin email change then
    // also needs a 6-digit code sent to it by SMS. Stored as +8801XXXXXXXXX.
    phone: {
      number: { type: String, default: undefined },
      verifiedAt: { type: Date, default: undefined },
    },
    // The one SMS code waiting to be used (only its fingerprint), what it is for and, for
    // "verify-phone", the number it was sent to. Hidden from every query.
    smsCode: {
      hash: { type: String, select: false },
      purpose: { type: String, select: false }, // "verify-phone" | "email-change"
      number: { type: String, select: false },
      expiresAt: { type: Date, select: false },
      attempts: { type: Number, select: false },
    },

    // Google sign-in: Google's permanent account id ("sub"). Set the first time the person signs
    // in with Google. Unique, but only among accounts that have one (sparse).
    googleId: { type: String, select: false, index: { unique: true, sparse: true } },
  },
  { timestamps: true } // Mongoose adds createdAt and updatedAt automatically
);

// Runs automatically BEFORE every save: turns the plain password into a hash
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return; // skip if the password did not change
  this.password = await bcrypt.hash(this.password, 10); // 10 = hashing strength
});

// Our own helper: checks a typed password against the stored hash (used at login)
userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

const User = mongoose.model("User", userSchema);
export default User;