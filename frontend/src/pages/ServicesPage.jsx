import { useState } from "react";
import { Link, useParams } from "react-router";
import {
  ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, Clock, GraduationCap, HandHeart, Languages, Loader2,
  Mail, MessageCircle, Phone, Send, ShieldAlert, ShieldCheck, Sparkles,
} from "lucide-react";
import { api } from "../lib/api";
import { SERVICES, serviceByKind } from "../lib/services";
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
      <header className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-10">
        <div aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-24 right-32 h-48 w-48 rounded-full bg-white/5" />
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
          {/* Study abroad: the main service, with its own pages */}
          <li className="animate-fade-in flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none">
            <div className="relative flex h-28 items-end bg-linear-to-br from-brand to-[#5B3E96] p-4 text-white">
              <div aria-hidden="true" className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
              <GraduationCap size={40} aria-hidden="true" className="relative" />
              <span className="absolute right-4 top-4 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#5B3E96]">{t("services.mostPopular")}</span>
            </div>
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
            <li key={kind} className="animate-fade-in flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none">
              <div className={`relative flex h-28 items-end bg-linear-to-br p-4 text-white ${tone.banner}`}>
                <div aria-hidden="true" className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/10" />
                <Icon size={40} aria-hidden="true" className="relative" />
              </div>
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

function RequestForm({ kind }) {
  const { t, lang } = useLanguage();
  const user = useAuth()?.user; // filled in for signed-in people (the page is public)
  const [form, setForm] = useState({ name: user?.fullName || "", email: user?.email || "", phone: "", contactBy: "email", country: "", message: "", website: "" });
  const [state, setState] = useState({ sending: false, error: "", done: null });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const needsPhone = form.contactBy !== "email";

  async function submit(e) {
    e.preventDefault();
    setState({ sending: true, error: "", done: null });
    try {
      await api("/services/interest", { method: "POST", body: { ...form, service: kind, language: lang } });
      setState({ sending: false, error: "", done: { email: form.email.trim(), way: form.contactBy } });
    } catch (err) {
      setState({ sending: false, error: err.message, done: null });
    }
  }

  if (state.done) {
    return (
      <div role="status" className="animate-fade-in mt-4 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-soft text-brand-text">
          <CheckCircle2 size={30} aria-hidden="true" />
        </span>
        <p className="mt-3 text-lg font-semibold text-ink">{t("services.doneTitle")}</p>
        <p className="mt-1 text-sm leading-6 text-ink-muted">
          {t("services.done", { way: t(WAYS.find((w) => w.id === state.done.way).way), email: state.done.email })}
        </p>
        <Link to="/services" className="mt-4 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-semibold text-ink hover:border-brand-text hover:text-brand-text">
          {t("services.another")} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
      <div>
        <label htmlFor="sr-message" className={labelCls}>{t("services.message")}</label>
        <textarea id="sr-message" rows={4} value={form.message} onChange={set("message")} required minLength={10} maxLength={1000}
          aria-describedby="sr-message-hint" placeholder={t(`services.${kind}.example`)} className={`${inputCls} resize-y`} />
        <p id="sr-message-hint" className="mt-1 text-xs text-ink-muted">{t("services.messageHint")}</p>
      </div>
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

function ServiceDetail({ service }) {
  const { t } = useLanguage();
  const { kind, icon: Icon, items, ready, tone } = service;
  const user = useAuth()?.user;
  usePageTitle(t(`services.${kind}.title`));
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <Link to="/services" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
        <ArrowLeft size={15} aria-hidden="true" /> {t("services.back")}
      </Link>

      <header className={`relative mt-2 overflow-hidden rounded-3xl bg-linear-to-br p-6 text-white shadow-lg sm:p-10 ${tone.banner}`}>
        <div aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
        <Icon aria-hidden="true" className="absolute -bottom-6 right-6 hidden h-40 w-40 text-white/10 sm:block" />
        <div className="relative max-w-2xl">
          <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest text-white/85">
            <Icon size={16} aria-hidden="true" /> {t(`services.${kind}.who`)}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t(`services.${kind}.title`)}</h1>
          <p className="mt-3 leading-7 text-white/90">{t(`services.${kind}.short`)}</p>
          <Perks className="mt-5" />
          <a href="#ask" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#282333] shadow hover:bg-white/90">
            <Send size={15} aria-hidden="true" /> {t("services.ask")}
          </a>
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

        <section id="ask" aria-labelledby="svc-form" className="scroll-mt-24 self-start rounded-3xl border border-line bg-surface p-5 shadow-lg shadow-brand/5 sm:p-6 lg:sticky lg:top-24">
          <h2 id="svc-form" className="flex items-center gap-2 font-sans text-lg font-semibold text-ink">
            <span aria-hidden="true" className={`flex h-9 w-9 items-center justify-center rounded-xl ${tone.tile}`}><Icon size={18} /></span>
            {t("services.formTitle")}
          </h2>
          <p className="mt-1 text-sm text-ink-muted">{t("services.formIntro")}</p>
          {/* Starts again when the sign-in finishes loading, so the name and email are filled in. */}
          <RequestForm key={`${kind}|${user?.email || ""}`} kind={kind} />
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
