import { API_URL, getToken, inPageLanguage, messageForStatus, notifySessionExpired, OFFLINE_MESSAGE } from "./api";

// Downloads a file from a PROTECTED backend route (one that needs the login token).
// A normal <a href> link cannot send the token, so we fetch the file ourselves,
// then hand it to the browser as a download.
// apiPath: like "/document-requests/<id>/files/draft"
export async function downloadProtectedFile(apiPath, fileName = "document") {
  const blob = await fetchProtectedFile(apiPath);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before freeing the memory.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Fetches a file from a PROTECTED backend route and returns it as a Blob (used for downloading
// and for viewing on screen). Errors come back as friendly messages in the page's language.
export async function fetchProtectedFile(apiPath) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${apiPath}`, { headers });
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
