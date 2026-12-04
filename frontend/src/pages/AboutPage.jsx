import { Link } from "react-router";
import { ArrowRight, CheckCircle2, Compass, FileText, Heart, ListChecks, Lock, MessageCircle, ShieldCheck, Users } from "lucide-react";
import { LogoMark } from "../components/Logo";
import Reveal from "../components/Reveal";
import { ABOUT } from "../content/about";
import { useSiteInfo } from "../lib/siteInfo";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";

// The About page: what GLOBENTRA is, what it offers, how listings are kept trustworthy and what it
// stands for. The text lives in content/about.js; who runs it comes from Admin -> Site & contact info.

const OFFER_ICONS = [Compass, MessageCircle, FileText, ListChecks];
const PRINCIPLE_ICONS = [ShieldCheck, Lock, Users];

export default function AboutPage() {
  const { lang } = useLanguage();
  const user = useAuth()?.user;
  const { info } = useSiteInfo();
  const c = ABOUT[lang] || ABOUT.en;

  return (
    <div>
      {/* Mission */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-14 md:grid-cols-[1.4fr_1fr] md:py-20">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{c.eyebrow}</p>
            <h1 className="mt-3 text-balance text-4xl font-semibold text-ink md:text-5xl">{c.heading}</h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-ink-muted">{c.intro}</p>
          </div>
          <div className="hidden justify-center md:flex" aria-hidden="true">
            <span className="flex h-56 w-56 items-center justify-center rounded-full bg-brand-soft">
              <LogoMark className="h-40 w-40" />
            </span>
          </div>
        </div>
      </section>

      {/* What you can do */}
      <section className="mx-auto max-w-6xl px-6 py-14">
        <h2 className="text-2xl font-semibold text-ink md:text-3xl">{c.offerTitle}</h2>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {c.offers.map((offer, i) => {
            const Icon = OFFER_ICONS[i];
            return (
              <li key={offer.to}>
                <Reveal className="h-full">
                  <Link to={offer.to} className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-brand-text hover:shadow-md">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                      <Icon size={20} aria-hidden="true" />
                    </span>
                    <span className="mt-4 font-sans text-base font-semibold text-ink">{offer.title}</span>
                    <span className="mt-2 flex-1 text-sm leading-6 text-ink-muted">{offer.text}</span>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-text">
                      {offer.cta} <ArrowRight size={15} className="transition group-hover:translate-x-0.5" aria-hidden="true" />
                    </span>
                  </Link>
                </Reveal>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Trust */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-6 py-14">
          <h2 className="text-2xl font-semibold text-ink md:text-3xl">{c.checkTitle}</h2>
          <ul className="mt-6 grid gap-3 md:grid-cols-2">
            {c.checks.map((item) => (
              <li key={item} className="flex items-start gap-3 rounded-xl bg-page p-4 text-sm leading-6 text-ink">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Principles */}
      <section className="mx-auto max-w-6xl px-6 py-14">
        <h2 className="text-2xl font-semibold text-ink md:text-3xl">{c.principlesTitle}</h2>
        <ul className="mt-8 grid gap-5 md:grid-cols-3">
          {c.principles.map((p, i) => {
            const Icon = PRINCIPLE_ICONS[i];
            return (
              <li key={p.title} className="rounded-2xl border border-line bg-surface p-6">
                <Icon size={22} className="text-brand-text" aria-hidden="true" />
                <h3 className="mt-3 font-sans text-base font-semibold text-ink">{p.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-muted">{p.text}</p>
              </li>
            );
          })}
        </ul>
        <p className="mt-10 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
          <Heart size={15} className="text-brand-text" aria-hidden="true" />
          {info?.operatorName && <span>{c.runBy.replace("{operator}", info.operatorName)}</span>}
          <span>{c.questions}</span>
          <Link to="/contact" className="font-semibold text-brand-text hover:underline">{c.contact}</Link>
        </p>
      </section>

      {/* Call to action */}
      <section className="mx-auto max-w-6xl px-6 pb-16">
        <div className="flex flex-col items-start justify-between gap-5 rounded-3xl bg-brand px-8 py-10 text-white md:flex-row md:items-center">
          <h2 className="text-2xl font-semibold md:text-3xl">{c.ctaTitle}</h2>
          <div className="flex flex-wrap gap-3">
            <Link to="/opportunities" className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-brand hover:bg-white/90">{c.ctaExplore}</Link>
            {!user && (
              <Link to="/register" className="rounded-full border border-white/70 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10">{c.ctaJoin}</Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
