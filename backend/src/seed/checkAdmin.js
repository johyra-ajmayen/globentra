import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/user.js";

// Checks the admin account WITHOUT printing any password.
// Run from E:\globentra\backend with:  node src/seed/checkAdmin.js
const run = async () => {
  try {
    const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

    console.log("ADMIN_EMAIL read from .env:", ADMIN_EMAIL);
    console.log("ADMIN_PASSWORD length read from .env:", ADMIN_PASSWORD ? ADMIN_PASSWORD.length : "MISSING");

    await mongoose.connect(MONGODB_URI);
    const email = (ADMIN_EMAIL || "").trim().toLowerCase();

    // "+password" asks for the hidden password hash, so we can compare it
    const user = await User.findOne({ email }).select("+password");
    console.log("Account found:", Boolean(user));

    if (user) {
      console.log("Role:", user.role);
      console.log("Active:", user.isActive);
      console.log("Password in .env matches the saved password:", await user.comparePassword(ADMIN_PASSWORD));
    }

    const admins = await User.find({ role: "admin" }).select("email");
    console.log("All admin accounts in the database:", admins.map((a) => a.email).join(", ") || "none");
  } catch (error) {
    console.error("Check failed:", error.message);
  } finally {
    await mongoose.disconnect();
  }
};

run();