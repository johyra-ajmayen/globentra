import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/user.js";

// Run with: npm run seed:admin   (from E:\globentra\backend)
// Creates the admin if it does not exist.
// If it already exists, it RESETS the password to ADMIN_PASSWORD from .env,
// makes sure the role is "admin" and that the account is active.
const run = async () => {
  try {
    const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

    if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
      throw new Error("ADMIN_EMAIL or ADMIN_PASSWORD is missing in backend\\.env");
    }
    if (ADMIN_PASSWORD.length < 8) {
      throw new Error(`ADMIN_PASSWORD has only ${ADMIN_PASSWORD.length} characters. Use at least 8, and avoid the # sign.`);
    }

    await mongoose.connect(MONGODB_URI);
    const email = ADMIN_EMAIL.trim().toLowerCase();

    const user = await User.findOne({ email }).select("+password");
    if (user) {
      user.password = ADMIN_PASSWORD; // the User model hashes it automatically when saving
      user.role = "admin";
      user.isActive = true;
      user.passwordChangedAt = new Date();
      user.tokenVersion = (user.tokenVersion || 0) + 1; // log out every old session
      await user.save();
      console.log(`Admin updated and password reset: ${email}`);
    } else {
      await User.create({
        fullName: ADMIN_NAME || "GLOBENTRA Admin",
        email,
        password: ADMIN_PASSWORD,
        role: "admin",
      });
      console.log(`Admin created: ${email}`);
    }

    // Shows how many characters were read, so you can spot a password cut short by a # sign
    console.log(`Password length read from .env: ${ADMIN_PASSWORD.length} characters`);
  } catch (error) {
    console.error("Seed failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

run();