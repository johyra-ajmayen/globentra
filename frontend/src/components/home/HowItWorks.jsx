import { Link } from "react-router";
import { Search, FileText, ListChecks, MessageCircle } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import Reveal from "../Reveal";
import Badge from "../Badge";
import StepArt from "../../assets/illustrations/StepArt";
import { useHomepage } from "../../context/HomepageContext";

// Every step describes the GLOBENTRA journey (Explore → Guidance → Prepare → Track)
// "id" is the translation key prefix: how.s1.title / how.s1.text (i18n/en.js, bn.js)
const steps = [
  { icon: Search, id: "how.s1" },
  { icon: MessageCircle, id: "how.s2" },
  { icon: FileText, id: "how.s3" },
  { icon: ListChecks, id: "how.s4" },
];

// Tools that are part of GLOBENTRA today (they used to be listed as "coming next").
const tools = [
  { icon: FileText, label: "user.studio", to: "/document-studio" },
  { icon: ListChecks, label: "footer.tracker", to: "/applications" },
  { icon: MessageCircle, label: "user.aiGuide", to: "/assistant" },
];

const HowItWorks = () => {
  // Published CMS copy, with the original heading as the fallback.
  const { content } = useHomepage();
  const { t, lang, n } = useLanguage();
  // The homepage editor holds English text only; Bangla uses the built-in Bangla heading.
  const words = lang === "en" ? content : null;
  const heading = words?.howItWorksHeading || t("how.heading");
  const subtitle = words?.howItWorksSubtitle || "";

  return (
    // id lets the navbar link "How It Works" scroll here
    <section id="how-it-works" className="border-y border-line bg-surface py-12 md:py-16">
      <div className="mx-auto max-w-5xl px-6">

        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("how.eyebrow")}</p>
          <h2 className="mt-3 text-3xl font-semibold text-ink md:text-4xl">{heading}</h2>
          {subtitle && <p className="mt-3 leading-7 text-ink-muted">{subtitle}</p>}
        </Reveal>

        {/* The steps, joined by the dotted route line */}
        <ol className="relative mt-10 grid gap-8 md:grid-cols-4 md:gap-6">

          {/* Route line: vertical on phones, horizontal from tablets up. Decorative. */}
          <span aria-hidden="true" className="absolute bottom-5 left-5 top-5 border-l-2 border-dashed border-lavender/60 md:hidden" />
          <span aria-hidden="true" className="absolute left-[12.5%] right-[12.5%] top-5 hidden border-t-2 border-dashed border-lavender/60 md:block" />

          {steps.map(({ id }, index) => (
            <Reveal as="li" key={id} delay={index * 120} className="relative flex gap-4 md:flex-col md:items-center md:text-center">
              {/* The tile sits on top of the line (z-10) and hides the part behind it */}
              <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-line bg-surface text-brand-text shadow-sm">
                <StepArt index={index} className="h-7 w-7" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{t("how.step", { n: n(index + 1) })}</p>
                <h3 className="font-sans text-lg font-semibold text-ink">{t(`${id}.title`)}</h3>
                <p className="mt-1 text-sm leading-6 text-ink-muted">{t(`${id}.text`)}</p>
              </div>
            </Reveal>
          ))}
        </ol>

        {/* The tools that come with it */}
        <Reveal className="mt-10 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-page px-4 py-4">
          <Badge tone="brand">{t("how.alsoIn")}</Badge>
          {tools.map(({ icon: Icon, label, to }) => (
            <Link key={to} to={to} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs text-ink-muted transition hover:border-brand-text hover:text-brand-text">
              <Icon size={13} aria-hidden="true" /> {t(label)}
            </Link>
          ))}
        </Reveal>

      </div>
    </section>
  );
};

export default HowItWorks;