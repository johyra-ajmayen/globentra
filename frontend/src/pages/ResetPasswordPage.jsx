import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, Loader2, LockKeyhole } from "lucide-react";
import { api } from "../lib/api";
import RecoveryCard from "../components/RecoveryCard";
import { useLanguage } from "../context/LanguageContext";

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-ink-muted/70 focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// Opened from the link in the reset email: /reset-password?token=...
export default function ResetPasswordPage() {
  const { t, lang } = useLanguage();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (password.length < 8) return setError(t("auth.err.short"));
    if (password.length > 72) return setError(t("auth.err.long"));
    if (password !== confirm) return setError(t("recover.mismatch"));
    setSaving(true);
    try {
      const data = await api("/auth/reset-password", { method: "POST", body: { token, password } });
      setDone(data.message);
    } catch (err) {
      setError(err.message);
    }
    setSaving(false);
  }

  if (!/^[a-f0-9]{64}$/.test(token)) {
    return (
      <RecoveryCard icon={LockKeyhole} title={t("recover.badLinkTitle")} subtitle={t("recover.badLinkText")}>
        <Link to="/forgot-password" className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">{t("recover.newLink")}</Link>
      </RecoveryCard>
    );
  }

  if (done) {
    return (
      <RecoveryCard icon={CheckCircle2} title={t("recover.changedTitle")} subtitle={lang === "en" ? done : t("recover.changedText")}>
        <p className="mb-5 text-sm text-ink-muted">{t("recover.signedOut")}</p>
        <Link to="/login" className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">{t("nav.signIn")}</Link>
      </RecoveryCard>
    );
  }

  return (
    <RecoveryCard icon={LockKeyhole} title={t("recover.chooseTitle")} subtitle={t("recover.chooseText")}>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label htmlFor="new-password" className="mb-1 block text-sm font-medium text-ink">{t("recover.newPassword")}</label>
          <div className="relative">
            <input id="new-password" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} pr-14`} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? t("auth.hidePassword") : t("auth.showPassword")} className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-medium text-brand-text">
              {show ? t("auth.hide") : t("auth.show")}
            </button>
          </div>
        </div>
        <div>
          <label htmlFor="confirm-password" className="mb-1 block text-sm font-medium text-ink">{t("recover.repeatPassword")}</label>
          <input id="confirm-password" type={show ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
            {error}{" "}
            {/expired|invalid/i.test(error) && <Link to="/forgot-password" className="font-semibold underline">{t("recover.newLink")}</Link>}
          </p>
        )}
        <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {saving && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {t("recover.change")}
        </button>
      </form>
    </RecoveryCard>
  );
}
