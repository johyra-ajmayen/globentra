import { Globe, PenLine, Compass, ShieldCheck, BadgeCheck, ExternalLink } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

// The three benefits as DATA. The loop below turns each item into a card,
// so the card design is written only once. To add a benefit, add one item here.
// "id" is the translation key prefix: trust.b1.title / trust.b1.text (i18n/en.js, bn.js)
const benefits = [
  { icon: Globe, id: "trust.b1" },
  { icon: PenLine, id: "trust.b2" },
  { icon: Compass, id: "trust.b3" },
];

// A transparency strip (facts about how GLOBENTRA works, not invented testimonials).
const trust = [
  { icon: ShieldCheck, id: "trust.t1" },
  { icon: BadgeCheck, id: "trust.t2" },
  { icon: ExternalLink, id: "trust.t3" },
];

const TrustIntro = () => {
  const { t } = useLanguage();
  return (
    // Main introduction section
    <section className="border-y border-line bg-surface py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-6">

        {/* Section heading */}
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">
            {t("trust.eyebrow")}
          </p>

          <h2 className="mt-3 text-3xl font-semibold leading-tight text-ink md:text-4xl">
            {t("trust.headingBefore")}<span className="text-brand-text">{t("trust.headingHighlight")}</span>{t("trust.headingAfter")}
          </h2>

          <p className="mt-4 leading-7 text-ink-muted">
            {t("trust.intro")}
          </p>
        </div>

        {/* Three platform benefits */}
        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
          {/* .map() loops over the list. For each item it draws one card.
              { icon: Icon } renames icon to a capital letter, which React needs to draw it as <Icon /> */}
          {benefits.map(({ icon: Icon, id }) => (
            <div key={id} className="rounded-2xl bg-page p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-surface text-brand-text">
                <Icon size={22} aria-hidden="true" />
              </div>

              <h3 className="mt-5 text-lg font-semibold text-ink">{t(`${id}.title`)}</h3>
              <p className="mt-2 leading-7 text-ink-muted">{t(`${id}.text`)}</p>
            </div>
          ))}
        </div>

        {/* Trust strip: transparency, not testimonials */}
        <div className="mt-10 grid gap-3 border-t border-line pt-8 sm:grid-cols-3">
          {trust.map(({ icon: Icon, id }) => (
            <div key={id} className="flex items-start gap-3 rounded-2xl bg-page p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                <Icon size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">{t(`${id}.title`)}</p>
                <p className="mt-0.5 text-xs leading-5 text-ink-muted">{t(`${id}.text`)}</p>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default TrustIntro;