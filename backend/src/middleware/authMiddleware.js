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

// For pages anyone may use (like "Ask for free help"): a valid sign-in sets req.user, but a
// missing, expired or old token is NOT an error, the request simply continues as a visitor.
export const optionalUser = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next();
  try {
    const decoded = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    const tokenIsOld = !user || !user.isActive ||
      (decoded.v ?? 0) !== (user.tokenVersion ?? 0) ||
      (user.passwordChangedAt && Math.floor(user.passwordChangedAt.getTime() / 1000) > decoded.iat);
    if (!tokenIsOld) req.user = user;
  } catch {
    // not signed in: a visitor
  }
  next();
};

// True for an administrator. Two-step sign-in is optional (Settings -> Two-step sign-in): when an
// admin has turned it on, the sign-in itself asks for the code (authController, twoFactorController).
export const hasAdminAccess = (user) => user?.role === "admin";

// Use AFTER protect. Lets only administrators through.
export const adminOnly = (req, res, next) => {
  if (!hasAdminAccess(req.user)) {
    return res.status(403).json({ message: "Admin access only" });
  }
  next();
};

// The team: admins, and staff members limited to some services. Staff see customers' private
// enquiries (medical questions, family plans); like admins, they can turn on two-step sign-in.
export const isTeam = (user) => user?.role === "admin" || user?.role === "staff";

// Use AFTER protect, for the service-enquiry (case) routes. Sets req.serviceScope: null for an
// admin (every service), or the staff member's services. The controllers only ever show or
// change enquiries inside that scope.
export const teamOnly = (req, res, next) => {
  if (!isTeam(req.user)) {
    return res.status(403).json({ message: "Admin access only" });
  }
  req.serviceScope = req.user.role === "staff" ? [...(req.user.staffServices || [])] : null;
  next();
};

// Use AFTER protect. Admin or staff: for turning two-step sign-in on or off and managing it.
export const teamRole = (req, res, next) => {
  if (!isTeam(req.user)) {
    return res.status(403).json({ message: "Admin access only" });
  }
  next();
};