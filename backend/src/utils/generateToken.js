import jwt from "jsonwebtoken";

// Creates a signed JWT. The token carries the user's id and role.
// Only our server knows JWT_SECRET, so nobody can fake a token.
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );
};

export default generateToken;