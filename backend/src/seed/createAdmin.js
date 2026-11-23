import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/user.js";

// Run once with: npm run seed:admin
const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const email = process.env.ADMIN_EMAIL.toLowerCase();
    const existing = await User.findOne({ email });

    if (existing) {
      // If the email is already registered, just promote it to admin
      existing.role = "admin";
      await existing.save();
      console.log("Existing user promoted to admin:", email);
    } else {
      // The password is hashed automatically by the User model
      await User.create({
        fullName: process.env.ADMIN_NAME,
        email,
        password: process.env.ADMIN_PASSWORD,
        role: "admin",
      });
      console.log("Admin created:", email);
    }
  } catch (error) {
    console.error("Seed failed:", error.message);
  } finally {
    await mongoose.disconnect(); // close the connection so the script can end
  }
};

run();