import { getToken, API_URL } from "./api";

// Uploads one document file to the user-facing document-requests upload endpoint.
// Reports upload progress 0-100 via onProgress callback.
// Returns { fileUrl, fileName, fileSize, fileType } on success.
export function uploadUserDocumentFile(file, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/document-requests/upload`);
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

// Client-side validation matching server rules (PDF/DOC/DOCX, max 10 MB).
// Returns an error message string, or "" when the file is valid.
export function validateUserDocumentFile(file) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "";
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    return "Please choose a PDF, DOC or DOCX file.";
  }
  if (file.type && !ALLOWED_TYPES.includes(file.type)) {
    return "Please choose a PDF, DOC or DOCX file.";
  }
  if (file.size > 10 * 1024 * 1024) {
    return "File is too large (max 10 MB).";
  }
  return "";
}
