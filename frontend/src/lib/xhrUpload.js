import { API_URL, getToken, inPageLanguage, messageForStatus, notifySessionExpired, OFFLINE_MESSAGE } from "./api";

// Uploads one file with a progress bar (fetch() cannot report upload progress, XMLHttpRequest can).
// Shared by the image and document uploaders, so there is only one copy of this logic.
// endpoint: like "/admin/uploads"   fieldName: the form field the backend expects ("image" or "file")
// fields: other form values sent with the file, e.g. { kind: "sop" } (optional)
export function uploadWithProgress(endpoint, fieldName, file, onProgress = () => {}, fields = {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}${endpoint}`);
    const token = getToken();
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };

    xhr.onload = () => {
      let data = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        /* not JSON (for example an HTML error page): handled below */
      }
      if (xhr.status >= 200 && xhr.status < 300 && data) return resolve(data);
      if (xhr.status === 401 && token) notifySessionExpired();
      reject(new Error(inPageLanguage(data?.message || messageForStatus(xhr.status))));
    };
    xhr.onerror = () => reject(new Error(inPageLanguage(OFFLINE_MESSAGE)));

    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    form.append(fieldName, file);
    xhr.send(form);
  });
}
