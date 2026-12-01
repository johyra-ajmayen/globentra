import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/user.js";

// Sets the admin password directly from the command line (no .env needed for the password).
// Run from E:\globentra\backend with:  node src/seed/resetAdmin.js YourNewPassword
// Use letters and numbers only.
const run = async () => {
  try {
    const newPassword = process.argv[2];
    const email = (process.env.ADMIN_EMAIL || "admin@globentra.com").trim().toLowerCase();

    if (!newPassword || newPassword.length < 8) {
      throw new Error("Give a password of at least 8 characters after the file name.");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    let user = await User.findOne({ email }).select("+password");
    if (!user) {
      user = new User({ fullName: "GLOBENTRA Admin", email });
    }

    user.password = newPassword; // the User model hashes it automatically when saving
    user.role = "admin";
    user.isActive = true;
    user.passwordChangedAt = new Date();
    user.tokenVersion = (user.tokenVersion || 0) + 1; // log out every old session
    await user.save();

    // Read it back from the database and test it, so we KNOW it worked
    const saved = await User.findOne({ email }).select("+password");
    console.log("Email:", email);
    console.log("Role:", saved.role, "| Active:", saved.isActive);
    console.log("New password length:", newPassword.length);
    console.log("Database accepts the new password:", await saved.comparePassword(newPassword));
  } catch (error) {
    console.error("Failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

run();