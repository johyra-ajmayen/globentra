import { useState } from "react";
import { Loader2, MailWarning } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// Reminds a signed-in person to verify their email, with a "send a new link" button.
// Shows nothing once the email is verified. Verification never blocks using the site.
export default function VerifyEmailBanner({ className = "" }) {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState({ tone: "", text: "" });

  if (!user || user.emailVerified) return null;

  async function resend() {
    setMessage({ tone: "", text: "" });
    setSending(true);
    try {
      const data = await api("/auth/resend-verification", { method: "POST" });
      setMessage({ tone: "ok", text: lang === "en" ? data.message : t("verify.sent") });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    }
    setSending(false);
  }

  return (
    <div role="status" className={`rounded-2xl border border-line bg-surface px-5 py-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-start gap-2 text-sm text-ink">
          <MailWarning size={17} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
          <span>
            {/* The address is bold inside the sentence, in either language */}
            {t("verify.banner", { email: "\u0000" }).split("\u0000").map((part, i) => (
              <span key={i}>{i > 0 && <strong>{user.email}</strong>}{part}</span>
            ))}
          </span>
        </p>
        <button type="button" onClick={resend} disabled={sending}
          className="inline-flex items-center gap-2 rounded-lg border border-brand-text px-3.5 py-1.5 text-sm font-semibold text-brand-text hover:bg-brand-soft disabled:opacity-60">
          {sending && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
          {t("verify.sendNew")}
        </button>
      </div>
      {message.text && (
        <p className={`mt-2 text-xs ${message.tone === "error" ? "text-danger-text" : "text-ink-muted"}`} role={message.tone === "error" ? "alert" : undefined}>
          {message.text}
        </p>
      )}
    </div>
  );
}
