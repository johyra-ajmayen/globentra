import mongoose from "mongoose";
import bcrypt from "bcryptjs";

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

    // Only two roles exist in GLOBENTRA
    role: { type: String, enum: ["applicant", "admin"], default: "applicant" },

    // Lets an admin block an account later without deleting it
    isActive: { type: Boolean, default: true },
        // Set when the password changes. Login tokens issued BEFORE this moment stop working.
    passwordChangedAt: { type: Date },

    // Goes up by one every time the password changes. Each login token remembers the number it
    // was made with, so every older token stops working at once, even within the same second
    // (passwordChangedAt alone could not tell apart two tokens made in the same second).
    tokenVersion: { type: Number, default: 0 },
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