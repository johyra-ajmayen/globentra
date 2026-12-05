import { Globe, PenLine, Compass, ShieldCheck, BadgeCheck, ExternalLink, GraduationCap, Sparkles } from "lucide-react";
import Photo from "../Photo";
import Reveal from "../Reveal";
import { photoBySlug } from "../../lib/placePhotos";
import { useLanguage } from "../../context/LanguageContext";

// "More than just information": what GLOBENTRA offers, and how it keeps listings trustworthy.
// Photos are openly licensed (credited on /photo-credits); they are decorative (alt="") because the
// text beside them says everything.

// The three benefits as DATA. The loop below turns each item into a card, so the card design is
// written only once. "id" is the translation key prefix: trust.b1.title / trust.b1.text.
const benefits = [
  { icon: Globe, id: "trust.b1", photo: "international" },  // flags of many countries
  { icon: PenLine, id: "trust.b2", photo: "online" },       // a laptop on a study desk
  { icon: Compass, id: "trust.b3", photo: "university" },   // a university reading room
];

// A transparency band (facts about how GLOBENTRA works, not invented testimonials).
const trust = [
  { icon: ShieldCheck, id: "trust.t1" },
  { icon: BadgeCheck, id: "trust.t2" },
  { icon: ExternalLink, id: "trust.t3" },
];

const TrustIntro = () => {
  const { t } = useLanguage();
  const hero = photoBySlug("scholarship"); // graduates throwing their caps

  return (
    <section className="relative overflow-hidden border-y border-line bg-surface py-14 md:py-20">
      {/* Soft brand glow in the background (decorative) */}
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-10 h-72 w-72 rounded-full bg-lavender/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-warm/40 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-6">

        {/* Heading + a framed photo */}
        <div className="grid items-center gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
          <Reveal>
            <p className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold uppercase tracking-widest text-brand-text">
              <Sparkles size={13} aria-hidden="true" /> {t("trust.eyebrow")}
            </p>
            <h2 className="mt-4 text-balance text-3xl font-semibold leading-tight text-ink md:text-5xl">
              {t("trust.headingBefore")}
              <span className="relative whitespace-nowrap text-brand-text">
                {t("trust.headingHighlight")}
                {/* A hand-drawn underline (decorative) */}
                <svg aria-hidden="true" viewBox="0 0 200 12" preserveAspectRatio="none" className="absolute -bottom-1.5 left-0 h-2.5 w-full text-lavender">
                  <path d="M2 9 C 50 2, 150 2, 198 8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
              {t("trust.headingAfter")}
            </h2>
            <p className="mt-6 max-w-xl text-lg leading-8 text-ink-muted">{t("trust.intro")}</p>
          </Reveal>

          <Reveal delay={120}>
            <div className="relative mx-auto max-w-lg lg:mx-0 lg:ml-auto">
              {/* Offset brand frame behind the photo */}
              <div aria-hidden="true" className="absolute -inset-3 -rotate-2 rounded-[2rem] bg-linear-to-br from-brand/25 via-lavender/25 to-warm/50" />
              {hero && (
                <Photo src={hero.src} alt="" width={1200} height={675} className="relative aspect-4/3 rounded-[1.75rem] shadow-xl ring-1 ring-black/5" />
              )}
              {/* Floating highlights (real facts from the trust list) */}
              <div className="absolute -bottom-5 left-4 flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-lg sm:-left-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
                  <ShieldCheck size={20} aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-ink">{t("trust.t1.title")}</span>
              </div>
              <div className="absolute -top-4 right-4 hidden items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 shadow-md sm:flex">
                <GraduationCap size={16} className="text-brand-text" aria-hidden="true" />
                <span className="text-xs font-semibold text-ink">{t("trust.t2.title")}</span>
              </div>
            </div>
          </Reveal>
        </div>

        {/* Three platform benefits, with photos */}
        <ul className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-3">
          {benefits.map(({ icon: Icon, id, photo }, index) => {
            const picture = photoBySlug(photo);
            return (
              <li key={id}>
                <Reveal delay={index * 100} className="h-full">
                  <div className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-page shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand-text/40 hover:shadow-xl motion-reduce:transform-none">
                    <div className="relative">
                      {picture && (
                        <Photo src={picture.src} alt="" width={1200} height={675} className="aspect-16/9"
                          imgClassName="transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
                      )}
                      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/45 via-transparent to-transparent" />
                      <span aria-hidden="true" className="absolute right-4 top-3 font-display text-3xl font-semibold text-white/90 drop-shadow">
                        0{index + 1}
                      </span>
                    </div>
                    <div className="relative flex flex-1 flex-col px-6 pb-6">
                      <span className="-mt-7 flex h-14 w-14 items-center justify-center rounded-2xl border-4 border-page bg-brand text-white shadow-md">
                        <Icon size={24} aria-hidden="true" />
                      </span>
                      <h3 className="mt-4 font-sans text-lg font-semibold text-ink">{t(`${id}.title`)}</h3>
                      <p className="mt-2 leading-7 text-ink-muted">{t(`${id}.text`)}</p>
                    </div>
                  </div>
                </Reveal>
              </li>
            );
          })}
        </ul>

        {/* Trust band: transparency, not testimonials */}
        <Reveal>
          <div className="relative mt-14 overflow-hidden rounded-3xl bg-brand px-6 py-8 text-white md:px-10">
            <div aria-hidden="true" className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
            <ul className="relative grid gap-6 sm:grid-cols-3">
              {trust.map(({ icon: Icon, id }) => (
                <li key={id} className="flex items-start gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-semibold">{t(`${id}.title`)}</p>
                    <p className="mt-1 text-sm leading-6 text-white/85">{t(`${id}.text`)}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>

      </div>
    </section>
  );
};

export default TrustIntro;
