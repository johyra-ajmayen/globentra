import { API_URL, getToken, inPageLanguage, messageForStatus, notifySessionExpired, OFFLINE_MESSAGE } from "./api";
import { downloadProtectedFile } from "./downloadFile";

// Support tickets (Phase 5): helpers shared by the student's and the admin's pages.

export const TICKET_CATEGORIES = ["account", "payment", "documents", "consultation", "technical", "other"];
export const ATTACHMENT_MAX_MB = 5;
export const ATTACHMENT_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf";
const ATTACHMENT_EXT = /\.(jpe?g|png|webp|pdf)$/i;

// Checks a chosen file before sending: returns an error key for t(), or "" when it's fine.
export function attachmentProblem(file) {
  if (!file) return "";
  if (!ATTACHMENT_EXT.test(file.name)) return "support.fileType";
  if (file.size > ATTACHMENT_MAX_MB * 1024 * 1024) return "support.fileSize";
  return "";
}

// Sends text fields and an optional file as one multipart form, like api() for JSON.
export async function sendForm(path, fields, file) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) if (value !== undefined && value !== null) form.append(name, value);
  if (file) form.append("file", file);
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, { method: "POST", headers, body: form });
  } catch {
    throw new Error(inPageLanguage(OFFLINE_MESSAGE));
  }
  let data = null;
  try {
    data = JSON.parse(await response.text());
  } catch {
    /* not JSON: handled below */
  }
  if (!response.ok) {
    if (response.status === 401 && token) notifySessionExpired();
    const error = new Error(inPageLanguage(data?.message || messageForStatus(response.status)));
    error.status = response.status;
    throw error;
  }
  return data ?? {};
}

// Opens a message's attachment (a short-lived private link; the ticket's student or an admin).
export const openAttachment = (ticketId, messageId) => downloadProtectedFile(`/support/tickets/${ticketId}/files/${messageId}`);

// "1.2 MB", "350 KB"
export const fileSizeLabel = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
