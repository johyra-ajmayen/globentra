import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { BadgePercent, CalendarClock, Check, FileSearch, FileText, PenLine, ShieldCheck, Sparkles, Zap } from "lucide-react";
import { api } from "../lib/api";
import PackageCard from "../components/services/PackageCard";
import { CASE_SERVICES, localPackage, serviceByKind } from "../lib/services";
import { formatMoney } from "../lib/money";
import { bestOffer, daysLeft, discountFor } from "../lib/offers";
import { useLanguage } from "../context/LanguageContext";
import PaymentMethods from "../components/PaymentMethods";

// Public "Pricing" page (in the top bar): what each Document Studio service costs and includes.
// Prices come from the admin's price list (Admin -> Pricing); a service without a price is free.
// Running offers (Admin -> Pricing -> Offers) are shown with their real end date. The server
// always calculates the real amount (offer included) when a request is submitted.

const SERVICES = [
  { id: "check", icon: FileSearch },
  { id: "correction", icon: PenLine },
  { id: "make", icon: FileText },
];

const fmtDate = (iso, lang) =>
  new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dhaka" });

// One running offer, as a bright banner.
function OfferBanner({ offer, now }) {
  const { t, lang, n } = useLanguage();
  const left = daysLeft(offer.endsAt, now);
  return (
    <li className="animate-fade-in relative overflow-hidden rounded-2xl bg-linear-to-r from-brand to-[#5B3E96] p-5 text-white shadow-lg shadow-brand/20 sm:p-6">
      <div aria-hidden="true" className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
      <div aria-hidden="true" className="absolute -bottom-12 right-24 h-28 w-28 rounded-full bg-white/5" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-warm text-[#282333]">
            <span className="text-lg font-bold leading-none">{n(offer.percentOff)}%</span>
            <span className="text-[10px] font-semibold uppercase">{t("offers.off")}</span>
          </span>
          <div>
            <h2 className="flex items-center gap-1.5 text-lg font-semibold">
              <Sparkles size={17} aria-hidden="true" /> {offer.title}
            </h2>
            {offer.description && <p className="mt-1 text-sm leading-6 text-white/85">{offer.description}</p>}
            <p className="mt-2 flex flex-wrap gap-1.5">
              {offer.services.map((s) => (
                <span key={s} className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-medium">{t(`service.${s}`)}</span>
              ))}
            </p>
          </div>
        </div>
        <p className="flex shrink-0 items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm">
          <CalendarClock size={16} aria-hidden="true" />
          <span>
            <span className="block font-semibold">{t("offers.ends", { date: fmtDate(offer.endsAt, lang) })}</span>
            <span className="block text-xs text-white/80">{left === 0 ? t("offers.lastDay") : left === 1 ? t("offers.oneDayLeft") : t("offers.daysLeft", { n: n(left) })}</span>
          </span>
        </p>
      </div>
    </li>
  );
}

// The service packages (study abroad, medical, travel, jobs, academic, relocation) at their fixed
// prices. Each card has "Apply and pay" (/packages/:packageId/apply: the form, documents, then SSLCommerz)
// and, for services with their own page, "Ask a question first" (the free request form there).
// ?opportunity=<id> (from an opportunity's page): study abroad packages first, and the Apply page
// links the request to that opportunity.
const HOW_STEPS = [1, 2, 3, 4];
function ServicePackagesSection() {
  const { t, lang } = useLanguage();
  const [params] = useSearchParams();
  const opportunityId = /^[a-f\d]{24}$/i.test(params.get("opportunity") || "") ? params.get("opportunity") : "";
  const [packages, setPackages] = useState(null);
  const [opportunity, setOpportunity] = useState(null);
  const [service, setService] = useState(opportunityId ? "study" : "all");
  useEffect(() => {
    let ignore = false;
    api("/services/packages")
      .then((d) => { if (!ignore) setPackages(d.packages || []); })
      .catch(() => { if (!ignore) setPackages([]); });
    return () => { ignore = true; };
  }, []);
  useEffect(() => {
    if (!opportunityId) return undefined;
    let ignore = false;
    api(`/opportunities/${opportunityId}`)
      .then((d) => { if (!ignore) setOpportunity(d.opportunity || null); })
      .catch(() => {}); // the packages still work without its name
    return () => { ignore = true; };
  }, [opportunityId]);
  if (!packages?.length) return null;
  // Study abroad first, then the other services in the order of the service pages.
  const order = CASE_SERVICES.map((x) => x.kind).sort((x, y) => (x === "study" ? -1 : y === "study" ? 1 : 0));
  const kinds = order.filter((k) => packages.some((p) => p.service === k));
  const shown = packages
    .filter((p) => service === "all" || p.service === service)
    .sort((x, y) => order.indexOf(x.service) - order.indexOf(y.service));
  const query = opportunityId ? `?opportunity=${opportunityId}` : "";
  const chip = (on) => `inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition ${on ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`;
  return (
    <section id="packages" aria-labelledby="packages-heading" className="mt-14 scroll-mt-24">
      <div className="mx-auto max-w-2xl text-center">
        <h2 id="packages-heading" className="text-2xl font-semibold text-ink md:text-3xl">{t("pricing.packagesTitle")}</h2>
        <p className="mt-2 leading-7 text-ink-muted">{t("pricing.packagesIntro")}</p>
        {opportunity && <p role="status" className="mt-3 rounded-xl bg-brand-soft px-4 py-2 text-sm font-medium text-brand-text">{t("pricing.forOpportunity", { title: opportunity.title })}</p>}
      </div>

      <ol aria-label={t("pricing.howTitle")} className="mx-auto mt-8 grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {HOW_STEPS.map((n) => (
          <li key={n} className="flex gap-3 rounded-2xl border border-line bg-surface p-4 text-sm leading-6 text-ink-muted">
            <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-text">{n}</span>
            <span>{t(`pricing.how${n}`)}</span>
          </li>
        ))}
      </ol>

      {kinds.length > 1 && (
        <div role="group" aria-label={t("pricing.packagesTitle")} className="mt-8 flex flex-wrap justify-center gap-2">
          <button type="button" aria-pressed={service === "all"} onClick={() => setService("all")} className={chip(service === "all")}>{t("pricing.allServices")}</button>
          {kinds.map((k) => (
            <button key={k} type="button" aria-pressed={service === k} onClick={() => setService(k)} className={chip(service === k)}>{t(`services.${k}.title`)}</button>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((p) => (
          <PackageCard key={p._id} pkg={localPackage(p, lang)} showService
            applyTo={`/packages/${p._id}/apply${query}`}
            chooseTo={serviceByKind(p.service) ? `/services/${p.service}?package=${p._id}#ask` : undefined} />
        ))}
      </div>
    </section>
  );
}

export default function PricingPage() {
  const { t, lang, n } = useLanguage();
  const [now] = useState(() => Date.now());
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, prices: {}, offers: [], error: "" });
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/pricing")
      .then((data) => {
        if (ignore) return;
        setResult({
          key: reloadKey,
          prices: Object.fromEntries((data.prices || []).map((p) => [p.serviceType, p])),
          offers: data.offers || [],
          error: "",
        });
      })
      .catch((err) => { if (!ignore) setResult((r) => ({ ...r, key: reloadKey, error: err.message })); });
    return () => { ignore = true; };
  }, [reloadKey]);

  // Offers only matter for services that have a price.
  const offers = result.offers.filter((o) => o.services.some((s) => result.prices[s]));

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="mx-auto max-w-2xl text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("pricing.eyebrow")}</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t("pricing.heading")}</h1>
        <p className="mt-3 leading-7 text-ink-muted">{t("pricing.intro")}</p>
      </div>

      {result.error && !loading && (
        <div role="alert" className="mx-auto mt-8 flex max-w-xl items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      {!loading && offers.length > 0 && (
        <section aria-labelledby="offers-heading" className="mx-auto mt-10 max-w-4xl">
          <h2 id="offers-heading" className="sr-only">{t("offers.heading")}</h2>
          <ul className="space-y-3">
            {offers.map((o) => <OfferBanner key={o._id} offer={o} now={now} />)}
          </ul>
        </section>
      )}

      {loading ? (
        <div className="mt-10 grid gap-5 md:grid-cols-3" aria-busy="true">
          {SERVICES.map((s) => <div key={s.id} className="h-96 animate-pulse rounded-2xl bg-line" />)}
        </div>
      ) : !result.error && (
        <ul className="mt-10 grid gap-5 md:grid-cols-3">
          {SERVICES.map(({ id, icon: Icon }) => {
            const price = result.prices[id];
            const offer = price ? bestOffer(offers, id) : null;
            const discount = price ? discountFor(price.amount, offer) : 0;
            const featured = id === "correction";
            return (
              <li key={id} className={`relative flex flex-col rounded-2xl border bg-surface p-6 transition duration-300 hover:-translate-y-1 hover:shadow-lg motion-reduce:transform-none ${featured ? "border-brand shadow-lg shadow-brand/10" : "border-line"}`}>
                {discount > 0 && (
                  <span className="absolute -top-3 right-5 inline-flex items-center gap-1 rounded-full bg-warm px-3 py-1 text-xs font-bold text-[#282333] shadow">
                    <BadgePercent size={14} aria-hidden="true" /> {t("offers.save", { percent: n(offer.percentOff) })}
                  </span>
                )}
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-semibold text-ink">{t(`service.${id}`)}</h2>
                </div>
                {featured && <p className="mt-3 w-fit rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-text">{t("pricing.popular")}</p>}

                <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                  {discount > 0 && (
                    <span className="text-base text-ink-muted line-through">
                      <span className="sr-only">{t("offers.was")} </span>{formatMoney(price.amount, price.currency)}
                    </span>
                  )}
                  <span className="text-3xl font-semibold tabular-nums text-ink">
                    {discount > 0 && <span className="sr-only">{t("offers.now")} </span>}
                    {price ? formatMoney(price.amount - discount, price.currency) : t("pricing.free")}
                  </span>
                  {price && <span className="text-sm text-ink-muted">{t("pricing.perRequest")}</span>}
                </p>
                {discount > 0 && (
                  <p className="mt-1 text-xs font-medium text-brand-text">{t("offers.until", { title: offer.title, date: fmtDate(offer.endsAt, lang) })}</p>
                )}
                {price?.urgentSurcharge > 0 && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                    <Zap size={13} aria-hidden="true" /> {t("pricing.urgent", { amount: formatMoney(price.urgentSurcharge, price.currency) })}
                  </p>
                )}

                <p className="mt-4 text-sm leading-6 text-ink-muted">{price?.description || t(`form.desc.${id}`)}</p>
                <ul className="mt-4 flex-1 space-y-2">
                  {[1, 2, 3].map((i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-ink">
                      <Check size={16} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                      {t(`pricing.${id}.${i}`)}
                    </li>
                  ))}
                </ul>

                <Link
                  to={`/document-studio?service=${id}`}
                  className={`mt-6 rounded-xl px-4 py-2.5 text-center text-sm font-semibold transition ${
                    featured ? "bg-brand text-white hover:bg-brand-hover" : "border border-brand-text text-brand-text hover:bg-brand-soft"
                  }`}
                >
                  {t("pricing.request")}
                  <span className="sr-only">: {t(`service.${id}`)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <ServicePackagesSection />

      <div className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck size={17} className="text-brand-text" aria-hidden="true" /> {t("pricing.payTitle")}</h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">{t("pricing.payGateway")}</p>
          <PaymentMethods className="mt-3" />
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            {t("pricing.refundNote")} <Link to="/refund-policy" className="font-semibold text-brand-text hover:underline">{t("footer.refund")}</Link>
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink"><FileText size={17} className="text-brand-text" aria-hidden="true" /> {t("pricing.templatesTitle")}</h2>
          <p className="mt-2 text-sm leading-6 text-ink-muted">
            {t("pricing.templatesText")}{" "}
            <Link to="/document-templates" className="font-semibold text-brand-text hover:underline">{t("pricing.templatesLink")}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
