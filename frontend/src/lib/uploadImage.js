import { uploadWithProgress } from "./xhrUpload";

// Uploads one image file to the shared admin uploads endpoint and reports progress 0-100.
// Reused by every admin form so there is exactly ONE upload system in the app.
export function uploadImageFile(file, onProgress = () => {}) {
  return uploadWithProgress("/admin/uploads", "image", file, onProgress);
}

// Client-side checks that match the server (JPG/PNG/WebP, max 5 MB).
// Returns an error message, or "" when the file is acceptable.
export function validateImageFile(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    return "Please choose a JPG, PNG or WebP image.";
  }
  if (file.size > 5 * 1024 * 1024) {
    return "Image is too large (max 5 MB).";
  }
  return "";
}