import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, Loader2, MailWarning } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import RecoveryCard from "../components/RecoveryCard";
import { useLanguage } from "../context/LanguageContext";

// Opened from the link in the verification email: /verify-email?token=...
// It confirms the address automatically as soon as the page opens.
export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const validToken = /^[a-f0-9]{64}$/.test(token);
  const { user, updateUser } = useAuth();
  const { t, lang } = useLanguage();
  const [state, setState] = useState({ status: validToken ? "working" : "error", message: validToken ? "" : t("verify.incomplete") });
  const started = useRef(false); // the link works once, so never send it twice (e.g. React dev double-run)

  useEffect(() => {
    if (!validToken || started.current) return;
    started.current = true;
    api("/auth/verify-email", { method: "POST", body: { token } })
      .then((data) => setState({ status: "done", message: data.message, email: data.user?.email }))
      .catch((err) => setState({ status: "error", message: err.message }));
  }, [token, validToken]);

  // If the verified address belongs to the signed-in person, show it as verified everywhere at once.
  // (Separate step, because after a page reload the signed-in user may only load a moment later.)
  useEffect(() => {
    if (state.status === "done" && user && !user.emailVerified && state.email === user.email) {
      updateUser({ ...user, emailVerified: true });
    }
  }, [state, user, updateUser]);

  if (state.status === "working") {
    return (
      <RecoveryCard icon={Loader2} title={t("verify.working")}>
        <p className="text-sm text-ink-muted" role="status">{t("verify.moment")}</p>
      </RecoveryCard>
    );
  }

  if (state.status === "done") {
    return (
      <RecoveryCard icon={CheckCircle2} title={t("verify.doneTitle")} subtitle={lang === "en" ? state.message : t("verify.doneText")}>
        <Link to={user ? "/dashboard" : "/login"} className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">
          {user ? t("verify.toDashboard") : t("nav.signIn")}
        </Link>
      </RecoveryCard>
    );
  }

  return (
    <RecoveryCard icon={MailWarning} title={t("verify.failTitle")} subtitle={state.message}>
      <p className="mb-5 text-sm text-ink-muted">
        {t("verify.failHelp")}
      </p>
      <Link to={user ? "/settings" : "/login"} className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">
        {user ? t("verify.openSettings") : t("nav.signIn")}
      </Link>
    </RecoveryCard>
  );
}
