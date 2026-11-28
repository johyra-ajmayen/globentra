// One small helper for talking to our backend.
// Every page uses this instead of repeating fetch() code.

export const API_URL = import.meta.env.VITE_API_URL || "";

// Origin of the backend (e.g. http://localhost:5000) derived from VITE_API_URL.
const API_ORIGIN = API_URL.replace(/\/api\/?$/, "");

// Turns a stored image path into a usable URL.
// "/uploads/..." is served by the backend, so it needs the API origin prefix.
// "/images/..." and absolute URLs are returned unchanged.
export function assetUrl(path) {
  if (!path) return "";
  if (path.startsWith("/uploads/")) return `${API_ORIGIN}${path}`;
  return path;
}

// Read the saved login token from the browser
export const getToken = () => localStorage.getItem("globentra_token");

// path: like "/auth/login"   options: { method, body }
export async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };

  // If the user is logged in, send the token so protected routes accept us
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined, // turn the object into JSON text
  });

  const data = await response.json();

  // Our backend sends { message: "..." } on errors. Pass that message along.
  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }
  return data;
}