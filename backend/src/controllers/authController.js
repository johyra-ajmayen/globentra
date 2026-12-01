import User from "../models/user.js";
import generateToken from "../utils/generateToken.js";
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} from "../validators/authValidators.js";

// POST /api/auth/register
export const registerUser = async (req, res) => {
  try {
    // 1. Validate the data sent by the frontend
    const result = registerSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }
    const { fullName, email, password } = result.data;

    // 2. Stop if this email is already registered
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: "This email is already registered" });
    }

    // 3. Create the user (the password is hashed automatically by the model)
    // Note: role is NOT taken from the request, so everyone starts as "applicant"
    const user = await User.create({ fullName, email, password });

    // 4. Send back a token and safe user info (never the password)
    res.status(201).json({
      token: generateToken(user),
      user: { id: user._id, fullName: user.fullName, email: user.email, role: user.role },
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
    const { email, password } = result.data;

    // "+password" asks Mongoose to include the hidden password field, because we need it to compare
    const user = await User.findOne({ email }).select("+password");

    // Same message for "no such email" and "wrong password", so attackers cannot learn which emails exist
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // A blocked account cannot log in
    if (!user.isActive) {
      return res.status(403).json({ message: "This account has been deactivated" });
    }

    res.json({
      token: generateToken(user),
      user: { id: user._id, fullName: user.fullName, email: user.email, role: user.role },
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
    user: { id: user._id, fullName: user.fullName, email: user.email, role: user.role },
  });
};
// PATCH /api/auth/profile  (protected)
export const updateProfile = async (req, res) => {
  try {
    const result = updateProfileSchema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({ message: result.error.issues[0].message });
    }

    // We update ONLY fullName. Even if someone sends { "role": "admin" } in the request,
    // it is ignored, because we never pass req.body straight to the database.
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { fullName: result.data.fullName },
      { returnDocument: "after", runValidators: true }
    );

    res.json({ user: { id: user._id, fullName: user.fullName, email: user.email, role: user.role } });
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