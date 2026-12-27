import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Clock, Globe2, GraduationCap, HandHeart, Languages, Loader2,
  Mail, MessageCircle, PackageCheck, Phone, Search, Send, ShieldAlert, ShieldCheck, SlidersHorizontal, Sparkles, Tag, Video, X,
} from "lucide-react";
import { api } from "../lib/api";
import { setStructuredData } from "../lib/pageMeta";
import ServiceArt from "../assets/illustrations/ServiceArt";
import OptionCard from "../components/services/OptionCard";
import PackageCard from "../components/services/PackageCard";
import ServiceCover from "../components/services/ServiceCover";
import { servicePhoto } from "../lib/placePhotos";
import { ENQUIRY_DETAILS, SERVICES, formatTaka, localOption, localPackage, serviceByKind } from "../lib/services";
import { flagFor } from "../lib/countries";
import { usePageTitle } from "../lib/usePageTitle";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// Services (Phase 6). /services lists them; /services/:kind describes one and has the
// "Ask for free help" form (POST /api/services/interest). The team replies within 2 working days.
// Study abroad is the main service and has its own pages (Explore opportunities etc.).

const inputCls =
  "w-full rounded-xl border border-line bg-page px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/40";
const labelCls = "mb-1.5 block text-sm font-semibold text-ink";
const PERKS = [
  { key: "services.perkFree", icon: HandHeart },
  { key: "services.perkReply", icon: Clock },
  { key: "services.perkLang", icon: Languages },
];

function Perks({ className = "" }) {
  const { t } = useLanguage();
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {PERKS.map(({ key, icon: Icon }) => (
        <li key={key} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold">
          <Icon size={14} aria-hidden="true" /> {t(key)}
        </li>
      ))}
    </ul>
  );
}

