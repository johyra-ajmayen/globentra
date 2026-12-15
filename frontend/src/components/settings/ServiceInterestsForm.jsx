import { useState } from "react";
import { Check } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { SERVICE_CHOICES } from "../../lib/services";

// "What do you need help with?": any of the six services, as large tick boxes. Used right after
// sign-up (WelcomePage) and in Profile & settings. The choice shapes the dashboard; it can be
// changed any time. Backend: PUT /api/account/interests.
export default function ServiceInterestsForm({ onSaved, submitLabel, extraAction }) {
  const { user, updateUser } = useAuth();
  const { t } = useLanguage();
  const [chosen, setChosen] = useState(() => user?.serviceInterests || []);
  const [state, setState] = useState({ busy: false, error: "", saved: false });

  const toggle = (kind) => {
    setChosen((list) => (list.includes(kind) ? list.filter((k) => k !== kind) : [...list, kind]));
    setState((s) => ({ ...s, saved: false }));
  };

  async function save(e) {
    e.preventDefault();
    setState({ busy: true, error: "", saved: false });
    try {
      // Kept in the same order as the list on screen.
      const interests = SERVICE_CHOICES.map((c) => c.kind).filter((k) => chosen.includes(k));
      const data = await api("/account/interests", { method: "PUT", body: { interests } });
      updateUser(data.user);
      setState({ busy: false, error: "", saved: true });
      onSaved?.(data.user);
    } catch (err) {
      setState({ busy: false, error: err.message, saved: false });
    }
  }

  return (
    <form onSubmit={save}>
      <fieldset>
        <legend className="text-sm font-medium text-ink">{t("interests.legend")}</legend>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {SERVICE_CHOICES.map(({ kind, icon: Icon, title, tile }) => {
            const on = chosen.includes(kind);
            return (
              <li key={kind}>
                <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2 text-sm font-medium text-ink transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lavender ${on ? "border-brand bg-brand-soft/60" : "border-line bg-surface hover:border-brand-text"}`}>
                  <input type="checkbox" checked={on} onChange={() => toggle(kind)} className="sr-only" />
                  <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tile}`}><Icon size={18} /></span>
                  <span className="flex-1">{t(title)}</span>
                  <span aria-hidden="true" className={`flex h-5 w-5 items-center justify-center rounded-full border ${on ? "border-brand bg-brand text-white" : "border-line"}`}>
                    {on && <Check size={13} />}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <p className="mt-3 text-xs text-ink-muted">{t("interests.hint")}</p>
      {state.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      {state.saved && !onSaved && <p role="status" className="mt-3 text-sm text-brand-text">{t("interests.saved")}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="submit" disabled={state.busy}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {submitLabel || t("interests.save")}
        </button>
        {extraAction}
      </div>
    </form>
  );
}
