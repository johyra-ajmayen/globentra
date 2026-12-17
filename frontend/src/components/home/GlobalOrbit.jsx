import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  GraduationCap, BookOpen, Library, Microscope, Briefcase, ArrowLeftRight,
  ArrowRight, Sparkles,
} from "lucide-react";
import { flagFor } from "../../lib/countries";
import { useLanguage } from "../../context/LanguageContext";

// "The Global Opportunity Orbit" — GLOBENTRA's signature interactive centerpiece.
// A CSS/SVG globe with opportunity cards orbiting at different speeds, glowing
// routes, country markers and floating academic symbols. Pure CSS transforms +
// inline SVG; no animation libraries. Under prefers-reduced-motion the orbit is
// replaced by a compact globe with a static card grid.

// Each card links to the EXISTING explorer using filters the page already
// supports (category for stored categories, degree for level shortcuts). "label" is a translation key.
const CARDS = [
  { label: "orbit.scholarships", icon: GraduationCap, to: "/opportunities?category=scholarships", tint: "bg-brand-soft text-brand-text", T: "38s", delay: "0s" },
  { label: "orbit.undergraduate", icon: BookOpen, to: "/opportunities?degree=bachelor", tint: "bg-warm/30 text-[#282333] dark:bg-warm/20 dark:text-warm", T: "46s", delay: "-8s" },
  { label: "orbit.masters", icon: Library, to: "/opportunities?degree=master", tint: "bg-lavender/20 text-brand-text", T: "54s", delay: "-16s" },
  { label: "orbit.phd", icon: Microscope, to: "/opportunities?degree=phd", tint: "bg-brand-soft text-brand-text", T: "42s", delay: "-24s" },
  { label: "orbit.internships", icon: Briefcase, to: "/opportunities?category=fellowships-internships", tint: "bg-warm/30 text-[#282333] dark:bg-warm/20 dark:text-warm", T: "50s", delay: "-32s" },
  { label: "orbit.exchange", icon: ArrowLeftRight, to: "/opportunities?category=exchange-programs", tint: "bg-lavender/20 text-brand-text", T: "58s", delay: "-40s" },
];

const MARKERS = [
  { country: "United Kingdom", x: "16%", y: "24%" },
  { country: "Germany", x: "76%", y: "30%" },
  { country: "Canada", x: "22%", y: "70%" },
  { country: "Japan", x: "80%", y: "66%" },
];

const STARS = [
  { x: "8%", y: "12%", d: "0s" }, { x: "88%", y: "16%", d: "0.6s" },
  { x: "12%", y: "82%", d: "1.1s" }, { x: "84%", y: "86%", d: "1.6s" },
  { x: "50%", y: "6%", d: "2.1s" }, { x: "50%", y: "92%", d: "0.9s" },
];

// Uses the shared .animate-orbit keyframe; `animated=false` freezes it (reduced motion).
function Globe({ animated = true, className = "" }) {
  const spin = animated ? { animation: "orbit 90s linear infinite" } : undefined;
  const ring = animated ? { animation: "orbit 140s linear infinite reverse" } : undefined;
  return (
    <svg viewBox="0 0 400 400" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id="globeGrad" cx="0.35" cy="0.3" r="0.85">
          <stop offset="0" className="text-lavender" stopColor="currentColor" />
          <stop offset="1" className="text-brand" stopColor="currentColor" />
        </radialGradient>
        <radialGradient id="globeGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.6" className="text-brand" stopColor="currentColor" stopOpacity="0.35" />
          <stop offset="1" className="text-brand" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* soft outer glow */}
      <circle cx="200" cy="200" r="190" fill="url(#globeGlow)" />

      {/* rotating outer dashed ring */}
      <circle cx="200" cy="200" r="176" fill="none" strokeWidth="2" strokeDasharray="2 12" className="stroke-lavender/70" style={ring} />

      {/* the globe body */}
      <circle cx="200" cy="200" r="150" fill="url(#globeGrad)" className="stroke-brand-text/40" strokeWidth="2" />

      {/* meridians (slow spin) */}
      <g style={spin} fill="none" className="stroke-white/40" strokeWidth="2">
        <ellipse cx="200" cy="200" rx="60" ry="150" />
        <ellipse cx="200" cy="200" rx="110" ry="150" />
        <path d="M200 50 V350" />
      </g>
      {/* parallels (static) */}
      <g fill="none" className="stroke-white/30" strokeWidth="2">
        <path d="M60 200 H340" />
        <path d="M80 130 H320" />
        <path d="M80 270 H320" />
      </g>

      {/* a couple of glowing connection dots on the globe */}
      <circle cx="150" cy="238" r="6" className="fill-warm" />
      <circle cx="262" cy="150" r="5" className="fill-white/80" />
    </svg>
  );
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

