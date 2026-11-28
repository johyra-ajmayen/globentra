import { getToken, API_URL } from "./api";

// Uploads one document file to the shared admin uploads endpoint and reports progress 0-100.
// Reused by the document form so there is only ONE document upload system in the app.
export function uploadDocumentFile(file, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/admin/documents/upload`);
    const token = getToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new Error(data.message || "Upload failed"));
      } catch {
        reject(new Error("Upload failed"));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed"));
    const form = new FormData();
    form.append("file", file);
    xhr.send(form);
  });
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
