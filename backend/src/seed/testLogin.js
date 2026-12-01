import "dotenv/config";

// Sends a real login request using ADMIN_EMAIL and ADMIN_PASSWORD from .env.
// It prints only the result, never the password or the token.
// The backend must be running (Terminal 1).
// Run from E:\globentra\backend with:  node src/seed/testLogin.js
const url = `http://localhost:${process.env.PORT || 5000}/api/auth/login`;

try {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
  });
  const data = await response.json();

  console.log("HTTP status:", response.status);
  console.log("Got a token:", Boolean(data.token));
  console.log("Role in the answer:", data.user?.role ?? "none");
  console.log("Message:", data.message ?? "none");
} catch (error) {
  console.error("Could not reach the backend. Is Terminal 1 running?", error.message);
}