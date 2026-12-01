import { useState } from "react";
import { Loader2, MailWarning } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";

// Reminds a signed-in person to verify their email, with a "send a new link" button.
// Shows nothing once the email is verified. Verification never blocks using the site.
export default function VerifyEmailBanner({ className = "" }) {
  const { user } = useAuth();
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState({ tone: "", text: "" });

  if (!user || user.emailVerified) return null;

  async function resend() {
    setMessage({ tone: "", text: "" });
    setSending(true);
    try {
      const data = await api("/auth/resend-verification", { method: "POST" });
      setMessage({ tone: "ok", text: data.message });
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
            Please verify your email <strong>{user.email}</strong>. It helps us reach you about your requests and lets you
            reset your password safely.
          </span>
        </p>
        <button type="button" onClick={resend} disabled={sending}
          className="inline-flex items-center gap-2 rounded-lg border border-brand-text px-3.5 py-1.5 text-sm font-semibold text-brand-text hover:bg-brand-soft disabled:opacity-60">
          {sending && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
          Send a new link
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
