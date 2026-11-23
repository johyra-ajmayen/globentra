import { z } from "zod";

// Rules for the registration form. Zod checks the data BEFORE we touch the database.
export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters"),
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

// Rules for the login form (we will use this in the next step)
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  password: z.string().min(1, "Password is required"),
});
// Rules for editing the profile
export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters").max(80, "Full name is too long"),
});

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