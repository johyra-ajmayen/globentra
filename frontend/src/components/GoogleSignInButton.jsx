import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";

// "Sign in with Google" (Google Identity Services). Google draws its own button (their branding
// rules), in the page's language. Picking an account gives us a signed ID token ("credential"),
// which the server checks before signing the person in (backend googleAuthController.js).
//
// The server says whether Google sign-in is on (GET /api/auth/google/config). When it is off,
// or Google's script cannot load (offline, blocked), nothing is shown: email + password still work.

const GSI_SRC = "https://accounts.google.com/gsi/client";
let configPromise;
let scriptPromise;

function loadClientId() {
  configPromise ??= api("/auth/google/config")
    .then((data) => data?.clientId || null)
    .catch(() => { configPromise = undefined; return null; });
  return configPromise;
}

function loadScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const script = document.createElement("script");
    script.src = GSI_SRC;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { scriptPromise = undefined; reject(new Error("Google sign-in could not load")); };
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export default function GoogleSignInButton({ onCredential, mode = "signin" }) {
  const { t, lang } = useLanguage();
  const theme = useTheme()?.theme; // no ThemeProvider (some tests): light
  const box = useRef(null);
  const callback = useRef(onCredential);
  const [clientId, setClientId] = useState(undefined); // undefined = still asking, null = off
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => { callback.current = onCredential; }, [onCredential]);

  useEffect(() => {
    let ignore = false;
    loadClientId().then((id) => { if (!ignore) setClientId(id); });
    return () => { ignore = true; };
  }, []);

  useEffect(() => {
    if (!clientId) return undefined;
    let ignore = false;
    loadScript()
      .then(() => {
        if (ignore || !box.current) return;
        const gsi = window.google.accounts.id;
        gsi.initialize({ client_id: clientId, callback: (response) => callback.current?.(response.credential) });
        box.current.replaceChildren(); // redraw in the new language or theme
        gsi.renderButton(box.current, {
          type: "standard",
          theme: theme === "dark" ? "filled_black" : "outline",
          size: "large",
          shape: "pill",
          text: mode === "signup" ? "signup_with" : "continue_with",
          locale: lang === "bn" ? "bn" : "en",
          width: Math.min(400, Math.max(200, Math.round(box.current.parentElement?.clientWidth || 320))),
        });
        setReady(true);
      })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [clientId, lang, theme, mode]);

  if (!clientId || failed) return null;

  return (
    <div className="mt-4">
      <div className="mb-4 flex items-center gap-3 text-xs uppercase tracking-wide text-ink-muted" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        {t("auth.or")}
        <span className="h-px flex-1 bg-line" />
      </div>
      {!ready && <p className="text-center text-xs text-ink-muted" role="status">{t("auth.googleLoading")}</p>}
      {/* color-scheme "normal": in dark mode the page is "dark", and a frame whose page differs
          gets a white background from the browser. Google draws its own dark button. */}
      <div ref={box} className="flex min-h-[44px] justify-center [color-scheme:normal]" data-testid="google-signin" />
    </div>
  );
}
