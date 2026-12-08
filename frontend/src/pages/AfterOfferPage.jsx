import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ExternalLink, Home, Plane, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";

// "After your offer" (Phase 3, task 14): the visa checklist, housing tips and pre-departure
// checklist for one application whose status is "offer". The lists come from the country's
// published guide, or general lists where it has none yet. Ticks are saved straight away and are
// private to the student.

const ICONS = { visa: ShieldCheck, housing: Home, departure: Plane };

export default function AfterOfferPage() {
  const { id } = useParams();
  const { t, lang, n, country, date } = useLanguage();
  const [state, setState] = useState({ loading: true, data: null, error: "", notOffer: false });
  const [busyItem, setBusyItem] = useState("");
  const [tickError, setTickError] = useState("");

  useEffect(() => {
    let ignore = false;
    api(`/applications/${id}/after-offer`)
      .then((data) => { if (!ignore) setState({ loading: false, data, error: "", notOffer: false }); })
      .catch((err) => { if (!ignore) setState({ loading: false, data: null, error: err.message, notOffer: err.status === 409 }); });
    return () => { ignore = true; };
  }, [id]);

  // Ticks show at once; if saving fails, the tick goes back and the reason is shown.
  async function toggle(item, done) {
    const setDone = (value) =>
      setState((s) => ({
        ...s,
        data: {
          ...s.data,
          sections: s.data.sections.map((section) => ({
            ...section,
            items: section.items.map((i) => (i.id === item.id ? { ...i, done: value } : i)),
          })),
          progress: { ...s.data.progress, done: s.data.progress.done + (value ? 1 : -1) },
        },
      }));
    setTickError("");
    setBusyItem(item.id);
    setDone(done);
    try {
      const saved = await api(`/applications/${id}/after-offer`, { method: "PATCH", body: { item: item.id, done } });
      setState((s) => ({ ...s, data: { ...s.data, progress: saved.progress } }));
    } catch (err) {
      setDone(!done);
      setTickError(err.message);
    }
    setBusyItem("");
  }

  const back = (
    <Link to="/applications" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
      <ArrowLeft size={15} aria-hidden="true" /> {t("offer.back")}
    </Link>
  );

  if (state.loading) {
    return <div className="mx-auto max-w-3xl px-6 py-8"><div className="h-64 animate-pulse rounded-2xl bg-line" aria-busy="true" /></div>;
  }
  if (state.error) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-8">
        {back}
        <h1 className="mt-4 text-3xl font-semibold text-ink">{t("offer.title")}</h1>
        <p role="alert" className="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">{state.notOffer ? t("offer.notOffer") : state.error}</p>
      </div>
    );
  }

  const { application, guide, sections, progress } = state.data;
  const where = country(application.country);
  // An item's text in the reader's language; Bangla items an admin has not written yet show the
  // English (marked lang="en" so screen readers pronounce it right).
  const textOf = (item) => (lang === "bn" && item.bn ? { text: item.bn, lang: undefined } : { text: item.en, lang: lang === "bn" ? "en" : undefined });

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      {back}
      <p className="mt-4 text-sm font-semibold uppercase tracking-widest text-brand-text">{where || application.organization}</p>
      <h1 className="mt-1 text-3xl font-semibold text-ink md:text-4xl">{t("offer.title")}</h1>
      <p className="mt-2 text-sm leading-6 text-ink-muted">{t("offer.intro", { title: application.title })}</p>

      <div className="mt-5 flex max-w-sm items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-line" role="presentation">
          <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
        </div>
        <p className="text-sm tabular-nums text-ink" aria-live="polite">{t("offer.progress", { done: n(progress.done), total: n(progress.total) })}</p>
      </div>

      {tickError && <p role="alert" className="mt-4 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{tickError}</p>}

      <div className="mt-6 space-y-5">
        {sections.map((section) => {
          const Icon = ICONS[section.key];
          const headingId = `offer-${section.key}`;
          return (
            <section key={section.key} aria-labelledby={headingId} className="rounded-2xl border border-line bg-surface p-5">
              <h2 id={headingId} className="flex items-center gap-2 text-lg font-semibold text-ink">
                <Icon size={19} className="text-brand-text" aria-hidden="true" /> {t(`offer.section.${section.key}`)}
              </h2>
              <p className="mt-1 text-xs text-ink-muted">
                {section.source === "country" ? t("offer.fromGuide", { country: where }) : where ? t("offer.general", { country: where }) : t("offer.generalNoCountry")}
                {section.source === "country" && guide?.checkedAt && <> {t("offer.checked", { date: date(guide.checkedAt) })}</>}
              </p>

              {section.kind === "checklist" ? (
                <ul className="mt-3 space-y-2">
                  {section.items.map((item) => {
                    const { text, lang: itemLang } = textOf(item);
                    return (
                      <li key={item.id}>
                        <label className="flex cursor-pointer items-start gap-3 rounded-lg p-1.5 hover:bg-brand-soft">
                          <input
                            type="checkbox"
                            checked={item.done}
                            disabled={busyItem === item.id}
                            onChange={(e) => toggle(item, e.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
                          />
                          <span lang={itemLang} className={`text-sm leading-6 ${item.done ? "text-ink-muted line-through" : "text-ink"}`}>{text}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="mt-3 list-disc space-y-2 pl-6">
                  {section.items.map((item) => {
                    const { text, lang: itemLang } = textOf(item);
                    return <li key={item.id} lang={itemLang} className="text-sm leading-6 text-ink">{text}</li>;
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {guide && (
        <div className="mt-6 rounded-2xl border border-line bg-surface p-5">
          {guide.sources.length > 0 && (
            <>
              <h2 className="text-sm font-semibold text-ink">{t("offer.sources")}</h2>
              <ul className="mt-2 space-y-1">
                {guide.sources.map((s) => (
                  <li key={s.url}>
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-brand-text hover:underline">
                      {s.label} <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          <Link to={`/destinations/${encodeURIComponent(guide.country)}`} className="mt-3 inline-block text-sm font-semibold text-brand-text hover:underline">
            {t("offer.countryGuide", { country: country(guide.country) })}
          </Link>
        </div>
      )}

      <p className="mt-6 text-center text-xs leading-5 text-ink-muted">{t("offer.confirm")}</p>
    </div>
  );
}
