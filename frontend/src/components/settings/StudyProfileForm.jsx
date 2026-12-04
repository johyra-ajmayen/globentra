import { useEffect, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { api } from "../../lib/api";
import { useLanguage } from "../../context/LanguageContext";

// The study profile (feature 1): what the student is looking for. Used only for recommendations
// (dashboard, /recommendations and the AI guide). Every part is optional.

const MAX = 5;
const inputCls = "w-full rounded-lg border border-line bg-page px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/40";
const labelCls = "mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted";

export default function StudyProfileForm() {
  const { t, country } = useLanguage();
  const [form, setForm] = useState(null); // null = loading
  const [countries, setCountries] = useState([]);
  const [fieldDraft, setFieldDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ tone: "", text: "" });

  useEffect(() => {
    let ignore = false;
    api("/account/study-profile")
      .then((d) => { if (!ignore) setForm({ ...d.profile, ieltsScore: d.profile.ieltsScore ?? "" }); })
      .catch((err) => { if (!ignore) { setForm({ degree: "", fields: [], countries: [], ieltsScore: "", funding: "" }); setMessage({ tone: "error", text: err.message }); } });
    // The countries GLOBENTRA has listings for (so a preferred country can really match).
    api("/opportunities/filters").then((d) => { if (!ignore) setCountries(d.countries || []); }).catch(() => {});
    return () => { ignore = true; };
  }, []);

  if (!form) return <div className="h-48 animate-pulse rounded-xl bg-line" aria-busy="true" />;

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  function addField() {
    const value = fieldDraft.trim();
    if (value.length < 2 || form.fields.length >= MAX) return;
    if (!form.fields.some((f) => f.toLowerCase() === value.toLowerCase())) set("fields", [...form.fields, value]);
    setFieldDraft("");
  }
  const toggleCountry = (name) => set("countries", form.countries.includes(name)
    ? form.countries.filter((c) => c !== name)
    : form.countries.length < MAX ? [...form.countries, name] : form.countries);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setMessage({ tone: "", text: "" });
    try {
      const body = { ...form, ieltsScore: form.ieltsScore === "" ? null : Number(form.ieltsScore) };
      delete body.updatedAt;
      const d = await api("/account/study-profile", { method: "PUT", body });
      setForm({ ...d.profile, ieltsScore: d.profile.ieltsScore ?? "" });
      setMessage({ tone: "ok", text: t("sprofile.saved") });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
    }
    setSaving(false);
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="sp-degree" className={labelCls}>{t("sprofile.degree")}</label>
          <select id="sp-degree" value={form.degree} onChange={(e) => set("degree", e.target.value)} className={inputCls}>
            <option value="">{t("sprofile.any")}</option>
            {["bachelor", "master", "phd", "other"].map((d) => <option key={d} value={d}>{t(`degree.${d}`)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="sp-funding" className={labelCls}>{t("sprofile.funding")}</label>
          <select id="sp-funding" value={form.funding} onChange={(e) => set("funding", e.target.value)} className={inputCls}>
            <option value="">{t("sprofile.any")}</option>
            <option value="fully-funded">{t("funding.fully-funded")}</option>
            <option value="partially-funded">{t("funding.partially-funded")}</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="sp-field" className={labelCls}>{t("sprofile.fields", { max: MAX })}</label>
        <div className="flex gap-2">
          <input id="sp-field" value={fieldDraft} maxLength={60} placeholder={t("sprofile.fieldPlaceholder")}
            onChange={(e) => setFieldDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addField(); } }}
            disabled={form.fields.length >= MAX} className={inputCls} />
          <button type="button" onClick={addField} disabled={fieldDraft.trim().length < 2 || form.fields.length >= MAX}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:bg-brand-soft disabled:opacity-50">
            <Plus size={14} aria-hidden="true" /> {t("sprofile.add")}
          </button>
        </div>
        {form.fields.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {form.fields.map((f) => (
              <li key={f} className="inline-flex items-center gap-1 rounded-full bg-brand-soft py-0.5 pl-3 pr-1 text-xs font-medium text-brand-text">
                {f}
                <button type="button" onClick={() => set("fields", form.fields.filter((x) => x !== f))} aria-label={t("sprofile.remove", { item: f })}
                  className="rounded-full p-0.5 hover:bg-brand/20"><X size={12} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {countries.length > 0 && (
        <fieldset>
          <legend className={labelCls}>{t("sprofile.countries", { max: MAX })}</legend>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {countries.map((name) => {
              const checked = form.countries.includes(name);
              return (
                <label key={name} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm ${checked ? "border-brand bg-brand-soft text-ink" : "border-line text-ink"} ${!checked && form.countries.length >= MAX ? "opacity-50" : ""}`}>
                  <input type="checkbox" checked={checked} disabled={!checked && form.countries.length >= MAX} onChange={() => toggleCountry(name)} className="accent-brand" />
                  <span className="truncate">{country(name)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <div className="max-w-xs">
        <label htmlFor="sp-ielts" className={labelCls}>{t("sprofile.ielts")}</label>
        <input id="sp-ielts" type="number" inputMode="decimal" min="0" max="9" step="0.5" value={form.ieltsScore}
          onChange={(e) => set("ieltsScore", e.target.value)} aria-describedby="sp-ielts-hint" className={inputCls} />
        <p id="sp-ielts-hint" className="mt-1 text-xs text-ink-muted">{t("sprofile.ieltsHint")}</p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        {message.text ? (
          <p role={message.tone === "error" ? "alert" : "status"} className={`text-sm ${message.tone === "error" ? "text-danger-text" : "text-brand-text"}`}>{message.text}</p>
        ) : <span className="text-xs text-ink-muted">{t("sprofile.privacy")}</span>}
        <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {saving && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {t("sprofile.save")}
        </button>
      </div>
    </form>
  );
}
