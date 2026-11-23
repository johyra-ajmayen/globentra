// One small helper for talking to our backend.
// Every page uses this instead of repeating fetch() code.

const API_URL = import.meta.env.VITE_API_URL;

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