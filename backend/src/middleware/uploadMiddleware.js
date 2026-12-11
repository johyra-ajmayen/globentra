import multer from "multer";
import path from "path";
import crypto from "crypto";
import { contentMatchesExtension } from "../utils/fileSignature.js";
import { deleteFile, keyForStoredPath, privateUploadsDir, putFile, statFile, uploadsDir } from "../utils/storage.js";

// Uploads (Phase 0, task 1): multer keeps the file in memory (at most 10 MB), then we check its
// REAL type from its first bytes, give it a random name and save it through utils/storage.js
// (a local folder in development, S3-compatible object storage such as R2 in production).
// The rest of the app only ever sees the stored path: "/uploads/<name>" or "/private/<name>".

// Kept for the one-off local migration script and older imports.
export { uploadsDir, privateUploadsDir };

const MB = 1024 * 1024;

// ---------- IMAGES (opportunity and homepage pictures; public) ----------
const IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp"]);

function imageFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (IMAGE_MIME.has(file.mimetype) && IMAGE_EXT.has(ext)) return cb(null, true);
  cb(new Error("Only JPG, PNG and WebP images are allowed"));
}

// Accepts a single field named "image". 5 MB limit, one file.
export const uploadImage = multer({
  storage: multer.memoryStorage(),
  fileFilter: imageFilter,
  limits: { fileSize: 5 * MB, files: 1 },
}).single("image");

// ---------- DOCUMENTS (public templates and private applicant files) ----------
// PDF and Word only. The MIME type and the extension must both match, and then the content.
const DOC_MIME = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const DOC_EXT = new Set([".pdf", ".doc", ".docx"]);
const MIME_BY_EXT = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};
export const mimeForPath = (storedPath) => MIME_BY_EXT[path.extname(String(storedPath || "")).toLowerCase()] || "";

function documentFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (DOC_MIME.has(file.mimetype) && DOC_EXT.has(ext)) return cb(null, true);
  cb(new Error("Only PDF, DOC and DOCX files are allowed"));
}

// Accepts a single field named "file". 10 MB limit, one file. (Public templates.)
export const uploadDocument = multer({
  storage: multer.memoryStorage(),
  fileFilter: documentFilter,
  limits: { fileSize: 10 * MB, files: 1 },
}).single("file");

// ---------- A DRAFT FOR THE FREE AI FIRST CHECK (Phase 2, task 10) ----------
// Word (.docx) or plain text, at most 2 MB. It stays in memory and is NEVER saved: the server
// reads its text, gives feedback and forgets it. (The content is checked in the controller.)
export const FEEDBACK_EXT = new Set([".docx", ".txt"]);
export const uploadDraftForFeedback = multer({
  storage: multer.memoryStorage(),
  fileFilter(req, file, cb) {
    if (FEEDBACK_EXT.has(path.extname(file.originalname).toLowerCase())) return cb(null, true);
    cb(new Error("Only Word (.docx) and text (.txt) files are allowed"));
  },
  limits: { fileSize: 2 * MB, files: 1, fields: 5 },
}).single("file");

// ---------- PRIVATE APPLICANT DOCUMENTS ----------
// Applicants' drafts and the corrected files we return to them contain personal details, so
// they live in the PRIVATE area, which is never served directly. They can only be downloaded
// by the owner or an admin, through a short-lived signed link (see documentRequestRoutes.js).
//
// Stored paths look like "/private/<userId>-<time>-<random>.pdf".
// The user id at the start of the name records WHO uploaded the file, so the server can
// refuse a file that belongs to somebody else.
export const PRIVATE_PREFIX = "/private/";

// Exact shape of a private file name we generate: 24-character user id, time, random part, extension.
export const PRIVATE_FILE_PATTERN = /^\/private\/([a-f0-9]{24})-\d+-[a-f0-9]{16}\.(pdf|doc|docx)$/;

// Same rules as public documents; the destination is chosen by the handler below.
export const uploadPrivateDocument = uploadDocument;

