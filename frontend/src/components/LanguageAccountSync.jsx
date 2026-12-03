import { useEffect, useRef } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// Keeps the signed-in person's ACCOUNT language in step with the site (Module 25), so the
// notifications and emails the server writes for them are in the language they read.
// - Signing in on a device where no language was chosen: the account's language is used.
// - Otherwise (a choice on this device, or switching later): that choice is saved to the account.
// Draws nothing.
export default function LanguageAccountSync() {
  const { user, updateUser } = useAuth();
  const { lang, setLang, chosen } = useLanguage();
  const seenUser = useRef(null); // whose sign-in was already handled

  useEffect(() => {
    if (!user) {
      seenUser.current = null;
      return;
    }
    const account = user.language || "en";
    if (seenUser.current !== user.id) {
      seenUser.current = user.id;
      if (!chosen) {
        if (account !== lang) setLang(account);
        return;
      }
    }
    if (account === lang) return;
    let cancelled = false;
    api("/auth/profile", { method: "PATCH", body: { language: lang } })
      .then((data) => { if (!cancelled) updateUser(data.user); })
      .catch(() => {}); // not saved: the site still works; it tries again on the next change
    return () => { cancelled = true; };
  }, [user, lang, chosen, setLang, updateUser]);

  return null;
}
