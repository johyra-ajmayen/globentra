import mongoose from "mongoose";

// Tests a MongoDB connection string BEFORE you paste it into Render. Changes nothing.
// It reads the string from CHECK_MONGODB_URI (not from .env), and never prints it or the password.
//
// In PowerShell, from E:\globentra\backend:
//   $env:CHECK_MONGODB_URI = 'mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/globentra-cluster?retryWrites=true&w=majority'
//   node src/seed/checkConnection.js
//   Remove-Item Env:CHECK_MONGODB_URI      # forget it again
// (Single quotes matter: in double quotes PowerShell would change a $ in the password.)
const uri = process.env.CHECK_MONGODB_URI || "";

if (!uri) {
  console.log("Set CHECK_MONGODB_URI first (see the comment at the top of this file).");
  process.exit(1);
}
if (/<|>/.test(uri)) {
  console.log('The string still contains "<" or ">". Replace <db_password> completely, brackets included.');
  process.exit(1);
}

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
  const name = mongoose.connection.name;
  const users = await mongoose.connection.db.collection("users").countDocuments();
  const admins = await mongoose.connection.db.collection("users").countDocuments({ role: "admin" });
  console.log("Connection OK.");
  console.log(`Database: ${name}  |  accounts: ${users}  |  admins: ${admins}`);
  if (name === "test") console.log('Warning: no database name in the string, so "test" is used. Add /globentra-cluster before the "?".');
} catch (error) {
  console.log("Connection FAILED:", error.message);
  if (/bad auth|authentication failed/i.test(error.message)) {
    console.log("The username or password is wrong (or the password has symbols that need encoding).");
  } else if (/whitelist|could not connect|ECONNREFUSED|timed out/i.test(error.message)) {
    console.log("Atlas is blocking this computer: Atlas -> Network Access -> allow your IP (Render needs 0.0.0.0/0).");
  }
} finally {
  await mongoose.disconnect();
}
