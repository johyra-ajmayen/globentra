import { API_URL, getToken } from "./api";

// Downloads a file from a PROTECTED backend route (one that needs the login token).
// A normal <a href> link cannot send the token, so we fetch the file ourselves,
// then hand it to the browser as a download.
// apiPath: like "/document-requests/<id>/files/draft"
export async function downloadProtectedFile(apiPath, fileName = "document") {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${apiPath}`, { headers });
  if (!response.ok) {
    // Our backend answers errors with { message }, but be careful if it is not JSON.
    let message = "Could not download the file";
    try {
      message = (await response.json()).message || message;
    } catch {
      /* keep the default message */
    }
    throw new Error(message);
  }

  const blob = await response.blob();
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

// The API path for a document request's private file. kind: "draft" or "corrected".
export const requestFilePath = (requestId, kind) => `/document-requests/${requestId}/files/${kind}`;
