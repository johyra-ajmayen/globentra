import { uploadWithProgress } from "./xhrUpload";

// Uploads one document file and reports progress 0-100.
// endpoint: "/admin/documents/upload" (public templates, the default),
// "/admin/document-requests/upload" (private files returned to an applicant), or
// "/document-requests/upload" (an applicant's private draft).
export function uploadDocumentFile(file, onProgress = () => {}, endpoint = "/admin/documents/upload") {
  return uploadWithProgress(endpoint, "file", file, onProgress);
}

const ALLOWED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const ALLOWED_EXTENSIONS = ["pdf", "doc", "docx"];

// Client-side checks that match the server (PDF/DOC/DOCX, max 10 MB).
// Returns an error message, or "" when the file is acceptable.
export function validateDocumentFile(file) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return "Please choose a PDF, DOC or DOCX file.";
  }
  // Some browsers leave the MIME type empty for Word files, so only reject a type we know is wrong.
  if (file.type && !ALLOWED_TYPES.includes(file.type)) {
    return "Please choose a PDF, DOC or DOCX file.";
  }
  if (file.size > 10 * 1024 * 1024) {
    return "File is too large (max 10 MB).";
  }
  return "";
}