export default function GlobalOrbit() {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(null); // active country marker
  const { t, country } = useLanguage();

  return (
    <section className="relative overflow-hidden border-y border-line bg-page py-16 md:py-24">
      {/* ambient glow */}
      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-24 h-96 w-96 -translate-x-1/2 rounded-full bg-lavender/10 blur-3xl" />

      <div className="relative mx-auto max-w-6xl px-6 text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("orbit.eyebrow")}</p>
        <h2 className="mt-3 text-balance text-3xl font-semibold text-ink md:text-5xl">{t("orbit.heading")}</h2>
        <p className="mx-auto mt-4 max-w-xl leading-7 text-ink-muted">
          {t("orbit.text")}
        </p>
        <div className="mt-6 flex justify-center">
          <Link to="/opportunities" className="inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-hover">
            {t("orbit.button")} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Stage */}
      <div className="relative mx-auto mt-8 aspect-square w-[min(92vw,640px)]">

        {/* Stars / particles (decorative) */}
        {STARS.map((s, i) => (
          <span
            key={i}
            aria-hidden="true"
            style={{ left: s.x, top: s.y, animationDelay: s.d }}
            className="animate-twinkle absolute h-1.5 w-1.5 rounded-full bg-brand-text/50"
          />
        ))}

        {/* ORBIT (desktop, motion allowed) */}
        {!reduced && (
          <div className="absolute inset-0 hidden md:block">
            <Globe className="absolute left-1/2 top-1/2 h-[62%] w-[62%] -translate-x-1/2 -translate-y-1/2 drop-shadow-xl" />

            {CARDS.map((c) => (
              <div
                key={c.label}
                className="orbit-layer absolute inset-0"
                style={{ animation: `orbit-spin ${c.T} linear infinite`, animationDelay: c.delay }}
              >
                <div className="absolute left-1/2 top-1/2" style={{ transform: "translate(-50%, -50%) translateX(clamp(150px, 21vw, 225px))" }}>
                  <Link
                    to={c.to}
                    className="orbit-card block w-40 rounded-2xl border border-line bg-surface p-3 text-left shadow-lg"
                    style={{ animation: `orbit-spin-rev ${c.T} linear infinite`, animationDelay: c.delay }}
                  >
                    <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${c.tint}`}>
                      <c.icon size={18} aria-hidden="true" />
                    </span>
                    <span className="mt-2 block text-sm font-semibold leading-tight text-ink">{t(c.label)}</span>
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-brand-text">{t("orbit.explore")} <ArrowRight size={11} aria-hidden="true" /></span>
                  </Link>
                </div>
              </div>
            ))}

            {/* Country markers */}
            {MARKERS.map((m) => (
              <button
                key={m.country}
                type="button"
                style={{ left: m.x, top: m.y }}
                onClick={() => setActive(active === m.country ? null : m.country)}
                onMouseEnter={() => setActive(m.country)}
                aria-label={t("orbit.show", { country: country(m.country) })}
                className="absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-line bg-surface px-2 py-1 text-xs shadow-md transition hover:scale-110"
              >
                <span aria-hidden="true">{flagFor(m.country)}</span>
                <span className="sr-only">{country(m.country)}</span>
              </button>
            ))}

            {/* Destination info panel */}
            {active && (
              <div className="absolute bottom-1 left-1/2 z-30 w-56 -translate-x-1/2 rounded-xl border border-line bg-raised p-3 text-left shadow-xl">
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <span aria-hidden="true">{flagFor(active)}</span> {country(active)}
                </p>
                <Link to={`/destinations/${encodeURIComponent(active)}`} className="mt-1 inline-flex min-h-10 items-center gap-1 text-xs font-medium text-brand-text hover:underline">
                  {t("orbit.destinations")} <ArrowRight size={12} aria-hidden="true" />
                </Link>
              </div>
            )}

            {/* Floating academic symbols */}
            <GraduationCap aria-hidden="true" className="animate-float absolute left-2 top-6 h-8 w-8 text-brand-text/70" />
            <BookOpen aria-hidden="true" className="animate-float-slow absolute right-3 top-10 h-7 w-7 text-lavender" />
            <Sparkles aria-hidden="true" className="animate-float absolute bottom-8 left-6 h-6 w-6 text-warm" />
          </div>
        )}

        {/* COMPACT / STATIC (mobile, or reduced motion) */}
        <div className={reduced ? "block" : "md:hidden"}>
            <Globe animated={!reduced} className="mx-auto h-40 w-40 drop-shadow-lg" />
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {CARDS.map((c) => (
                <Link
                  key={c.label}
                  to={c.to}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-brand-text/60 hover:shadow-md motion-reduce:transform-none"
                >
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${c.tint}`}>
                    <c.icon size={18} aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold leading-tight text-ink">{t(c.label)}</span>
                </Link>
              ))}
            </div>
        </div>
      </div>
    </section>
  );
}