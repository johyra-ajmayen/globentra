import { useId, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "../../lib/api";
import { useLanguage } from "../../context/LanguageContext";

const INPUT = "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// The form for a new community question or success story. Used on its own page
// (/community/new) and opened in place at the top of the community list.
// onDone(result) gets the server's answer: { post, published }. Members with a confirmed
// email address are published at once; other posts wait for our team first.
export default function NewPostForm({ kind, onDone, onCancel, autoFocus = false }) {
  const { t } = useLanguage();
  const id = useId();
  const [form, setForm] = useState({ title: "", body: "", country: "", programme: "", anonymous: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const body = { kind, title: form.title.trim(), body: form.body.trim(), country: form.country.trim(), anonymous: form.anonymous };
      if (kind === "story") body.programme = form.programme.trim();
      const result = await api("/community", { method: "POST", body });
      setBusy(false);
      onDone(result);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-line bg-surface p-5">
      <div>
        <label htmlFor={`${id}-title`} className="block text-sm font-semibold text-ink">{t("community.field.title")}</label>
        <input id={`${id}-title`} value={form.title} onChange={set("title")} required minLength={10} maxLength={150} autoFocus={autoFocus} className={INPUT} />
      </div>
      <div>
        <label htmlFor={`${id}-body`} className="block text-sm font-semibold text-ink">{t(`community.field.${kind}`)}</label>
        <textarea id={`${id}-body`} rows={kind === "story" ? 8 : 5} value={form.body} onChange={set("body")} required minLength={30} maxLength={8000} className={INPUT} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-country`} className="block text-sm font-semibold text-ink">{t("community.field.country")}</label>
          <input id={`${id}-country`} value={form.country} onChange={set("country")} maxLength={60} className={INPUT} />
        </div>
        {kind === "story" && (
          <div>
            <label htmlFor={`${id}-programme`} className="block text-sm font-semibold text-ink">{t("community.field.programme")}</label>
            <input id={`${id}-programme`} value={form.programme} onChange={set("programme")} maxLength={150} className={INPUT} />
          </div>
        )}
      </div>
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={form.anonymous} onChange={set("anonymous")} className="h-4 w-4 accent-brand" />
        {t("community.anonymous")}
      </label>
      <p className="text-xs leading-5 text-ink-muted">{t("community.reviewNote")}</p>
      {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {t("community.submit")}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="min-h-10 rounded-full px-4 text-sm font-semibold text-ink-muted hover:bg-line">{t("common.cancel")}</button>
        )}
      </div>
    </form>
  );
}
