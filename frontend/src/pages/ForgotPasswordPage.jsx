import { useEffect, useState } from "react";
import { Link } from "react-router";
import { KeyRound, Loader2, MailCheck } from "lucide-react";
import { api } from "../lib/api";
import RecoveryCard from "../components/RecoveryCard";
import { useLanguage } from "../context/LanguageContext";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

export default function ForgotPasswordPage() {
  const { t, lang } = useLanguage();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [sentMessage, setSentMessage] = useState("");
  const [testMode, setTestMode] = useState(false);

  useEffect(() => {
    api("/auth/email-status").then((s) => setTestMode(s.mode === "mock")).catch(() => {});
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.includes("@")) return setError(t("auth.err.email"));
    setSending(true);
    try {
      const data = await api("/auth/forgot-password", { method: "POST", body: { email: email.trim() } });
      setSentMessage(data.message);
    } catch (err) {
      setError(err.message);
    }
    setSending(false);
  }

  if (sentMessage) {
    return (
      <RecoveryCard icon={MailCheck} title={t("recover.checkEmail")} subtitle={lang === "en" ? sentMessage : t("recover.sentText")}>
        {testMode && (
          <p role="note" className="mb-4 rounded-lg border border-warm bg-warm/30 px-3 py-2 text-xs leading-5 text-ink">
            {t("recover.testMode")}
          </p>
        )}
        <p className="text-sm text-ink-muted">
          {t("recover.noEmail")}{" "}
          <button type="button" onClick={() => setSentMessage("")} className="font-semibold text-brand-text hover:underline">{t("recover.tryAgain")}</button>.
        </p>
        <Link to="/login" className="mt-6 block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">
          {t("recover.backToSignIn")}
        </Link>
      </RecoveryCard>
    );
  }

  return (
    <RecoveryCard icon={KeyRound} title={t("recover.forgotTitle")} subtitle={t("recover.forgotText")}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="forgot-email" className="mb-1 block text-sm font-medium text-ink">{t("auth.email")}</label>
          <input id="forgot-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
        </div>
        {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
        <button type="submit" disabled={sending} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {sending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {t("recover.sendLink")}
        </button>
      </form>
      <p className="mt-5 text-center text-sm text-ink-muted">
        {t("recover.remembered")} <Link to="/login" className="font-semibold text-brand-text hover:underline">{t("nav.signIn")}</Link>
      </p>
    </RecoveryCard>
  );
}
