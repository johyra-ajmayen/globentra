// Shared setup for the automated tests.
//
// SAFETY: tests NEVER use your real database or your real upload folders.
// - The database is a throw-away MongoDB that lives in memory and disappears afterwards.
// - Uploads go to a temporary folder that is deleted afterwards.
// - .env is never loaded (only src/server.js loads it, and tests do not import server.js).
import fs from "fs";
import os from "os";
import path from "path";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";

// These must be set BEFORE any app file is imported, because some files read them at load time.
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "globentra-test-"));
process.env.UPLOADS_DIR = path.join(tempRoot, "uploads");
process.env.PRIVATE_UPLOADS_DIR = path.join(tempRoot, "private");
process.env.JWT_SECRET = "test-only-secret-not-used-anywhere-else";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";
delete process.env.MONGODB_URI; // nothing in the tests may reach a real database

let mongo;

// Starts the in-memory database and loads the real Express app.
// Returns everything a test file needs.
export async function startTestApp() {
  mongo = await MongoMemoryServer.create();
  const uri = mongo.getUri();
  // Extra guard: refuse to run against anything that is not the local in-memory server.
  if (!/^mongodb:\/\/127\.0\.0\.1:\d+\//.test(uri)) throw new Error(`Refusing to test against ${uri}`);
  await mongoose.connect(uri);

  // Imported only now, after the environment above is in place.
  const { default: app } = await import("../src/app.js");
  return app;
}

// Stops the database and removes the temporary folders.
export async function stopTestApp() {
  await mongoose.disconnect();
  if (mongo) await mongo.stop();
  fs.rmSync(tempRoot, { recursive: true, force: true });
}

// Empties every collection, so each test starts from a clean, known state.
export async function clearDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

// Creates a user directly in the test database and returns it with a ready-to-use
// "Authorization" header value.
let userCounter = 0;
export async function createUser({ role = "applicant", isActive = true, password = "password123" } = {}) {
  const { default: User } = await import("../src/models/user.js");
  const { default: generateToken } = await import("../src/utils/generateToken.js");
  userCounter += 1;
  const user = await User.create({
    fullName: `Test ${role} ${userCounter}`,
    email: `${role}${userCounter}@test.local`,
    password,
    role,
    isActive,
  });
  return { user, password, auth: `Bearer ${generateToken(user)}` };
}

// A tiny fake PDF for upload tests.
export const fakePdf = Buffer.from("%PDF-1.4 globentra test file");

// Supertest helper: upload the fake PDF as the "file" field.
export function attachPdf(req, fileName = "draft.pdf") {
  return req.attach("file", fakePdf, { filename: fileName, contentType: "application/pdf" });
}

// Supertest helper: read a download response as raw bytes.
export function asBuffer(req) {
  return req.buffer(true).parse((res, done) => {
    const chunks = [];
    res.on("data", (chunk) => chunks.push(chunk));
    res.on("end", () => done(null, Buffer.concat(chunks)));
  });
}

// True if a stored path ("/uploads/x" or "/private/x") exists in the temporary folders.
export function storedFileExists(storedPath) {
  const folder = storedPath.startsWith("/private/") ? process.env.PRIVATE_UPLOADS_DIR : process.env.UPLOADS_DIR;
  return fs.existsSync(path.join(folder, path.basename(storedPath)));
}

// Writes a file straight into the temporary PUBLIC uploads folder and returns its stored path.
export function writePublicUpload(name, content = "test") {
  fs.mkdirSync(process.env.UPLOADS_DIR, { recursive: true });
  fs.writeFileSync(path.join(process.env.UPLOADS_DIR, name), content);
  return `/uploads/${name}`;
}
