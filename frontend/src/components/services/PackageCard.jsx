import { Link } from "react-router";
import { ArrowRight, CheckCircle2, Clock, CreditCard, FileText, PackageCheck } from "lucide-react";
import { formatTaka, caseServiceByKind as serviceByKind } from "../../lib/services";
import { useLanguage } from "../../context/LanguageContext";

// One service package: GLOBENTRA's help for a service at one fixed price in taka. Shows what the
// team does, how long it takes, what is NOT included (visa fees, tickets, hospital bills...) and,
// when every part has its own price, the honest "one by one" total.
// pkg: the package in the reader's language (localPackage). Either onChoose (a button, on the
// service page) or chooseTo (a link to the service page, e.g. from Pricing). applyTo: the
// "Apply and pay" page for it (Pricing); chooseTo then becomes the quieter "Ask a question first".
export default function PackageCard({ pkg, onChoose, chooseTo, applyTo, chosen = false, showService = false }) {
  const { t, lang } = useLanguage();
  const service = serviceByKind(pkg.service);
  const headingId = `pkg-${pkg._id}`;
  const saving = pkg.separateTotal && pkg.separateTotal > pkg.price ? pkg.separateTotal : null;
  const action = "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold";
  return (
    <article aria-labelledby={headingId}
      className={`flex h-full flex-col rounded-2xl border bg-surface p-5 shadow-sm transition ${chosen ? "border-brand ring-2 ring-brand/30" : "border-line hover:border-brand/50"}`}>
      <div className="flex flex-wrap items-center gap-2">
        {showService && service && <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{t(`services.${pkg.service}.title`)}</span>}
        {pkg.tag && <span className="rounded-full bg-warm/40 px-2.5 py-0.5 text-xs font-semibold text-ink">{pkg.tag}</span>}
      </div>
      <h3 id={headingId} className="mt-2 flex items-start gap-2 text-lg font-semibold text-ink">
        <PackageCheck size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-text" /> {pkg.title}
      </h3>
      <p className="mt-2 text-sm leading-6 text-ink-muted">{pkg.summary}</p>

      <div className="mt-4 rounded-xl bg-page px-4 py-3">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-2xl font-bold text-ink">{formatTaka(lang, pkg.price)}</span>
          <span className="text-sm font-medium text-ink-muted">{t("services.packageFixed")}</span>
        </p>
        {saving && <p className="mt-0.5 text-xs text-ink-muted">{t("services.packageSeparate", { price: formatTaka(lang, saving) })}</p>}
      </div>

      <h4 className="mt-4 text-sm font-semibold text-ink">{t("services.packageIncludes")}</h4>
      <ul className="mt-2 space-y-1.5 text-sm text-ink">
        {pkg.partNames.map((name) => (
          <li key={name} className="flex items-start gap-2">
            <CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-success-text" /> {name}
          </li>
        ))}
      </ul>
      {pkg.duration && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-ink-muted"><Clock size={14} aria-hidden="true" /> {pkg.duration}</p>
      )}
      {pkg.requirements?.length > 0 && (
        <>
          <h4 className="mt-3 text-sm font-semibold text-ink">{t("services.packageRequirements")}</h4>
          <ul className="mt-1 space-y-0.5 text-xs leading-5 text-ink-muted">
            {pkg.requirements.map((x) => <li key={x} className="flex items-start gap-1.5"><FileText size={13} aria-hidden="true" className="mt-1 shrink-0" /> {x}</li>)}
          </ul>
        </>
      )}
      {pkg.excludes?.length > 0 && (
        <>
          <h4 className="mt-3 text-sm font-semibold text-ink">{t("services.packageExcludes")}</h4>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs leading-5 text-ink-muted">
            {pkg.excludes.map((x) => <li key={x}>{x}</li>)}
          </ul>
        </>
      )}

      <div className="mt-auto space-y-2 pt-5">
        {applyTo ? (
          <>
            <Link to={applyTo} aria-label={t("services.packageApplyLabel", { title: pkg.title })} className={`${action} bg-brand text-white hover:bg-brand-hover`}>
              <CreditCard size={15} aria-hidden="true" /> {t("services.packageApply")}
            </Link>
            {chooseTo && (
              <Link to={chooseTo} className={`${action} border border-line text-ink hover:border-brand-text hover:text-brand-text`}>
                {t("services.packageAskFirst")}
              </Link>
            )}
          </>
        ) : onChoose ? (
          <button type="button" onClick={() => onChoose(pkg)} aria-pressed={chosen}
            aria-label={chosen ? t("services.packageChosenLabel", { title: pkg.title }) : t("services.packageChooseLabel", { title: pkg.title })}
            className={`${action} ${chosen ? "border border-brand bg-brand-soft text-brand-text" : "bg-brand text-white hover:bg-brand-hover"}`}>
            {chosen ? <><CheckCircle2 size={16} aria-hidden="true" /> {t("services.packageChosen")}</> : t("services.packageChoose")}
          </button>
        ) : (
          <Link to={chooseTo} aria-label={t("services.packageChooseLabel", { title: pkg.title })} className={`${action} bg-brand text-white hover:bg-brand-hover`}>
            {t("services.packageChoose")} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
    </article>
  );
}
