// One small helper for talking to our backend.
// Every page uses this instead of repeating fetch() code.

import { serverMessageInBangla } from "../i18n/translate";

export const API_URL = import.meta.env.VITE_API_URL || "";

// Origin of the backend (e.g. http://localhost:5000) derived from VITE_API_URL.
const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

const TOKEN_KEY = "globentra_token";

// Turns a stored image path into a usable URL.
// "/uploads/..." is served by the backend, so it needs the API origin prefix.
// "/images/..." and absolute URLs are returned unchanged.
export function assetUrl(path) {
  if (!path) return "";
  if (path.startsWith("/uploads/")) return `${API_ORIGIN}${path}`;
  return path;
}

// Read the saved login token from the browser
export const getToken = () => localStorage.getItem(TOKEN_KEY);

// ---------- expired sessions ----------
// When the backend says a saved token is no longer valid (expired, password changed, account
// blocked), we forget it and tell the app with a browser event. AuthContext listens for it,
// logs the user out, and the login page explains what happened.
export const SESSION_EXPIRED_EVENT = "globentra:session-expired";

export function notifySessionExpired() {
  localStorage.removeItem(TOKEN_KEY);
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

// Login and register answer 401 for a wrong password; that is not an expired session.
const isLoginRequest = (path) => path.startsWith("/auth/login") || path.startsWith("/auth/register");

// ---------- friendly messages ----------
// Error messages are shown in the page's language: when the page is in Bangla, known server
// messages are translated (i18n/serverMessages.js); unknown ones stay as the server wrote them.
export const inPageLanguage = (message) =>
  typeof document !== "undefined" && document.documentElement.lang === "bn" ? serverMessageInBangla(message) : message;

export const OFFLINE_MESSAGE =
  "We can't reach the GLOBENTRA server right now. Check your internet connection and try again.";

// Used when the server answers with an error but no readable message (e.g. an HTML error page).
export function messageForStatus(status) {
  if (status === 401) return "Please log in again.";
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return "We couldn't find what you were looking for.";
  if (status === 413) return "That is too large to send.";
  if (status === 429) return "Too many attempts. Please wait a little and try again.";
  if (status >= 500) return "The server had a problem. Please try again in a moment.";
  return "Something went wrong. Please try again.";
}

// Reads a JSON body safely: a non-JSON answer (like a proxy's HTML error page) gives null
// instead of crashing with "Unexpected token <".
async function readJson(response) {
  const raw = await response.text();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

// path: like "/auth/login"   options: { method, body }
export async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };

  // If the user is logged in, send the token so protected routes accept us
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined, // turn the object into JSON text
    });
  } catch {
    // fetch only throws when there is no answer at all: offline, server down, wrong address.
    throw new Error(inPageLanguage(OFFLINE_MESSAGE));
  }

  const data = await readJson(response);

  if (!response.ok) {
    if (response.status === 401 && token && !isLoginRequest(path)) notifySessionExpired();
    // Our backend sends { message: "..." } on errors. Pass that message along,
    // plus the status code for pages that treat one case specially (e.g. 409 "already saved").
    const error = new Error(inPageLanguage(data?.message || messageForStatus(response.status)));
    error.status = response.status;
    if (data?.code) error.code = data.code; // e.g. "SLOT_TAKEN", for pages that react to one case
    if (data?.reference) error.reference = data.reference; // e.g. the open request a 409 points to
    throw error;
  }
  return data ?? {};
}
