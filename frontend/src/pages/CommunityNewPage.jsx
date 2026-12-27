import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";

const INPUT = "mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40";

// Ask the community a question, or share a success story (Phase 3, task 15).
// /community/new?kind=question|story. Members with a confirmed email address are published at
// once (and taken to their post); other posts wait for our team first.
export default function CommunityNewPage() {
  const [params] = useSearchParams();
  const kind = params.get("kind") === "story" ? "story" : "question";
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: "", body: "", country: "", programme: "", anonymous: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const body = { kind, title: form.title.trim(), body: form.body.trim(), country: form.country.trim(), anonymous: form.anonymous };
      if (kind === "story") body.programme = form.programme.trim();
      const result = await api("/community", { method: "POST", body });
      if (result.published) { navigate(`/community/${result.post._id}`); return; }
      setSent(true);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-8">
      <Link to={kind === "story" ? "/community?tab=stories" : "/community"} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
        <ArrowLeft size={15} aria-hidden="true" /> {t("community.back")}
      </Link>
      <h1 className="mt-4 text-2xl font-semibold text-ink">{t(`community.new.${kind}`)}</h1>
      <p className="mt-2 text-sm leading-6 text-ink-muted">{t(`community.new.${kind}Intro`)}</p>

      {sent ? (
        <div role="status" className="mt-6 rounded-2xl bg-brand-soft p-5 text-sm text-brand-text">
          <p>{t("community.sent")}</p>
          <Link to="/community?tab=mine" className="mt-3 inline-flex font-semibold underline">{t("community.tab.mine")}</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4 rounded-2xl border border-line bg-surface p-5">
          <div>
            <label htmlFor="post-title" className="block text-sm font-semibold text-ink">{t("community.field.title")}</label>
            <input id="post-title" value={form.title} onChange={set("title")} required minLength={10} maxLength={150} className={INPUT} />
          </div>
          <div>
            <label htmlFor="post-body" className="block text-sm font-semibold text-ink">{t(`community.field.${kind}`)}</label>
            <textarea id="post-body" rows={kind === "story" ? 10 : 6} value={form.body} onChange={set("body")} required minLength={30} maxLength={8000} className={INPUT} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-country" className="block text-sm font-semibold text-ink">{t("community.field.country")}</label>
              <input id="post-country" value={form.country} onChange={set("country")} maxLength={60} className={INPUT} />
            </div>
            {kind === "story" && (
              <div>
                <label htmlFor="post-programme" className="block text-sm font-semibold text-ink">{t("community.field.programme")}</label>
                <input id="post-programme" value={form.programme} onChange={set("programme")} maxLength={150} className={INPUT} />
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm text-ink">
            <input type="checkbox" checked={form.anonymous} onChange={set("anonymous")} className="h-4 w-4 accent-brand" />
            {t("community.anonymous")}
          </label>
          <p className="text-xs leading-5 text-ink-muted">{t("community.reviewNote")}</p>
          {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
          <button type="submit" disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
            {t("community.submit")}
          </button>
        </form>
      )}
    </div>
  );
}
