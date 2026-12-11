import { useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, GraduationCap, Loader2, MessageCircle, Send } from "lucide-react";
import { api } from "../lib/api";
import { UPCOMING_SERVICES, serviceByKind } from "../lib/services";
import { usePageTitle } from "../lib/usePageTitle";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import Badge from "../components/Badge";

// Services beyond study abroad (Phase 6). /services lists them; /services/:kind describes one.
// They are UPCOMING: nothing can be booked or paid for yet, so each page says what is planned and
// offers a waitlist (POST /api/services/interest). Study abroad is the one service open today.

const inputCls =
  "w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-brand/40";
const labelCls = "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ink-muted";

function ServiceList() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("services.eyebrow")}</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t("services.heading")}</h1>
        <p className="mt-3 leading-7 text-ink-muted">{t("services.intro")}</p>
      </div>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* The service that is open today */}
        <li className="flex flex-col rounded-2xl border border-brand-text/40 bg-brand-soft p-5">
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-white"><GraduationCap size={22} aria-hidden="true" /></span>
            <Badge tone="brand">{t("services.availableNow")}</Badge>
          </div>
          <h2 className="mt-4 text-lg font-semibold text-ink">{t("services.studentsTitle")}</h2>
          <p className="text-xs font-medium text-brand-text">{t("services.studentsWho")}</p>
          <p className="mt-2 flex-1 text-sm leading-6 text-ink-muted">{t("services.studentsText")}</p>
          <Link to="/opportunities" className="mt-4 inline-flex min-h-10 items-center gap-1.5 self-start rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover">
            {t("services.studentsCta")} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </li>

        {UPCOMING_SERVICES.map(({ kind, icon: Icon }) => (
          <li key={kind} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-brand-text"><Icon size={22} aria-hidden="true" /></span>
              <Badge tone="warm"><Clock size={12} aria-hidden="true" /> {t("services.upcoming")}</Badge>
            </div>
            <h2 className="mt-4 text-lg font-semibold text-ink">{t(`services.${kind}.title`)}</h2>
            <p className="text-xs font-medium text-brand-text">{t(`services.${kind}.who`)}</p>
            <p className="mt-2 flex-1 text-sm leading-6 text-ink-muted">{t(`services.${kind}.short`)}</p>
            <Link to={`/services/${kind}`} className="mt-4 inline-flex min-h-10 items-center gap-1.5 self-start rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:border-brand-text hover:text-brand-text">
              {t("services.learnMore")} <ArrowRight size={15} aria-hidden="true" />
              <span className="sr-only">: {t(`services.${kind}.title`)}</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-6 max-w-3xl text-sm text-ink-muted">{t("services.honest")}</p>
    </div>
  );
}

function WaitlistForm({ kind }) {
  const { t, lang } = useLanguage();
  const user = useAuth()?.user; // filled in for signed-in people (the page is public)
  const [form, setForm] = useState({ name: user?.fullName || "", email: user?.email || "", phone: "", country: "", message: "", website: "" });
  const [state, setState] = useState({ sending: false, error: "", doneFor: "" });
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setState({ sending: true, error: "", doneFor: "" });
    try {
      await api("/services/interest", { method: "POST", body: { ...form, service: kind, language: lang } });
      setState({ sending: false, error: "", doneFor: form.email.trim() });
    } catch (err) {
      setState({ sending: false, error: err.message, doneFor: "" });
    }
  }

  if (state.doneFor) {
    return (
      <div role="status" className="mt-5 rounded-xl bg-brand-soft p-5 text-sm text-brand-text">
        <p className="flex items-start gap-2"><CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> {t("services.done", { email: state.doneFor })}</p>
        <Link to="/services" className="mt-3 inline-block font-semibold underline">{t("services.another")}</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="wl-name" className={labelCls}>{t("services.name")}</label>
          <input id="wl-name" value={form.name} onChange={set("name")} required maxLength={100} autoComplete="name" className={inputCls} />
        </div>
        <div>
          <label htmlFor="wl-email" className={labelCls}>{t("services.email")}</label>
          <input id="wl-email" type="email" value={form.email} onChange={set("email")} required maxLength={254} autoComplete="email" className={inputCls} />
        </div>
        <div>
          <label htmlFor="wl-phone" className={labelCls}>{t("services.phone")}</label>
          <input id="wl-phone" type="tel" value={form.phone} onChange={set("phone")} maxLength={30} autoComplete="tel" className={inputCls} />
        </div>
        <div>
          <label htmlFor="wl-country" className={labelCls}>{t("services.country")}</label>
          <input id="wl-country" value={form.country} onChange={set("country")} maxLength={60} autoComplete="country-name" className={inputCls} />
        </div>
      </div>
      <div>
        <label htmlFor="wl-message" className={labelCls}>{t("services.message")}</label>
        <textarea id="wl-message" rows={3} value={form.message} onChange={set("message")} maxLength={1000} className={`${inputCls} resize-y`} />
      </div>
      {/* A trap for spam robots: hidden from people (and screen readers), so only bots fill it in. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden="true">
        <label htmlFor="wl-website">Website</label>
        <input id="wl-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} />
      </div>
      {state.error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-sm text-xs text-ink-muted">
          {t("services.privacyNote")} <Link to="/privacy" className="font-medium text-brand-text hover:underline">{t("footer.privacy")}</Link>
        </p>
        <button type="submit" disabled={state.sending} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
          {state.sending ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
          {state.sending ? t("services.joining") : t("services.join")}
        </button>
      </div>
    </form>
  );
}

function ServiceDetail({ service }) {
  const { t } = useLanguage();
  const { kind, icon: Icon, items } = service;
  const user = useAuth()?.user;
  usePageTitle(t(`services.${kind}.title`));
  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <Link to="/services" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-brand-text hover:underline">
        <ArrowLeft size={15} aria-hidden="true" /> {t("services.back")}
      </Link>

      <div className="mt-4 flex flex-wrap items-start gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-text"><Icon size={28} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <Badge tone="warm"><Clock size={12} aria-hidden="true" /> {t("services.upcoming")}</Badge>
          <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t(`services.${kind}.title`)}</h1>
          <p className="mt-1 text-sm font-medium text-brand-text">{t(`services.${kind}.who`)}</p>
        </div>
      </div>

      <div role="note" className="mt-6 rounded-xl border border-warm bg-warm/30 px-4 py-3 text-sm text-ink">
        <strong>{t("services.notOpen")}</strong> {t("services.notOpenText")}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div>
          <section aria-labelledby="svc-question">
            <h2 id="svc-question" className="text-sm font-semibold uppercase tracking-wide text-ink-muted">{t("services.question")}</h2>
            <p className="mt-2 font-serif text-xl leading-8 text-ink">“{t(`services.${kind}.concern`)}”</p>
          </section>

          <section aria-labelledby="svc-planned" className="mt-8">
            <h2 id="svc-planned" className="text-lg font-semibold text-ink">{t("services.planned")}</h2>
            <ul className="mt-3 space-y-2.5">
              {Array.from({ length: items }, (_, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm leading-6 text-ink">
                  <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                  {t(`services.${kind}.item${i + 1}`)}
                </li>
              ))}
            </ul>
          </section>

          {kind === "academic" && (
            <p className="mt-6 rounded-xl border border-line bg-surface p-4 text-sm text-ink">
              {t("services.academicNow")}{" "}
              <Link to="/opportunities?type=fellowship" className="font-semibold text-brand-text hover:underline">{t("services.academicNowCta")}</Link>
            </p>
          )}

          <section aria-labelledby="svc-help" className="mt-8 rounded-xl border border-line bg-surface p-4">
            <h2 id="svc-help" className="flex items-center gap-2 text-sm font-semibold text-ink"><MessageCircle size={16} aria-hidden="true" /> {t("services.helpNow")}</h2>
            <p className="mt-1 text-sm text-ink-muted">{t("services.helpNowText")}</p>
            <Link to="/contact" className="mt-3 inline-flex min-h-10 items-center rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:border-brand-text hover:text-brand-text">
              {t("services.contact")}
            </Link>
          </section>
        </div>

        <section aria-labelledby="svc-form" className="self-start rounded-2xl border border-line bg-surface p-6">
          <h2 id="svc-form" className="font-sans text-base font-semibold text-ink">{t("services.formTitle")}</h2>
          {/* Starts again when the sign-in finishes loading, so the name and email are filled in. */}
          <WaitlistForm key={`${kind}|${user?.email || ""}`} kind={kind} />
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
