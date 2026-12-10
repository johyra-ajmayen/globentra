import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Calculator, ExternalLink, Plus, Printer, Scale, Video, X } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";
import { MAX_COMPARE, SCHOLARSHIP_TYPES, planFromCountry, planFromListing, planTotals } from "../lib/costPlanner";

// Cost planner (Phase 5): "How much will it cost?" for everyone, no account needed.
// Figures come from the published country guides (or a listing, via ?opportunity=<id>), every
// number can be changed, and the totals are shown in taka with approximate rates.
// Up to 3 plans can be compared side by side (kept in this browser tab only).

const inputClass =
  "w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition focus:border-brand-text focus:ring-2 focus:ring-lavender/40";
const labelClass = "mb-1 block text-sm font-medium text-ink";
const COMPARE_KEY = "globentra_cost_compare";

const blankPlan = () => ({
  country: "", currency: "BDT", tuitionPerYear: 0, livingPerYear: 0, years: 2,
  scholarship: { type: "none", coversPerYear: 0 }, oneTimeCosts: [], opportunity: null, opportunityTitle: "",
});

// "2026-12" -> "December 2026" (or in Bangla).
function monthYear(value, lang) {
  const d = new Date(`${String(value || "").slice(0, 7)}-01T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return value || "";
  return new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

function readCompare() {
  try { return JSON.parse(sessionStorage.getItem(COMPARE_KEY) || "[]").slice(0, MAX_COMPARE); } catch { return []; }
}

// A number box that keeps what the person types ("" while empty) and reports numbers.
function NumberField({ id, label, value, onChange, hint, step = "any", min = "0", suffix }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="flex items-center gap-2">
        <input id={id} type="number" inputMode="decimal" min={min} step={step} value={value} aria-describedby={hint ? `${id}-hint` : undefined}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} className={inputClass} />
        {suffix && <span className="shrink-0 text-sm text-ink-muted">{suffix}</span>}
      </div>
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

function OneTimeCostsEditor({ costs, currencies, onChange }) {
  const { t } = useLanguage();
  const change = (i, key, value) => onChange(costs.map((c, j) => (j === i ? { ...c, [key]: value } : c)));
  return (
    <fieldset>
      <legend className={labelClass}>{t("plan.onceTitle")}</legend>
      <p className="mb-2 text-xs text-ink-muted">{t("plan.onceHint")}</p>
      {costs.length === 0 && <p className="rounded-lg border border-dashed border-line p-3 text-sm text-ink-muted">{t("plan.onceNone")}</p>}
      <ul className="space-y-2">
        {costs.map((c, i) => (
          <li key={i} className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-[1fr_8rem_6rem_auto] sm:items-end">
            <div>
              <label htmlFor={`once-label-${i}`} className="mb-1 block text-xs font-medium text-ink">{t("plan.onceName")}</label>
              <input id={`once-label-${i}`} value={c.label} maxLength={80} onChange={(e) => change(i, "label", e.target.value)} className={inputClass} />
            </div>
            <div>
              <label htmlFor={`once-amount-${i}`} className="mb-1 block text-xs font-medium text-ink">{t("plan.amount")}</label>
              <input id={`once-amount-${i}`} type="number" min="0" step="any" value={c.amount}
                onChange={(e) => change(i, "amount", e.target.value === "" ? "" : Number(e.target.value))} className={inputClass} />
            </div>
            <div>
              <label htmlFor={`once-currency-${i}`} className="mb-1 block text-xs font-medium text-ink">{t("plan.currency")}</label>
              <select id={`once-currency-${i}`} value={c.currency} onChange={(e) => change(i, "currency", e.target.value)} className={inputClass}>
                {[...new Set([c.currency, ...currencies])].filter(Boolean).map((code) => <option key={code} value={code}>{code}</option>)}
              </select>
            </div>
            <button type="button" onClick={() => onChange(costs.filter((_, j) => j !== i))} aria-label={t("plan.onceRemove", { name: c.label || String(i + 1) })}
              className="justify-self-start rounded-lg p-2 text-ink-muted hover:bg-danger-bg hover:text-danger-text">
              <X size={16} aria-hidden="true" />
            </button>
            <label className="flex items-center gap-2 text-xs text-ink sm:col-span-4">
              <input type="checkbox" checked={Boolean(c.proofOfFunds)} onChange={(e) => change(i, "proofOfFunds", e.target.checked)} className="h-4 w-4 accent-brand" />
              {t("plan.proofTick")}
            </label>
          </li>
        ))}
      </ul>
      {costs.length < 15 && (
        <button type="button" onClick={() => onChange([...costs, { label: "", amount: "", currency: "BDT", proofOfFunds: false }])}
          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-brand-soft">
          <Plus size={14} aria-hidden="true" /> {t("plan.onceAdd")}
        </button>
      )}
    </fieldset>
  );
}

function Figure({ label, value, hint, strong = false }) {
  return (
    <div className={`rounded-xl border p-4 ${strong ? "border-brand/40 bg-brand-soft" : "border-line bg-surface"}`}>
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className={`mt-1 font-semibold tabular-nums text-ink ${strong ? "text-2xl" : "text-xl"}`}>{value}</dd>
      {hint && <dd className="mt-1 text-xs text-ink-muted">{hint}</dd>}
    </div>
  );
}

function Comparison({ items, onRemove }) {
  const { t, n } = useLanguage();
  const bdt = (v) => n(v, { style: "currency", currency: "BDT", maximumFractionDigits: 0 });
  const rows = [
    ["perYear", t("plan.perYear")], ["once", t("plan.once")], ["firstYear", t("plan.firstYear")],
    ["total", t("plan.total")], ["proof", t("plan.proof")],
  ];
  return (
    <section aria-labelledby="compare-heading" className="mt-10 print:mt-6">
      <h2 id="compare-heading" className="flex items-center gap-2 font-sans text-lg font-semibold text-ink">
        <Scale size={18} aria-hidden="true" className="text-brand-text" /> {t("plan.compareTitle")}
      </h2>
      <div className="mt-3 overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full min-w-lg text-sm">
          <caption className="sr-only">{t("plan.compareTitle")}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="px-4 py-3 text-left font-medium text-ink-muted"><span className="sr-only">{t("plan.figure")}</span></th>
              {items.map((item) => (
                <th key={item.id} scope="col" className="px-4 py-3 text-left font-semibold text-ink">
                  <span className="flex items-start justify-between gap-2">
                    <span>{item.name}<span className="block text-xs font-normal text-ink-muted">{t("plan.yearsCount", { years: n(item.totals.years) })}</span></span>
                    <button type="button" onClick={() => onRemove(item.id)} aria-label={t("plan.compareRemove", { name: item.name })}
                      className="rounded p-1 text-ink-muted hover:bg-danger-bg hover:text-danger-text print:hidden">
                      <X size={14} aria-hidden="true" />
                    </button>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([key, label]) => (
              <tr key={key} className="border-b border-line last:border-0">
                <th scope="row" className={`px-4 py-2.5 text-left font-medium ${key === "total" ? "text-ink" : "text-ink-muted"}`}>{label}</th>
                {items.map((item) => (
                  <td key={item.id} className={`px-4 py-2.5 tabular-nums ${key === "total" ? "font-semibold text-ink" : "text-ink"}`}>{bdt(item.totals[key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function CostPlannerPage() {
  const { t, n, lang, country: countryName, date } = useLanguage();
  const [params] = useSearchParams();
  const [data, setData] = useState(null); // { countries, rates, ratesChecked }
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [plan, setPlan] = useState(blankPlan);
  const [compare, setCompare] = useState(readCompare);
  const [notice, setNotice] = useState("");

  const wantedListing = params.get("opportunity");
  const wantedCountry = params.get("country");

  // Load the figures; then fill in the plan from ?opportunity= or ?country=.
  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const figures = await api("/cost-planner");
        let start = null;
        const guideFor = (name) => figures.countries.find((c) => c.country.toLowerCase() === String(name || "").toLowerCase());
        if (wantedListing && /^[a-f0-9]{24}$/i.test(wantedListing)) {
          const { opportunity } = await api(`/opportunities/${wantedListing}`).catch(() => ({}));
          if (opportunity) start = planFromListing(opportunity, guideFor(opportunity.country), lang);
        } else if (wantedCountry && guideFor(wantedCountry)) {
          start = { ...planFromCountry(guideFor(wantedCountry), lang), years: 2 };
        }
        if (ignore) return;
        setData(figures);
        setError("");
        if (start) setPlan((p) => ({ ...p, ...start }));
      } catch (err) {
        if (!ignore) setError(err.message);
      }
    })();
    return () => { ignore = true; };
    // The language only matters for the first fill-in (names of one-time costs).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantedListing, wantedCountry, reloadKey]);

  useEffect(() => { sessionStorage.setItem(COMPARE_KEY, JSON.stringify(compare)); }, [compare]);

  const rates = useMemo(() => data?.rates || {}, [data]);
  const currencies = useMemo(() => Object.keys(rates).sort((a, b) => (a === "BDT" ? -1 : b === "BDT" ? 1 : a.localeCompare(b))), [rates]);
  const totals = useMemo(() => planTotals(plan, rates), [plan, rates]);
  const guide = data?.countries.find((c) => c.country === plan.country);

  const set = (key, value) => setPlan((p) => ({ ...p, [key]: value }));
  const chooseCountry = (name) => {
    const g = data.countries.find((c) => c.country === name);
    setNotice("");
    setPlan((p) => (g
      ? { ...p, ...planFromCountry(g, lang), opportunity: null, opportunityTitle: "" }
      : { ...blankPlan(), years: p.years, scholarship: p.scholarship }));
  };

  const bdt = (v) => n(v, { style: "currency", currency: "BDT", maximumFractionDigits: 0 });
  const inCurrency = (v, code) => {
    try { return n(v, { style: "currency", currency: code, maximumFractionDigits: 0 }); } catch { return `${code} ${n(v)}`; }
  };
  const planName = plan.opportunityTitle || (plan.country ? countryName(plan.country) : t("plan.ownFigures"));

  const addToCompare = () => {
    if (compare.length >= MAX_COMPARE) return;
    setCompare((list) => [...list, { id: `${Date.now()}-${list.length}`, name: planName, totals }]);
    setNotice(t("plan.compareAdded", { name: planName }));
  };

  if (error) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="text-3xl font-semibold text-ink">{t("plan.title")}</h1>
        <div role="alert" className="mt-6 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{error}</span>
          <button onClick={() => { setError(""); setReloadKey((k) => k + 1); }} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("plan.eyebrow")}</p>
      <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t("plan.title")}</h1>
      <p className="mt-3 max-w-2xl text-ink-muted">{t("plan.intro")}</p>

      {!data ? (
        <div className="mt-8 h-96 animate-pulse rounded-2xl bg-line" aria-busy="true" />
      ) : (
        <>
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_22rem]">
            {/* The figures (all can be changed) */}
            <form onSubmit={(e) => e.preventDefault()} className="space-y-6 print:hidden" aria-labelledby="plan-figures">
              <h2 id="plan-figures" className="sr-only">{t("plan.figuresTitle")}</h2>
              {/* On phones the results come after the form: the total up front, with a jump to the breakdown. */}
              <p className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand/40 bg-brand-soft px-4 py-3 text-sm text-ink lg:hidden">
                <span>{t("plan.total")}: <strong className="tabular-nums">{bdt(totals.total)}</strong></span>
                <a href="#plan-results" className="font-semibold text-brand-text hover:underline">{t("plan.seeBreakdown")}</a>
              </p>
              {plan.opportunityTitle && (
                <p className="rounded-lg bg-brand-soft px-3 py-2 text-sm text-ink">
                  {t("plan.fromListing", { title: plan.opportunityTitle })}{" "}
                  <Link to={`/opportunities/${plan.opportunity}`} className="font-semibold text-brand-text hover:underline">{t("plan.openListing")}</Link>
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="plan-country" className={labelClass}>{t("plan.country")}</label>
                  <select id="plan-country" value={plan.country && guide ? plan.country : ""} onChange={(e) => chooseCountry(e.target.value)} className={inputClass} aria-describedby="plan-country-hint">
                    <option value="">{t("plan.ownFigures")}</option>
                    {data.countries.map((c) => <option key={c.country} value={c.country}>{countryName(c.country)}</option>)}
                  </select>
                  <p id="plan-country-hint" className="mt-1 text-xs text-ink-muted">
                    {data.countries.length ? t("plan.countryHint") : t("plan.noCountries")}
                  </p>
                </div>
                <div>
                  <label htmlFor="plan-currency" className={labelClass}>{t("plan.currencyOfFigures")}</label>
                  <select id="plan-currency" value={plan.currency} onChange={(e) => set("currency", e.target.value)} className={inputClass}>
                    {[...new Set([plan.currency, ...currencies])].map((code) => <option key={code} value={code}>{code}</option>)}
                  </select>
                </div>
                <NumberField id="plan-tuition" label={t("plan.tuition")} value={plan.tuitionPerYear} onChange={(v) => set("tuitionPerYear", v)} suffix={plan.currency}
                  hint={guide && guide.tuitionFrom != null && guide.tuitionTo != null && guide.tuitionFrom !== guide.tuitionTo
                    ? t("plan.tuitionRange", { from: inCurrency(guide.tuitionFrom, guide.costCurrency), to: inCurrency(guide.tuitionTo, guide.costCurrency) })
                    : t("plan.tuitionHint")} />
                <NumberField id="plan-living" label={t("plan.living")} value={plan.livingPerYear} onChange={(v) => set("livingPerYear", v)} suffix={plan.currency} hint={t("plan.livingHint")} />
                <NumberField id="plan-years" label={t("plan.years")} value={plan.years} onChange={(v) => set("years", v)} step="0.5" min="0.5" hint={t("plan.yearsHint")} />
              </div>

              <fieldset>
                <legend className={labelClass}>{t("plan.scholarship")}</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SCHOLARSHIP_TYPES.map((type) => (
                    <label key={type} className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm ${plan.scholarship.type === type ? "border-brand bg-brand-soft" : "border-line"}`}>
                      <input type="radio" name="scholarship" value={type} checked={plan.scholarship.type === type}
                        onChange={() => set("scholarship", { ...plan.scholarship, type })} className="mt-0.5 accent-brand" />
                      <span>{t(`plan.sch.${type}`)}</span>
                    </label>
                  ))}
                </div>
                {plan.scholarship.type === "partial" && (
                  <div className="mt-3 max-w-xs">
                    <NumberField id="plan-covers" label={t("plan.covers")} value={plan.scholarship.coversPerYear} suffix={plan.currency}
                      onChange={(v) => set("scholarship", { ...plan.scholarship, coversPerYear: v })} />
                  </div>
                )}
              </fieldset>

              <OneTimeCostsEditor costs={plan.oneTimeCosts} currencies={currencies} onChange={(v) => set("oneTimeCosts", v)} />
            </form>

            {/* The results */}
            <section aria-labelledby="plan-results" className="lg:sticky lg:top-24 lg:self-start">
              <h2 id="plan-results" className="flex items-center gap-2 font-sans text-lg font-semibold text-ink">
                <Calculator size={18} aria-hidden="true" className="text-brand-text" /> {t("plan.resultsTitle", { name: planName })}
              </h2>
              <div aria-live="polite">
                <dl className="mt-3 grid gap-3">
                  <Figure strong label={t("plan.total")} value={bdt(totals.total)} hint={t("plan.totalHint", { years: n(totals.years) })} />
                  <Figure label={t("plan.firstYear")} value={bdt(totals.firstYear)} hint={t("plan.firstYearHint")} />
                  <Figure label={t("plan.perYear")} value={bdt(totals.perYear)} hint={plan.currency !== "BDT" ? inCurrency(Math.round(totals.perYear / (rates[plan.currency] || 1)), plan.currency) : null} />
                  <Figure label={t("plan.once")} value={bdt(totals.once)} />
                  {totals.proof > 0 && <Figure label={t("plan.proof")} value={bdt(totals.proof)} hint={t("plan.proofHint")} />}
                </dl>
                {totals.unknownCurrencies.length > 0 && (
                  <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
                    {t("plan.unknownCurrency", { codes: totals.unknownCurrencies.join(", ") })}
                  </p>
                )}
              </div>

              {notice && <p role="status" className="mt-3 rounded-lg bg-brand-soft px-3 py-2 text-sm text-ink">{notice}</p>}
              <div className="mt-4 flex flex-wrap gap-2 print:hidden">
                <button type="button" onClick={addToCompare} disabled={compare.length >= MAX_COMPARE}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
                  <Scale size={15} aria-hidden="true" /> {t("plan.compareAdd")}
                </button>
                <button type="button" onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink hover:bg-brand-soft">
                  <Printer size={15} aria-hidden="true" /> {t("plan.print")}
                </button>
              </div>
              {compare.length >= MAX_COMPARE && <p className="mt-2 text-xs text-ink-muted print:hidden">{t("plan.compareFull", { max: n(MAX_COMPARE) })}</p>}

              <div className="mt-6 space-y-2 text-xs text-ink-muted">
                <p>{t("plan.estimate", { date: monthYear(data.ratesChecked, lang) })}</p>
                {guide?.sources?.length > 0 && (
                  <p>
                    {t("plan.sources", { country: countryName(guide.country) })}{" "}
                    {guide.sources.map((s, i) => (
                      <span key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-text hover:underline">{s.label}<ExternalLink size={10} className="ml-0.5 inline" aria-hidden="true" /><span className="sr-only"> {t("common.newTab")}</span></a></span>
                    ))}
                    {guide.checkedAt && <> · {t("plan.checked", { date: date(guide.checkedAt) })}</>}
                  </p>
                )}
              </div>
              <Link to="/consultations" className="mt-4 flex items-start gap-2 rounded-lg border border-line bg-surface p-3 text-sm text-ink hover:border-brand-text print:hidden">
                <Video size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-text" /> <span>{t("plan.talk")}</span>
              </Link>
            </section>
          </div>

          {compare.length > 0 && <Comparison items={compare} onRemove={(id) => setCompare((list) => list.filter((x) => x.id !== id))} />}
        </>
      )}
    </div>
  );
}
