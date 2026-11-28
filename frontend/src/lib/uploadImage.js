import { getToken, API_URL } from "./api";

// Uploads one image file to the shared admin uploads endpoint and reports progress 0-100.
// Reused by every admin form so there is exactly ONE upload system in the app.
export function uploadImageFile(file, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/admin/uploads`);
    const token = getToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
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
    form.append("image", file);
    xhr.send(form);
  });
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