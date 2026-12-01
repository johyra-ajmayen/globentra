import jwt from "jsonwebtoken";
import User from "../models/user.js";

// Checks the token sent by the frontend in the "Authorization" header.
// Header format:  Authorization: Bearer <token>
export const protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Please log in first" });
    }

    const token = header.split(" ")[1];

    // jwt.verify throws an error if the token is fake or expired
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Load the user fresh from the database, in case they were deactivated after the token was made
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Account not available" });
    }
    // Tokens made before the latest password change are no longer accepted. Two checks:
    // 1. The token version must match (exact, even for tokens made in the same second).
    //    Tokens made before versions existed count as version 0.
    // 2. The issue time (decoded.iat, in seconds) must not be before passwordChangedAt.
    //    This still protects tokens issued before tokenVersion was added.
    const tokenIsOld =
      (decoded.v ?? 0) !== (user.tokenVersion ?? 0) ||
      (user.passwordChangedAt && Math.floor(user.passwordChangedAt.getTime() / 1000) > decoded.iat);
    if (tokenIsOld) {
      return res.status(401).json({ message: "Your password was changed. Please log in again." });
    }

    req.user = user; // make the user available to the next function
    next();          // continue to the controller
  } catch (error) {
    return res.status(401).json({ message: "Session expired. Please log in again." });
  }
};

// Use AFTER protect. Lets only administrators through.
export const adminOnly = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access only" });
  }
  next();
};