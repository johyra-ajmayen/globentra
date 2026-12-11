import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, Loader2, MailWarning } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import RecoveryCard from "../components/RecoveryCard";
import { useLanguage } from "../context/LanguageContext";

// Opened from the link sent to a NEW email address: /confirm-email-change?token=...
// It finishes the change as soon as the page opens (works signed in or not, on any device).
export default function ConfirmEmailChangePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const validToken = /^[a-f0-9]{64}$/.test(token);
  const { user, updateUser } = useAuth();
  const { t } = useLanguage();
  const [state, setState] = useState({ status: validToken ? "working" : "error", message: validToken ? "" : t("emailChange.incomplete") });
  const started = useRef(false); // the link works once, so never send it twice

  useEffect(() => {
    if (!validToken || started.current) return;
    started.current = true;
    api("/auth/email-change/confirm", { method: "POST", body: { token } })
      .then((data) => setState({ status: "done", account: data.user }))
      .catch((err) => setState({ status: "error", message: err.message }));
  }, [token, validToken]);

  // If this is the signed-in person's account, show the new email everywhere at once.
  useEffect(() => {
    if (state.status === "done" && user && String(user.id) === String(state.account?.id) && user.email !== state.account.email) {
      updateUser(state.account);
    }
  }, [state, user, updateUser]);

  if (state.status === "working") {
    return (
      <RecoveryCard icon={Loader2} title={t("emailChange.working")}>
        <p className="text-sm text-ink-muted" role="status">{t("verify.moment")}</p>
      </RecoveryCard>
    );
  }

  if (state.status === "done") {
    return (
      <RecoveryCard icon={CheckCircle2} title={t("emailChange.doneTitle")} subtitle={t("emailChange.doneText", { email: state.account.email })}>
        <Link to={user ? "/settings" : "/login"} className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">
          {user ? t("verify.openSettings") : t("nav.signIn")}
        </Link>
      </RecoveryCard>
    );
  }

  return (
    <RecoveryCard icon={MailWarning} title={t("emailChange.failTitle")} subtitle={state.message}>
      <p className="mb-5 text-sm text-ink-muted">{t("emailChange.failHelp")}</p>
      <Link to={user ? "/settings#change-email" : "/login"} className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-hover">
        {user ? t("verify.openSettings") : t("nav.signIn")}
      </Link>
    </RecoveryCard>
  );
}
