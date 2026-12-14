import { useEffect, useState } from "react";
import { Loader2, Plus, X } from "lucide-react";
import { api } from "../../lib/api";
import { useLanguage } from "../../context/LanguageContext";
import { ENGLISH_TESTS, englishTestLabel } from "../../lib/englishTests";

// The study profile (feature 1, longer in Phase 1): where the student is now and what they are
// looking for. Used only for recommendations (dashboard, /recommendations and the AI guide),
// which leave out listings the student clearly cannot meet. Every part is optional.
// Also used as the short step right after sign-up (pages/WelcomePage.jsx): there it gets
// onSaved (go on after saving), a different button label and an extra "Skip for now" action.

const MAX = 5;
const CURRENT_LEVELS = ["hsc", "bachelor-student", "bachelor-done", "master-student", "master-done", "working"];
// The tests that have a score (and its range, as the server checks it).
const SCORES = { ielts: { min: 0, max: 9, step: 0.5 }, toefl: { min: 0, max: 120, step: 1 }, duolingo: { min: 10, max: 160, step: 1 } };
const SCALES = [4, 5, 10, 100];

const inputCls = "w-full rounded-lg border border-line bg-page px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/40";
const labelCls = "mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted";
const legendCls = "mb-3 text-sm font-semibold text-ink";

const EMPTY = {
  currentLevel: "", backgroundSubject: "", cgpa: "", cgpaScale: 4, degree: "", fields: [], countries: [],
  funding: "", englishTest: "", englishScore: "", budgetBdt: "",
};
// Server profile -> form (numbers become text inputs; "" = empty).
const toForm = (p = {}) => ({
  ...EMPTY,
  ...Object.fromEntries(Object.keys(EMPTY).filter((k) => p[k] !== undefined).map((k) => [k, p[k]])),
  cgpa: p.cgpa ?? "", englishScore: p.englishScore ?? "", budgetBdt: p.budgetBdt ?? "", cgpaScale: p.cgpaScale || 4,
});
const numberOrNull = (v) => (v === "" || v == null ? null : Number(v));
// Form -> what the server accepts (only the profile's own parts).
const toBody = (f) => ({
  ...f,
  cgpa: numberOrNull(f.cgpa),
  cgpaScale: Number(f.cgpaScale),
  budgetBdt: numberOrNull(f.budgetBdt),
  englishScore: SCORES[f.englishTest] ? numberOrNull(f.englishScore) : null,
});

