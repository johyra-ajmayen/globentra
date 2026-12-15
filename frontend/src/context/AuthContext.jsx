import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, SESSION_EXPIRED_EVENT } from "../lib/api";

// A Context is shared storage that any component can read,
// so we don't have to pass "user" down through every component by hand.
const AuthContext = createContext(null);

// Where this browser keeps a trusted-device key for two-step sign-in (one per account).
const deviceKeyName = (email) => `globentra_trusted_device:${String(email || "").trim().toLowerCase()}`;

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // the logged-in user, or null

  // We only need to "check the saved login" if a token is saved at all.
  // So we start in the loading state only when a token exists.
  const [loading, setLoading] = useState(() => Boolean(getToken()));

  // True after the backend rejected the saved login (expired, password changed, account blocked).
  // The login page uses it to explain why the user has to sign in again.
  const [sessionExpired, setSessionExpired] = useState(false);

  // Runs once when the app opens: if a token is saved, ask the backend who it belongs to
  useEffect(() => {
    if (!getToken()) return; // nobody was logged in, nothing to restore

    let ignore = false; // if the app closes before the answer arrives, we ignore the answer

    async function restoreSession() {
      try {
        const data = await api("/auth/me");
        if (!ignore) setUser(data.user);
      } catch {
        // An invalid token is already removed by api() (see notifySessionExpired).
        // If the server was simply unreachable, we keep the token so the next visit can restore it.
      }
      if (!ignore) setLoading(false);
    }

    restoreSession();
    return () => { ignore = true; };
  }, []);

  // Any request that finds the token invalid fires this event: log out everywhere at once.
  // Protected pages then send the user to the login page (see RequireAuth).
  useEffect(() => {
    const onExpired = () => {
      setUser(null);
      setSessionExpired(true);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  // Shared by login and register: save the token and the user
  const saveSession = (data) => {
    localStorage.setItem("globentra_token", data.token);
    setUser(data.user);
    setSessionExpired(false);
    return data.user; // pages use the role to decide where to redirect
  };

  // With two-step sign-in on (feature 2), the password step returns { twoFactorRequired, challenge }
  // instead of a sign-in: the page then asks for the code and calls verifyTwoFactor.
  // A device the person trusted ("Trust this device for 30 days") sends its key, so the code step
  // is skipped. The key stays in this browser even after logging out; one per account.
  const login = async (email, password) => {
    const keyName = deviceKeyName(email);
    const deviceKey = localStorage.getItem(keyName) || undefined;
    const data = await api("/auth/login", { method: "POST", body: { email, password, deviceKey } });
    if (data.twoFactorRequired) {
      if (deviceKey) localStorage.removeItem(keyName); // expired, or the trust was ended
      return { twoFactorRequired: true, challenge: data.challenge };
    }
    return saveSession(data);
  };
  const verifyTwoFactor = async (challenge, code, rememberDevice = false) => {
    const data = await api("/auth/2fa/verify", { method: "POST", body: { challenge, code, rememberDevice } });
    if (data.deviceKey && data.user?.email) localStorage.setItem(deviceKeyName(data.user.email), data.deviceKey);
    return { user: saveSession(data), recoveryCodesLeft: data.recoveryCodesLeft };
  };

  // The account starts in the language the page is shown in (for its emails and notifications).
  const register = async (fullName, email, password) => {
    const language = document.documentElement.lang === "bn" ? "bn" : "en";
    return saveSession(await api("/auth/register", { method: "POST", body: { fullName, email, password, language } }));
  };

  // "Sign in with Google": the credential is Google's signed token; the server checks it.
  // Admins still get the two-step code step. Returns { user, created } or { twoFactorRequired, challenge }.
  const googleSignIn = async (credential) => {
    let email = "";
    try {
      // Only to find this browser's trusted-device key for that account (the server checks everything).
      email = JSON.parse(atob(credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || "";
    } catch { /* not readable: no key */ }
    const keyName = deviceKeyName(email);
    const deviceKey = (email && localStorage.getItem(keyName)) || undefined;
    const language = document.documentElement.lang === "bn" ? "bn" : "en";
    const data = await api("/auth/google", { method: "POST", body: { credential, deviceKey, language } });
    if (data.twoFactorRequired) {
      if (deviceKey) localStorage.removeItem(keyName);
      return { twoFactorRequired: true, challenge: data.challenge };
    }
    return { user: saveSession(data), created: Boolean(data.created) };
  };

  const logout = () => {
    localStorage.removeItem("globentra_token");
    setUser(null);
    setSessionExpired(false);
  };

  // Used by the settings page:
  // updateUser   -> show the updated details (the navbar changes immediately)
  // replaceToken -> store the fresh token after a password change, so this device stays logged in
  const updateUser = (updated) => setUser(updated);
  const replaceToken = (token) => localStorage.setItem("globentra_token", token);

  return (
    <AuthContext.Provider
      value={{ user, loading, sessionExpired, login, verifyTwoFactor, register, googleSignIn, logout, updateUser, replaceToken }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// A shortcut: any component calls useAuth() to get user, login, logout...
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);