// The stored name: random and unguessable, never the client's own file name (blocks traversal).
// Private names start with the uploader's id.
function newName(ext, ownerId) {
  const random = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext === ".jpeg" ? ".jpg" : ext}`;
  return ownerId ? `${ownerId}-${random}` : random;
}

// Runs a multer uploader, checks the content, saves the file, and returns its details.
// folderPrefix: "/uploads/" (public) or PRIVATE_PREFIX (private, named after req.user).
async function receive(req, res, uploader, folderPrefix, tooLargeMessage) {
  await new Promise((resolve, reject) => uploader(req, res, (err) => (err ? reject(err) : resolve())));
  if (!req.file) {
    const error = new Error("No file received");
    error.status = 400;
    throw error;
  }
  const ext = path.extname(req.file.originalname).toLowerCase();
  // The real check: a file renamed to look like a PDF/Word file/picture is refused here.
  if (!contentMatchesExtension(req.file.buffer, ext)) {
    const error = new Error("This file's content doesn't match its type. Please upload a real PDF, Word document or picture.");
    error.status = 400;
    throw error;
  }
  const isPrivate = folderPrefix === PRIVATE_PREFIX;
  const name = newName(ext, isPrivate ? req.user._id : null);
  const storedPath = `${folderPrefix}${name}`;
  await putFile(keyForStoredPath(storedPath), req.file.buffer, MIME_BY_EXT[ext]);
  return { storedPath, file: req.file, mime: MIME_BY_EXT[ext], tooLargeMessage };
}

function uploadError(res, err, tooLargeMessage) {
  if (err.code === "LIMIT_FILE_SIZE") return res.status(400).json({ message: tooLargeMessage });
  if (err.status === 400 || err instanceof multer.MulterError || /allowed/.test(err.message || "")) {
    return res.status(400).json({ message: err.message || "Upload failed" });
  }
  console.error("Upload failed:", err.message);
  return res.status(500).json({ message: "The file could not be saved. Please try again." });
}

// One route handler for every document upload (public templates and private files).
export function documentUploadHandler(uploader, folderPrefix) {
  return async (req, res) => {
    try {
      const { storedPath, file, mime } = await receive(req, res, uploader, folderPrefix);
      res.status(201).json({ fileUrl: storedPath, fileName: file.originalname, fileSize: file.size, fileType: mime });
    } catch (err) {
      uploadError(res, err, "File is too large (max 10 MB)");
    }
  };
}

// The image upload route handler (admin): answers { image: "/uploads/<name>" }.
export async function imageUploadHandler(req, res) {
  try {
    const { storedPath } = await receive(req, res, uploadImage, "/uploads/");
    res.status(201).json({ image: storedPath });
  } catch (err) {
    uploadError(res, err, "Image is too large (max 5 MB)");
  }
}

// ---------- SUPPORT TICKET ATTACHMENTS (Phase 5) ----------
// One optional image or PDF per message (e.g. a payment screenshot), at most 5 MB, sent with the
// message's text fields. Saved in the PRIVATE area under the uploader's id; only the ticket's
// student and admins can open it (supportController.js).
const ATTACHMENT_EXT = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp"]);
const ATTACHMENT_MIME = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
export const ATTACHMENT_MAX_MB = 5;
export const uploadSupportAttachment = multer({
  storage: multer.memoryStorage(),
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ATTACHMENT_MIME.has(file.mimetype) && ATTACHMENT_EXT.has(ext)) return cb(null, true);
    cb(new Error("Only pictures (JPG, PNG, WebP) and PDF files can be attached"));
  },
  limits: { fileSize: ATTACHMENT_MAX_MB * MB, files: 1, fields: 10 },
}).single("file");

// Reads a multipart form whose file is optional. Returns the saved attachment, or null without one.
// Throws an error with status 400 for a refused file.
export async function receiveOptionalAttachment(req, res) {
  try {
    await new Promise((resolve, reject) => uploadSupportAttachment(req, res, (err) => (err ? reject(err) : resolve())));
  } catch (err) {
    const error = new Error(err.code === "LIMIT_FILE_SIZE" ? `The file is too large (max ${ATTACHMENT_MAX_MB} MB)` : err.message || "Upload failed");
    error.status = 400;
    throw error;
  }
  if (!req.file) return null;
  const ext = path.extname(req.file.originalname).toLowerCase();
  if (!contentMatchesExtension(req.file.buffer, ext)) {
    const error = new Error("This file's content doesn't match its type. Please attach a real picture or PDF.");
    error.status = 400;
    throw error;
  }
  const storedPath = `${PRIVATE_PREFIX}${newName(ext, req.user._id)}`;
  await putFile(keyForStoredPath(storedPath), req.file.buffer, MIME_BY_EXT[ext]);
  return { fileUrl: storedPath, fileName: req.file.originalname.slice(0, 120), fileSize: req.file.size, fileType: MIME_BY_EXT[ext] };
}

// Turns a stored path into the real file location on THIS computer, or null if the path is not
// one of ours. Only meaningful with the local driver (used by the one-off local migration).
export function resolveStoredFile(storedPath) {
  const key = keyForStoredPath(storedPath);
  if (!key) return null;
  const [area, name] = key.split("/");
  return path.join(area === "uploads" ? uploadsDir : privateUploadsDir, name);
}

// True only when the path is a private file that THIS user uploaded and it really exists.
export async function isOwnPrivateFile(storedPath, userId) {
  const match = PRIVATE_FILE_PATTERN.exec(storedPath || "");
  if (!match || match[1] !== String(userId)) return false;
  return Boolean(await statFile(keyForStoredPath(storedPath)));
}

// Deletes a stored file by its path ("/uploads/<name>" or "/private/<name>").
// External links and "/images/..." paths are ignored.
// IMPORTANT: call this only after checking nobody else uses the file
// (see deleteUploadIfUnused in utils/fileUsage.js).
export async function deleteStoredFile(storedPath) {
  const key = keyForStoredPath(storedPath);
  if (key) await deleteFile(key);
}
// The old name, kept so older imports keep working.
export const deleteLocalUpload = deleteStoredFile;