// 1 Tell us -> 2 We reply -> 3 You decide. Shared by the list and each service.
function HowItWorks({ id }) {
  const { t, n } = useLanguage();
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-xl font-semibold text-ink">{t("services.howTitle")}</h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <li key={i} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-sm">
            <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">{n(i)}</span>
            <p className="text-sm leading-6 text-ink">{t(`services.step${i}`)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function OurPromise({ id }) {
  const { t } = useLanguage();
  return (
    <section aria-labelledby={id} className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
      <h2 id={id} className="flex items-center gap-2 font-sans text-base font-semibold text-ink">
        <ShieldCheck size={18} className="text-brand-text" aria-hidden="true" /> {t("services.trustTitle")}
      </h2>
      <ul className="mt-3 grid gap-2 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <li key={i} className="flex items-start gap-2 text-sm leading-6 text-ink-muted">
            <CheckCircle2 size={16} className="mt-1 shrink-0 text-brand-text" aria-hidden="true" /> {t(`services.trust${i}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------- /services

function ServiceList() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6 sm:py-12">
      <header className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#3B2D5E] p-6 text-white shadow-lg shadow-brand/20 sm:p-10">
        <div aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-24 right-32 h-48 w-48 rounded-full bg-white/5" />
        {/* A small 3D collage of the services (wide screens) */}
        <div aria-hidden="true" className="absolute right-4 top-1/2 hidden h-56 w-80 -translate-y-1/2 lg:block">
          <ServiceArt kind="travel" className="absolute left-0 top-0 h-36 w-44 animate-float" />
          <ServiceArt kind="medical" className="absolute right-0 top-4 h-32 w-40 animate-float [animation-delay:1.2s]" />
          <ServiceArt kind="study" className="absolute bottom-0 left-20 h-32 w-40 animate-float [animation-delay:0.6s]" />
        </div>
        <div className="relative max-w-2xl">
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-white/80">
            <Sparkles size={15} aria-hidden="true" /> {t("services.eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("services.heading")}</h1>
          <p className="mt-3 leading-7 text-white/90">{t("services.intro")}</p>
          <Perks className="mt-5" />
        </div>
      </header>

      <HowItWorks id="services-how" />

      <section aria-labelledby="services-all">
        <h2 id="services-all" className="text-xl font-semibold text-ink">{t("services.allTitle")}</h2>
        <ul className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {/* Study abroad: has its own pages (opportunities, applications, documents) */}
          <li className="group animate-fade-in flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none">
            <ServiceCover kind="study" banner="from-brand to-[#3B2D5E]">
              <span className="absolute bottom-4 left-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 text-[#282333] shadow"><GraduationCap size={22} aria-hidden="true" /></span>
            </ServiceCover>
            <div className="flex flex-1 flex-col p-5">
              <h3 className="text-lg font-semibold text-ink">{t("services.studentsTitle")}</h3>
              <p className="text-xs font-semibold text-brand-text">{t("services.studentsWho")}</p>
              <p className="mt-2 flex-1 text-sm leading-6 text-ink-muted">{t("services.studentsText")}</p>
              <Link to="/opportunities" className="mt-4 inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
                {t("services.studentsCta")} <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </li>

          {SERVICES.map(({ kind, icon: Icon, tone }) => (
            <li key={kind} className="group animate-fade-in flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none">
              <ServiceCover kind={kind} banner={tone.banner}>
                <span className="absolute bottom-4 left-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white/90 text-[#282333] shadow"><Icon size={22} aria-hidden="true" /></span>
              </ServiceCover>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-lg font-semibold text-ink">{t(`services.${kind}.title`)}</h3>
                <p className="text-xs font-semibold text-brand-text">{t(`services.${kind}.who`)}</p>
                <p className="mt-2 text-sm leading-6 text-ink-muted">{t(`services.${kind}.short`)}</p>
                <ul className="mt-3 flex-1 space-y-1.5" aria-label={t("services.helpWith")}>
                  {[1, 2, 3].map((i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-ink">
                      <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" /> {t(`services.${kind}.item${i}`)}
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link to={`/services/${kind}#ask`} className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
                    {t("services.ask")}<span className="sr-only">: {t(`services.${kind}.title`)}</span>
                  </Link>
                  <Link to={`/services/${kind}`} className="inline-flex min-h-10 items-center justify-center gap-1 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:border-brand-text hover:text-brand-text">
                    {t("services.details")} <ArrowRight size={14} aria-hidden="true" />
                    <span className="sr-only">: {t(`services.${kind}.title`)}</span>
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <OurPromise id="services-promise" />
    </div>
  );
}

// ---------------------------------------------------------------- the request form

const WAYS = [
  { id: "email", icon: Mail, key: "services.byEmail", way: "services.wayEmail" },
  { id: "phone", icon: Phone, key: "services.byPhone", way: "services.wayPhone" },
  { id: "whatsapp", icon: MessageCircle, key: "services.byWhatsapp", way: "services.wayWhatsapp" },
];

// option: the title of the option the person chose ("Ask about this"), or "". onClearOption
// removes it.
// pkg: the service package chosen on the page ({ id, title, price }), or none. onClearPackage
// removes it. The server turns it into a fixed-price quote on the enquiry.
function RequestForm({ kind, option = "", optionLabel = option, onClearOption, pkg = null, onClearPackage }) {
  const { t, lang } = useLanguage();
  const user = useAuth()?.user; // filled in for signed-in people (the page is public)
  const [form, setForm] = useState({ name: user?.fullName || "", email: user?.email || "", phone: "", contactBy: "email", country: "", message: "", website: "" });
  const [details, setDetails] = useState({}); // the service's short questions (ENQUIRY_DETAILS)
  const [state, setState] = useState({ sending: false, error: "", done: null });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const needsPhone = form.contactBy !== "email";
  const detailKeys = ENQUIRY_DETAILS[kind] || [];

  async function submit(e) {
    e.preventDefault();
    setState({ sending: true, error: "", done: null });
    try {
      const answers = Object.fromEntries(Object.entries(details).map(([k, v]) => [k, v.trim()]).filter(([k, v]) => v && detailKeys.includes(k)));
      const result = await api("/services/interest", {
        method: "POST",
        body: { ...form, option, service: kind, language: lang, ...(Object.keys(answers).length ? { details: answers } : {}), ...(pkg?.id ? { package: pkg.id } : {}) },
      });
      setState({ sending: false, error: "", done: { email: form.email.trim(), way: form.contactBy, reference: result?.reference || "", added: Boolean(result?.added), signedIn: Boolean(result?.signedIn), packaged: Boolean(result?.packaged) } });
    } catch (err) {
      setState({ sending: false, error: err.message, done: null });
    }
  }

  if (state.done) {
    const { reference, added, signedIn, packaged } = state.done;
    return (
      <div role="status" className="animate-fade-in mt-4 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-text">
          <CheckCircle2 size={30} aria-hidden="true" />
        </span>
        <p className="mt-3 text-lg font-semibold text-ink">{added && reference ? t("services.doneAddedTitle", { reference }) : t("services.doneTitle")}</p>
        <p className="mt-1 text-sm leading-6 text-ink-muted">
          {added ? t("services.doneAdded") : t("services.done", { way: t(WAYS.find((w) => w.id === state.done.way).way), email: state.done.email })}
        </p>
        {reference && !added && (
          <p className="mt-3 rounded-xl bg-brand-soft px-3 py-2 text-sm font-medium text-brand-text">{t("services.doneRef", { reference })}</p>
        )}
        {packaged && (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-brand/30 px-3 py-2 text-left text-sm text-ink">
            <PackageCheck size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-text" />
            {signedIn ? t("services.donePackage") : t("services.donePackageVisitor", { email: state.done.email })}
          </p>
        )}
        {reference && !signedIn && <p className="mt-3 text-xs leading-5 text-ink-muted">{t("services.followVisitor", { email: state.done.email })}</p>}
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {reference && signedIn && (
            <Link to={`/enquiries/${reference}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
              {t("services.followMine")} <ArrowRight size={14} aria-hidden="true" />
            </Link>
          )}
          <Link to="/services" className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:border-brand-text hover:text-brand-text">
            {t("services.another")} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
      {option && (
        <p className="animate-fade-in flex items-start gap-2 rounded-xl border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-ink">
          <Tag size={15} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
          <span className="min-w-0 flex-1">{t("services.aboutOption", { option: optionLabel })}</span>
          <button type="button" onClick={onClearOption} aria-label={t("services.removeOption", { option: optionLabel })}
            className="-m-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-white/60 hover:text-ink">
            <X size={14} aria-hidden="true" />
          </button>
        </p>
      )}
      {pkg?.id && (
        <div className="animate-fade-in rounded-xl border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-ink">
          <p className="flex items-start gap-2">
            <PackageCheck size={15} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
            <span className="min-w-0 flex-1">{t("services.packageOnForm", { title: pkg.title, price: formatTaka(lang, pkg.price) })}</span>
            <button type="button" onClick={onClearPackage} aria-label={t("services.removePackage", { title: pkg.title })}
              className="-m-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-white/60 hover:text-ink">
              <X size={14} aria-hidden="true" />
            </button>
          </p>
          {!user && <p className="mt-1 pl-6 text-xs text-ink-muted">{t("services.packageVisitor")}</p>}
        </div>
      )}
      <div>
        <label htmlFor="sr-message" className={labelCls}>{t("services.message")}</label>
        <textarea id="sr-message" rows={4} value={form.message} onChange={set("message")} required minLength={10} maxLength={1000}
          aria-describedby="sr-message-hint" placeholder={t(`services.${kind}.example`)} className={`${inputCls} resize-y`} />
        <p id="sr-message-hint" className="mt-1 text-xs text-ink-muted">{t("services.messageHint")}</p>
      </div>
      {detailKeys.length > 0 && (
        <fieldset className="rounded-xl border border-line p-3">
          <legend className="px-1 text-sm font-semibold text-ink">{t("services.detailsTitle")}</legend>
          <p className="text-xs text-ink-muted">{t("services.detailsHint")}</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {detailKeys.map((key) => (
              <div key={key} className="min-w-0">
                <label htmlFor={`sr-detail-${key}`} className={labelCls}>{t(`services.detail.${key}`)}</label>
                <input id={`sr-detail-${key}`} value={details[key] || ""} onChange={(e) => setDetails((d) => ({ ...d, [key]: e.target.value }))}
                  maxLength={100} placeholder={t(`services.detailEx.${kind}.${key}`)} className={inputCls} />
              </div>
            ))}
          </div>
        </fieldset>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <div className="min-w-0">
          <label htmlFor="sr-name" className={labelCls}>{t("services.name")}</label>
          <input id="sr-name" value={form.name} onChange={set("name")} required maxLength={100} autoComplete="name" className={inputCls} />
        </div>
        <div className="min-w-0">
          <label htmlFor="sr-email" className={labelCls}>{t("services.email")}</label>
          <input id="sr-email" type="email" value={form.email} onChange={set("email")} required maxLength={254} autoComplete="email" className={inputCls} />
        </div>
      </div>
      <fieldset>
        <legend className={labelCls}>{t("services.contactBy")}</legend>
        <div className="grid grid-cols-3 gap-2">
          {WAYS.map(({ id, icon: Icon, key }) => (
            <label key={id} className={`flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-center text-xs font-semibold transition has-focus-visible:ring-2 has-focus-visible:ring-brand/40 ${form.contactBy === id ? "border-brand bg-brand-soft text-brand-text" : "border-line text-ink hover:border-brand-text"}`}>
              <input type="radio" name="sr-contact" value={id} checked={form.contactBy === id} onChange={set("contactBy")} className="sr-only" />
              <Icon size={18} aria-hidden="true" /> {t(key)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
        <div className="min-w-0">
          <label htmlFor="sr-phone" className={labelCls}>
            {t("services.phone")} {!needsPhone && <span className="font-normal text-ink-muted">{t("services.optional")}</span>}
          </label>
          <input id="sr-phone" type="tel" value={form.phone} onChange={set("phone")} required={needsPhone} maxLength={30} autoComplete="tel" placeholder="+880 1XXX-XXXXXX" className={inputCls} />
        </div>
        <div className="min-w-0">
          <label htmlFor="sr-country" className={labelCls}>
            {t("services.country")} <span className="font-normal text-ink-muted">{t("services.optional")}</span>
          </label>
          <input id="sr-country" value={form.country} onChange={set("country")} maxLength={60} autoComplete="country-name" className={inputCls} />
        </div>
      </div>
      {/* A trap for spam robots: hidden from people (and screen readers), so only bots fill it in. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="sr-website">Website</label>
        <input id="sr-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
      </div>
      {state.error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      <button type="submit" disabled={state.sending} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
        {state.sending ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
        {state.sending ? t("services.sending") : t("services.send")}
      </button>
      <p className="text-xs leading-5 text-ink-muted">
        {t("services.privacyNote")} <Link to="/privacy" className="font-medium text-brand-text hover:underline">{t("footer.privacy")}</Link>
      </p>
    </form>
  );
}

// ---------------------------------------------------------------- /services/:kind

// "Tick what you already have": only on this screen, nothing is saved.
function ReadyChecklist({ kind, count }) {
  const { t, n } = useLanguage();
  const [done, setDone] = useState(() => new Set());
  const toggle = (i) => setDone((d) => { const next = new Set(d); if (next.has(i)) next.delete(i); else next.add(i); return next; });
  return (
    <section aria-labelledby="svc-ready" className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="svc-ready" className="text-xl font-semibold text-ink">{t("services.readyTitle")}</h2>
        <p className="text-xs font-semibold text-brand-text" aria-live="polite">{t("services.readyCount", { done: n(done.size), total: n(count) })}</p>
      </div>
      <p className="mt-1 text-sm text-ink-muted">{t("services.readyIntro")}</p>
      <div aria-hidden="true" className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${(done.size / count) * 100}%` }} />
      </div>
      <ul className="mt-4 space-y-2">
        {Array.from({ length: count }, (_, idx) => {
          const i = idx + 1;
          return (
            <li key={i}>
              <label className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${done.has(i) ? "border-brand/40 bg-brand-soft text-ink" : "border-line text-ink hover:border-brand-text"}`}>
                <input type="checkbox" checked={done.has(i)} onChange={() => toggle(i)} className="mt-0.5 h-4 w-4 shrink-0 accent-brand" />
                <span className={done.has(i) ? "line-through decoration-brand/50" : ""}>{t(`services.${kind}.ready${i}`)}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Faq({ kind }) {
  const { t } = useLanguage();
  const items = [
    [t("services.faqFreeQ"), t("services.faqFreeA")],
    [t("services.faqReplyQ"), t("services.faqReplyA")],
    [t(`services.${kind}.faqQ`), t(`services.${kind}.faqA`)],
  ];
  return (
    <section aria-labelledby="svc-faq">
      <h2 id="svc-faq" className="text-xl font-semibold text-ink">{t("services.faqTitle")}</h2>
      <div className="mt-4 space-y-2">
        {items.map(([q, a]) => (
          <details key={q} className="group rounded-2xl border border-line bg-surface shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {q} <ChevronDown size={16} className="shrink-0 text-ink-muted transition group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="px-4 pb-4 text-sm leading-6 text-ink-muted">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

// schema.org "Service" for a service page: GLOBENTRA offers it to people in Bangladesh, in
// English and Bangla, and each option is an offer with its estimated price range in taka
// (options without a cost are listed without a price).
function serviceStructuredData({ kind, options, t, lang }) {
  const origin = window.location.origin;
  const offers = options.map((raw) => {
    const o = localOption(raw, lang);
    const offer = { "@type": "Offer", name: o.title, description: o.summary, priceCurrency: "BDT" };
    if (o.costFrom === 0 && !o.costTo) offer.price = 0;
    else if (o.costFrom != null || o.costTo != null) {
      offer.priceSpecification = {
        "@type": "PriceSpecification", priceCurrency: "BDT",
        ...(o.costFrom != null ? { minPrice: o.costFrom } : {}),
        ...(o.costTo != null ? { maxPrice: o.costTo } : {}),
      };
    }
    if (o.country) offer.areaServed = { "@type": "Country", name: o.country };
    return offer;
  });
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: t(`services.${kind}.title`),
    description: t(`meta.services.${kind}`),
    url: `${origin}/services/${kind}`,
    provider: { "@type": "Organization", name: "GLOBENTRA", url: `${origin}/` },
    areaServed: { "@type": "Country", name: "Bangladesh" },
    availableLanguage: ["en", "bn"],
    ...(offers.length ? { hasOfferCatalog: { "@type": "OfferCatalog", name: t("services.optionsTitle"), itemListElement: offers } } : {}),
  };
}

// The service's options, like listings (GET /api/services/options): a country filter, then cards
// with what's included, an estimated cost and how long it takes. "Ask about this" fills in the form.
// Shown only when there are options; if they can't load, the form below still works.
function ServiceOptions({ service, onAsk }) {
  const { t, lang, n, country: countryName } = useLanguage();
  const { kind } = service;
  const [result, setResult] = useState({ kind: "", options: [], error: false });
  // The country filter lives in the address (?country=India), so the homepage can link to it
  // and a shared link opens the same list. The other filters are only on this page.
  const [params, setParams] = useSearchParams();
  const place = params.get("country") || "";
  const setPlace = (c) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (c) next.set("country", c); else next.delete("country");
    return next;
  }, { replace: true, preventScrollReset: true });
  const [query, setQuery] = useState("");
  const [budget, setBudget] = useState("");
  const [sort, setSort] = useState("");

  useEffect(() => {
    let ignore = false;
    api(`/services/options?service=${kind}`)
      .then((d) => { if (!ignore) setResult({ kind, options: d.options || [], error: false }); })
      .catch(() => { if (!ignore) setResult({ kind, options: [], error: true }); });
    return () => { ignore = true; };
  }, [kind]);

  // For search engines: this page describes a service, with its options and estimated prices.
  // Written once the options have loaded (or failed: then without them); removed on leaving.
  const loaded = result.kind === kind ? result.options : null;
  useEffect(() => {
    if (!loaded) return undefined;
    setStructuredData("ld-service", serviceStructuredData({ kind, options: loaded, t, lang }));
    return () => setStructuredData("ld-service", null);
  }, [kind, loaded, t, lang]);

  // ?option=<id> (from a country page): that option is chosen once the list is here.
  const wanted = params.get("option");
  useEffect(() => {
    if (!loaded || !wanted) return;
    const o = loaded.find((x) => x._id === wanted);
    setParams((p) => { const next = new URLSearchParams(p); next.delete("option"); return next; }, { replace: true, preventScrollReset: true });
    if (o) onAsk(localOption(o, lang));
  }, [loaded, wanted, lang, onAsk, setParams]);

  const loading = result.kind !== kind;
  if (loading) {
    return (
      <div role="status" aria-label={t("services.optionsLoading")} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {[0, 1].map((i) => <div key={i} className="h-64 animate-pulse rounded-2xl bg-line/50" />)}
      </div>
    );
  }
  if (result.error) return <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-ink-muted">{t("services.optionsError")}</p>;
  if (!result.options.length) return null;

  // Countries with how many options each, most first.
  const perCountry = new Map();
  for (const o of result.options) if (o.country) perCountry.set(o.country, (perCountry.get(o.country) || 0) + 1);
  const countries = [...perCountry.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c);
  // A country from a link that has no options here is ignored, not an empty page.
  const activePlace = perCountry.has(place) ? place : "";

  const local = result.options.map((o) => localOption(o, lang));
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (o) => {
    if (activePlace && o.country !== activePlace) return false;
    if (budget && !inBudget(o, budget)) return false;
    if (!words.length) return true;
    const text = [o.title, o.enTitle, o.summary, o.city, o.country, o.country && countryName(o.country), ...(o.includes || [])].join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  };
  const shown = local.filter(matches);
  if (sort) shown.sort((a, b) => priceOrder(a, sort) - priceOrder(b, sort));
  const filtering = Boolean(activePlace || budget || words.length || sort);
  const clearAll = () => { setPlace(""); setQuery(""); setBudget(""); setSort(""); };
  const chip = (active) => `inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-text ${active ? "border-brand bg-brand text-white shadow-sm" : "border-line bg-surface text-ink hover:border-brand-text"}`;
  const showTools = result.options.length > 3;

  return (
    <section aria-labelledby="svc-options">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="svc-options" className="text-xl font-semibold text-ink">{t("services.optionsTitle")}</h2>
          <p className="mt-1 text-sm text-ink-muted">{t("services.optionsIntro")}</p>
        </div>
        <p aria-live="polite" className="text-xs font-semibold text-brand-text">
          {filtering
            ? t("services.optionsShowing", { shown: n(shown.length), total: n(result.options.length) })
            : t(shown.length === 1 ? "services.optionsCountOne" : "services.optionsCount", { count: n(shown.length) })}
        </p>
      </div>

      {(showTools || countries.length > 1) && (
        <div className="mt-4 space-y-3 rounded-2xl border border-line bg-surface p-3 shadow-sm sm:p-4">
          {showTools && (
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">{t("services.searchOptions")}</span>
              <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder={t("services.searchOptionsHint")}
                className="h-11 w-full rounded-full border border-line bg-page pl-9 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-brand-text/30" />
            </label>
            <label className="relative flex items-center sm:w-52">
              <span className="sr-only">{t("services.sortLabel")}</span>
              <SlidersHorizontal size={15} aria-hidden="true" className="pointer-events-none absolute left-3 text-ink-muted" />
              <select value={sort} onChange={(e) => setSort(e.target.value)}
                className="h-11 w-full appearance-none rounded-full border border-line bg-page pl-9 pr-8 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-brand-text/30">
                <option value="">{t("services.sortPopular")}</option>
                <option value="low">{t("services.sortLow")}</option>
                <option value="high">{t("services.sortHigh")}</option>
              </select>
              <ChevronDown size={15} aria-hidden="true" className="pointer-events-none absolute right-3 text-ink-muted" />
            </label>
          </div>
          )}

          {countries.length > 1 && (
            <div role="group" aria-label={t("services.filterCountry")} className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 pr-12 [mask-image:linear-gradient(to_right,#000_80%,transparent)] sm:-mx-4 sm:flex-wrap sm:px-4 sm:[mask-image:none]">
              <button type="button" aria-pressed={!activePlace} onClick={() => setPlace("")} className={chip(!activePlace)}>
                <Globe2 size={13} aria-hidden="true" /> {t("services.allCountries")}
              </button>
              {countries.map((c) => (
                <button key={c} type="button" aria-pressed={activePlace === c} onClick={() => setPlace(activePlace === c ? "" : c)} className={chip(activePlace === c)}>
                  <span aria-hidden="true">{flagFor(c)}</span> {countryName(c)}
                  <span className={`rounded-full px-1.5 text-[11px] ${activePlace === c ? "bg-white/20" : "bg-brand-soft text-brand-text"}`}>{n(perCountry.get(c))}</span>
                </button>
              ))}
            </div>
          )}

          {showTools && (
          <div role="group" aria-label={t("services.filterBudget")} className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 pr-12 [mask-image:linear-gradient(to_right,#000_80%,transparent)] sm:-mx-4 sm:flex-wrap sm:px-4 sm:[mask-image:none]">
            {BUDGETS.map((b) => (
              <button key={b || "any"} type="button" aria-pressed={budget === b} onClick={() => setBudget(b)} className={chip(budget === b)}>
                {t(`services.budget.${b || "any"}`)}
              </button>
            ))}
          </div>
          )}

          {filtering && (
            <button type="button" onClick={clearAll} className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-brand-text hover:underline">
              <X size={13} aria-hidden="true" /> {t("services.clearFilters")}
            </button>
          )}
        </div>
      )}

      {shown.length === 0 && (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-surface p-6 text-center">
          <p className="text-sm font-semibold text-ink">{t("services.noMatchTitle")}</p>
          <p className="mt-1 text-sm text-ink-muted">{t("services.noMatchText")}</p>
          <button type="button" onClick={clearAll} className="mt-3 inline-flex min-h-10 items-center rounded-full border border-line px-4 text-sm font-semibold text-ink hover:border-brand-text">
            {t("services.clearFilters")}
          </button>
        </div>
      )}
      <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {shown.map((o) => <OptionCard key={o._id} option={o} onAsk={onAsk} />)}
      </ul>
    </section>
  );
}

// Budget filters, by the lowest estimated cost. Options priced "Ask us" only show under "Any".
const BUDGETS = ["", "free", "low", "mid", "high"];
// The service's packages (one fixed price for a set of help). Choosing one puts it on the form;
// ?package=<id> (from the Pricing page) chooses it once the list is here. Nothing is shown when
// the service has no published package, or the list could not load (asking stays possible).
function ServicePackages({ kind, chosenId, onChoose }) {
  const { t, lang } = useLanguage();
  const [result, setResult] = useState({ kind: "", packages: [] });
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    let ignore = false;
    api(`/services/packages?service=${kind}`)
      .then((d) => { if (!ignore) setResult({ kind, packages: d.packages || [] }); })
      .catch(() => { if (!ignore) setResult({ kind, packages: [] }); });
    return () => { ignore = true; };
  }, [kind]);
  const loaded = result.kind === kind ? result.packages : null;
  const wanted = params.get("package");
  useEffect(() => {
    if (!loaded || !wanted) return;
    const p = loaded.find((x) => x._id === wanted);
    setParams((prev) => { const next = new URLSearchParams(prev); next.delete("package"); return next; }, { replace: true, preventScrollReset: true });
    if (p) onChoose(localPackage(p, lang), { keep: true }); // from a link: always chosen, never toggled off
  }, [loaded, wanted, lang, onChoose, setParams]);
  if (!loaded?.length) return null;
  return (
    <section aria-labelledby="svc-packages">
      <h2 id="svc-packages" className="text-xl font-semibold text-ink">{t("services.packagesTitle")}</h2>
      <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-muted">{t("services.packagesIntro")}</p>
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {loaded.map((p) => (
          <PackageCard key={p._id} pkg={localPackage(p, lang)} chosen={p._id === chosenId} onChoose={onChoose} />
        ))}
      </div>
    </section>
  );
}

function inBudget(o, budget) {
  const cost = o.costFrom ?? o.costTo;
  if (cost == null) return false;
  if (budget === "free") return cost === 0;
  if (budget === "low") return cost > 0 && cost < 100000;
  if (budget === "mid") return cost >= 100000 && cost < 500000;
  return cost >= 500000;
}
// Sorting by price: options without a price go last either way.
function priceOrder(o, sort) {
  const cost = o.costFrom ?? o.costTo;
  if (cost == null) return Number.MAX_SAFE_INTEGER;
  return sort === "low" ? cost : -cost;
}


function ServiceDetail({ service }) {
  const { t } = useLanguage();
  const { kind, icon: Icon, items, ready, tone } = service;
  const user = useAuth()?.user;
  usePageTitle(t(`services.${kind}.title`));
  // The option the person asked about: shown on the form and sent with the request.
  const [option, setOption] = useState({ kind, title: "", label: "" });
  const chosen = option.kind === kind ? option : { title: "", label: "" };
  // The short wait before the message box gets focus (after the scroll). Cancelled when the page
  // closes, and skipped if the person has already moved on to another field.
  const focusTimer = useRef(null);
  useEffect(() => () => clearTimeout(focusTimer.current), []);
  // The package chosen on the page, if any (sent with the request as its id).
  const [pkg, setPkg] = useState({ kind, id: "", title: "", price: 0 });
  const chosenPkg = pkg.kind === kind && pkg.id ? pkg : null;
  // p: the package in the reader's language. Choosing the chosen one again removes it (not when
  // it comes from a link: keep).
  function choosePackage(p, { keep = false } = {}) {
    if (pkg.kind === kind && pkg.id === p._id) {
      if (!keep) setPkg({ kind, id: "", title: "", price: 0 });
      return;
    }
    setPkg({ kind, id: p._id, title: p.title, price: p.price });
    goToForm();
  }
  // o: the option in the reader's language; the request names it in English for the admin.
  function askAbout(o) {
    setOption({ kind, title: o.enTitle, label: o.title });
    goToForm();
  }
  // Brings the form into view and puts the cursor in the message box.
  function goToForm() {
    const panel = document.getElementById("ask");
    if (!panel) return;
    const behavior = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ? "auto" : "smooth";
    // On wide screens the form stays beside the options (sticky): only its own scroll goes back to
    // the top, so the page does not jump away from the option just chosen. On phones the page
    // scrolls down to the form.
    const beside = window.getComputedStyle(panel).position === "sticky";
    if (beside) panel.scrollTo?.({ top: 0, behavior });
    else panel.scrollIntoView({ behavior, block: "start" });
    const clicked = document.activeElement;
    clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => {
      const now = document.activeElement;
      if (now !== clicked && now !== document.body) return; // they are already typing somewhere else
      document.getElementById("sr-message")?.focus({ preventScroll: true });
    }, beside ? 150 : 450);
  }
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link to="/services" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
        <ArrowLeft size={15} aria-hidden="true" /> {t("services.back")}
      </Link>

      <header className={`relative mt-2 overflow-hidden rounded-3xl bg-linear-to-br p-6 text-white shadow-lg sm:p-10 ${tone.banner}`}>
        {servicePhoto(kind) && (
          <>
            {/* Decorative photo of the service; the colour layer keeps the white text readable */}
            <img src={servicePhoto(kind).src} alt="" width={1200} height={675} decoding="async"
              className="absolute inset-0 h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />
            <div aria-hidden="true" className={`absolute inset-0 bg-linear-to-br ${tone.banner} opacity-90 md:opacity-100 md:[mask-image:linear-gradient(to_right,#000_45%,rgba(0,0,0,0.35)_100%)]`} />
          </>
        )}
        <div className="relative max-w-2xl md:max-w-[55%]">
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-white/85">
            <Icon size={16} aria-hidden="true" /> {t(`services.${kind}.who`)}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t(`services.${kind}.title`)}</h1>
          <p className="mt-3 leading-7 text-white/90">{t(`services.${kind}.short`)}</p>
          <Perks className="mt-5" />
          <a href="#ask" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#282333] shadow hover:bg-white/90">
            <Send size={15} aria-hidden="true" /> {t("services.ask")}
          </a>
          {/* Or talk to an advisor: the consultation page opens with this service chosen. */}
          <Link to={`/consultations?service=${kind}`} className="ml-2 mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/60 px-5 text-sm font-semibold text-white hover:bg-white/10">
            <Video size={15} aria-hidden="true" /> {t("services.talk")}
          </Link>
        </div>
      </header>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="svc-question" className="rounded-2xl border-l-4 border-l-brand bg-brand-soft p-5">
            <h2 id="svc-question" className="text-xs font-semibold uppercase tracking-wide text-brand-text">{t("services.question")}</h2>
            <p className="mt-2 font-serif text-xl leading-8 text-ink">“{t(`services.${kind}.concern`)}”</p>
          </section>

          <section aria-labelledby="svc-help">
            <h2 id="svc-help" className="text-xl font-semibold text-ink">{t("services.helpWith")}</h2>
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {Array.from({ length: items }, (_, i) => (
                <li key={i} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-sm leading-6 text-ink shadow-sm">
                  <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone.tile}`}>
                    <CheckCircle2 size={17} />
                  </span>
                  {t(`services.${kind}.item${i + 1}`)}
                </li>
              ))}
            </ul>
            {kind === "academic" && (
              <p className="mt-3 rounded-2xl border border-line bg-surface p-4 text-sm text-ink">
                {t("services.academicNow")}{" "}
                <Link to="/opportunities?type=fellowship" className="font-semibold text-brand-text hover:underline">{t("services.academicNowCta")}</Link>
              </p>
            )}
          </section>

          <ServiceOptions service={service} onAsk={askAbout} />
          <ServicePackages kind={kind} chosenId={chosenPkg?.id || ""} onChoose={choosePackage} />
          <HowItWorks id="svc-how" />
          <ReadyChecklist kind={kind} count={ready} />

          <section aria-labelledby="svc-safety" className="rounded-2xl border border-warm bg-warm/25 p-5">
            <h2 id="svc-safety" className="flex items-center gap-2 font-sans text-base font-semibold text-ink">
              <ShieldAlert size={18} aria-hidden="true" /> {t("services.safetyTitle")}
            </h2>
            <p className="mt-2 text-sm leading-6 text-ink">{t(`services.${kind}.safety`)}</p>
          </section>

          <Faq kind={kind} />
          <OurPromise id="svc-promise" />
        </div>

        <section id="ask" aria-labelledby="svc-form" className="scroll-mt-24 self-start rounded-3xl border border-line bg-surface p-5 shadow-lg shadow-brand/5 [scrollbar-width:thin] sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          <h2 id="svc-form" className="flex items-center gap-2 font-sans text-lg font-semibold text-ink">
            <span aria-hidden="true" className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone.tile}`}><Icon size={18} /></span>
            {t("services.formTitle")}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">{t("services.formIntro")}</p>
          {/* Starts again when the sign-in finishes loading, so the name and email are filled in. */}
          <RequestForm key={`${kind}|${user?.email || ""}`} kind={kind} option={chosen.title} optionLabel={chosen.label} onClearOption={() => setOption({ kind, title: "", label: "" })}
            pkg={chosenPkg} onClearPackage={() => setPkg({ kind, id: "", title: "", price: 0 })} />
        </section>
      </div>
    </div>
  );
}

export default function ServicesPage() {
  const { kind } = useParams();
  const { t } = useLanguage();
  if (!kind) return <ServiceList />;
  const service = serviceByKind(kind);
  if (!service) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16 text-center">
        <h1 className="text-2xl font-semibold text-ink">{t("services.notFound")}</h1>
        <Link to="/services" className="mt-4 inline-block font-semibold text-brand-text hover:underline">{t("services.back")}</Link>
      </div>
    );
  }
  return <ServiceDetail service={service} />;
}