export default function StudyProfileForm({ onSaved, submitLabel, extraAction = null }) {
  const { t, country } = useLanguage();
  const [form, setForm] = useState(null); // null = loading
  const [countries, setCountries] = useState([]);
  const [fieldDraft, setFieldDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ tone: "", text: "" });

  useEffect(() => {
    let ignore = false;
    api("/account/study-profile")
      .then((d) => { if (!ignore) setForm(toForm(d.profile)); })
      .catch((err) => { if (!ignore) { setForm(toForm()); setMessage({ tone: "error", text: err.message }); } });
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
  const score = SCORES[form.englishTest];

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setMessage({ tone: "", text: "" });
    try {
      const d = await api("/account/study-profile", { method: "PUT", body: toBody(form) });
      setForm(toForm(d.profile));
      setSaving(false);
      if (onSaved) return onSaved(d);
      setMessage({ tone: "ok", text: t("sprofile.saved") });
    } catch (err) {
      setMessage({ tone: "error", text: err.message });
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      {/* Where the student is now */}
      <fieldset>
        <legend className={legendCls}>{t("sprofile.aboutYou")}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sp-level" className={labelCls}>{t("sprofile.level")}</label>
            <select id="sp-level" value={form.currentLevel} onChange={(e) => set("currentLevel", e.target.value)} className={inputCls}>
              <option value="">{t("sprofile.choose")}</option>
              {CURRENT_LEVELS.map((l) => <option key={l} value={l}>{t(`level.${l}`)}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sp-background" className={labelCls}>{t("sprofile.background")}</label>
            <input id="sp-background" value={form.backgroundSubject} maxLength={80} placeholder={t("sprofile.backgroundPlaceholder")}
              onChange={(e) => set("backgroundSubject", e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="sp-cgpa" className={labelCls}>{t("sprofile.cgpa")}</label>
            <div className="flex gap-2">
              <input id="sp-cgpa" type="number" inputMode="decimal" min="0" max={form.cgpaScale} step="0.01" value={form.cgpa}
                onChange={(e) => set("cgpa", e.target.value)} aria-describedby="sp-cgpa-hint" className={`${inputCls} min-w-0 flex-1`} />
              <label htmlFor="sp-scale" className="sr-only">{t("sprofile.cgpaScale")}</label>
              {/* A fixed width (not inputCls's w-full), so the number box keeps its room and nothing runs past the card. */}
              <select id="sp-scale" value={form.cgpaScale} onChange={(e) => set("cgpaScale", Number(e.target.value))}
                className={`${inputCls.replace("w-full", "w-32")} shrink-0`}>
                {SCALES.map((s) => <option key={s} value={s}>{t("sprofile.outOf", { scale: s })}</option>)}
              </select>
            </div>
            <p id="sp-cgpa-hint" className="mt-1 text-xs text-ink-muted">{t("sprofile.cgpaHint")}</p>
          </div>
        </div>
      </fieldset>

      {/* What they are looking for */}
      <fieldset className="border-t border-line pt-5">
        <legend className={`${legendCls} float-left w-full`}>{t("sprofile.lookingFor")}</legend>
        <div className="clear-both grid gap-4 sm:grid-cols-2">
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

        <div className="mt-4">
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
          <fieldset className="mt-4">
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
      </fieldset>

      {/* English and money */}
      <fieldset className="border-t border-line pt-5">
        <legend className={`${legendCls} float-left w-full`}>{t("sprofile.englishBudget")}</legend>
        <div className="clear-both grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sp-test" className={labelCls}>{t("sprofile.englishTest")}</label>
            <select id="sp-test" value={form.englishTest} onChange={(e) => set("englishTest", e.target.value)} className={inputCls}>
              <option value="">{t("sprofile.choose")}</option>
              {ENGLISH_TESTS.map((x) => <option key={x} value={x}>{englishTestLabel(t, x)}</option>)}
            </select>
          </div>
          {score && (
            <div>
              <label htmlFor="sp-score" className={labelCls}>{t("sprofile.englishScore")}</label>
              <input id="sp-score" type="number" inputMode="decimal" min={score.min} max={score.max} step={score.step} value={form.englishScore}
                onChange={(e) => set("englishScore", e.target.value)} aria-describedby="sp-score-hint" className={inputCls} />
              <p id="sp-score-hint" className="mt-1 text-xs text-ink-muted">{t(`sprofile.scoreHint.${form.englishTest}`)}</p>
            </div>
          )}
          <div className="sm:col-span-2 sm:max-w-sm">
            <label htmlFor="sp-budget" className={labelCls}>{t("sprofile.budget")}</label>
            <input id="sp-budget" type="number" inputMode="numeric" min="0" step="10000" value={form.budgetBdt}
              onChange={(e) => set("budgetBdt", e.target.value)} aria-describedby="sp-budget-hint" className={inputCls} />
            <p id="sp-budget-hint" className="mt-1 text-xs text-ink-muted">{t("sprofile.budgetHint")}</p>
          </div>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        {message.text ? (
          <p role={message.tone === "error" ? "alert" : "status"} className={`text-sm ${message.tone === "error" ? "text-danger-text" : "text-brand-text"}`}>{message.text}</p>
        ) : <span className="text-xs text-ink-muted">{t("sprofile.privacy")}</span>}
        <div className="flex flex-wrap items-center gap-2">
          {extraAction}
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {saving && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {submitLabel || t("sprofile.save")}
          </button>
        </div>
      </div>
    </form>
  );
}
