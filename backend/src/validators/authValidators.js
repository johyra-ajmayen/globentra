import { z } from "zod";
import { LANGUAGES } from "../utils/messages.js";

const language = z.enum(LANGUAGES, { error: "Unknown language" });

// Rules for the registration form. Zod checks the data BEFORE we touch the database.
// Same limits as the profile and password forms below.
// max(72) on the password: bcrypt only uses the first 72 characters, so a longer password
// would give a false sense of security (and change-password already had this rule).
export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(80, "Full name is too long"),
  email: z.string().trim().toLowerCase().max(254, "Email is too long").email("Please enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password is too long (maximum 72 characters)"),
  language: language.optional(), // the language they were using when they signed up
});

// Rules for the login form (we will use this in the next step)
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  password: z.string().min(1, "Password is required").max(200, "Invalid email or password"),
  // Two-step sign-in: the key of a device the person chose to trust for 30 days (optional).
  deviceKey: z.string().max(200).optional(),
});
// Account recovery (Module 9)
const newPassword = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password is too long (maximum 72 characters)");
// Tokens from email links: exactly 64 hex characters (anything else cannot be one of ours).
const emailToken = z.string({ error: "This link is invalid" }).trim().regex(/^[a-f0-9]{64}$/, "This link is invalid or incomplete");

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).email("Please enter a valid email"),
});
export const resetPasswordSchema = z.object({ token: emailToken, password: newPassword });
export const verifyEmailSchema = z.object({ token: emailToken });

// Changing the email: the new address, and the current password to prove it is really the owner.
export const changeEmailSchema = z.object({
  newEmail: z.string().trim().toLowerCase().max(254, "Email is too long").email("Please enter a valid email"),
  currentPassword: z.string().min(1, "Current password is required").max(200),
  smsCode: z.string().trim().max(10).optional(), // admins: the 6-digit code texted to their verified phone
});
export const confirmEmailChangeSchema = z.object({ token: emailToken });

// Rules for editing the profile
// Either field may be sent alone (the language switch sends only "language").
export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(80, "Full name is too long"),
    language,
  })
  .partial()
  .refine((data) => data.fullName !== undefined || data.language !== undefined, { message: "Nothing to update" });

// Rules for changing the password.
// max(72): the hashing method only uses the first 72 characters, so longer passwords add nothing.
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "New password must be at least 8 characters").max(72, "Password is too long (maximum 72 characters)"),
  })
  // A rule that compares TWO fields, so it sits on the whole object
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: "New password must be different from the current one",
    path: ["newPassword"],
  });