import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken } from "../lib/api";

// A Context is shared storage that any component can read,
// so we don't have to pass "user" down through every component by hand.
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // the logged-in user, or null

  // We only need to "check the saved login" if a token is saved at all.
  // So we start in the loading state only when a token exists.
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  // Runs once when the app opens: if a token is saved, ask the backend who it belongs to
  useEffect(() => {
    if (!getToken()) return; // nobody was logged in, nothing to restore

    let ignore = false; // if the app closes before the answer arrives, we ignore the answer

    async function restoreSession() {
      try {
        const data = await api("/auth/me");
        if (!ignore) setUser(data.user);
      } catch {
        // The token is expired, invalid, or the password was changed: forget it
        localStorage.removeItem("globentra_token");
      }
      if (!ignore) setLoading(false);
    }

    restoreSession();
    return () => { ignore = true; };
  }, []);

  // Shared by login and register: save the token and the user
  const saveSession = (data) => {
    localStorage.setItem("globentra_token", data.token);
    setUser(data.user);
    return data.user; // pages use the role to decide where to redirect
  };

  const login = async (email, password) =>
    saveSession(await api("/auth/login", { method: "POST", body: { email, password } }));

  const register = async (fullName, email, password) =>
    saveSession(await api("/auth/register", { method: "POST", body: { fullName, email, password } }));

  const logout = () => {
    localStorage.removeItem("globentra_token");
    setUser(null);
  };

  // Used by the settings page:
  // updateUser   -> show the updated details (the navbar changes immediately)
  // replaceToken -> store the fresh token after a password change, so this device stays logged in
  const updateUser = (updated) => setUser(updated);
  const replaceToken = (token) => localStorage.setItem("globentra_token", token);

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout, updateUser, replaceToken }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// A shortcut: any component calls useAuth() to get user, login, logout...
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);