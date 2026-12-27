import { api, API_URL, getToken, inPageLanguage, messageForStatus, notifySessionExpired, OFFLINE_MESSAGE } from "./api";

// Downloads a PRIVATE file (Phase 0): the backend checks who is asking, then answers with a
// short-lived signed link (a few minutes, for this one file), which the browser opens as a
// download. With object storage (R2/S3) the link points straight at the bucket, so the file
// never passes through our server.
// apiPath: like "/document-requests/<id>/files/draft"
export async function downloadProtectedFile(apiPath) {
  const { url } = await api(`${apiPath}/link`);
  // A locally signed link is a path on our API; a bucket link is already a full address.
  const href = /^https?:\/\//.test(url) ? url : `${API_URL}${url}`;
  const link = document.createElement("a");
  link.href = href;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// Fetches a file from a PROTECTED backend route and returns it as a Blob (used for downloading
// and for viewing on screen). Errors come back as friendly messages in the page's language.
// With { method: "POST", body } it sends JSON (e.g. the interview report, built from that body).
export async function fetchProtectedFile(apiPath, { method = "GET", body } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${apiPath}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new Error(inPageLanguage(OFFLINE_MESSAGE));
  }
  if (!response.ok) {
    if (response.status === 401 && token) notifySessionExpired();
    // Our backend answers errors with { message }, but be careful if it is not JSON.
    let message = messageForStatus(response.status);
    try {
      message = (await response.json()).message || message;
    } catch {
      /* keep the friendly default message */
    }
    throw new Error(inPageLanguage(message));
  }

  return response.blob();
}

// The API path for a document request's private file. kind: "draft" or "corrected".
export const requestFilePath = (requestId, kind) => `/document-requests/${requestId}/files/${kind}`;

// Lets the browser save a Blob as a file with this name.
export function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
