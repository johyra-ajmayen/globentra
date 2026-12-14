import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Clock, HandHeart, Languages } from "lucide-react";
import Reveal from "../Reveal";
import HeroPhotos from "./HeroPhotos";
import { assetUrl } from "../../lib/api";
import { useHomepage } from "../../context/HomepageContext";
import { useLanguage } from "../../context/LanguageContext";

// The promise, in three short facts that are true today: asking is free, the team aims to reply
// within 2 working days, and people can write in English or Bangla.
const points = [
  { icon: HandHeart, text: "hero.point1" },
  { icon: Clock, text: "hero.point2" },
  { icon: Languages, text: "hero.point3" },
];

const Banner = () => {
  // Published CMS content, with the original copy as the fallback.
  const { content } = useHomepage();
  const { t, lang } = useLanguage();
  // The homepage editor holds English text only, so in Bangla the built-in Bangla text is used
  // (the editor's image and button links still apply).
  const words = lang === "en" ? content : null;
  const heading = words?.heroHeading || t("hero.heading");
  const subtitle = words?.heroSubtitle || t("hero.subtitle");
  const heroImage = content?.heroImage ? assetUrl(content.heroImage) : "";
  const primaryText = words?.primaryCtaText || t("hero.primary");
  const primaryLink = content?.primaryCtaLink || "/services";
  const secondaryText = words?.secondaryCtaText || t("hero.secondary");
  const secondaryLink = content?.secondaryCtaLink || "/opportunities";

  // If a saved hero image cannot be loaded, we fall back to the photo collage
  // instead of leaving an empty box.
  const [imageFailed, setImageFailed] = useState(false);

  // Internal links ("/...") use the router; external or anchor links use a plain <a>.
  const isInternal = (href) => href.startsWith("/");
  const primaryClass = "inline-flex items-center gap-2 rounded-full bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-hover";
  const secondaryClass = "rounded-full border border-brand-text px-6 py-3 font-medium text-brand-text transition hover:bg-brand-soft";

  return (
    // overflow-x-clip stops decorations from ever creating a sideways scrollbar
    <section className="relative overflow-x-clip bg-page">

      {/* One soft glow in the brand lavender, behind the illustration. Decorative only. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-lavender/20 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-6 py-10 md:py-14">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">

          {/* LEFT SIDE: the message */}
          <div>
            <Reveal>
              <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-brand-text">
                {t("hero.eyebrow")}
              </p>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="text-balance text-4xl font-semibold leading-tight text-ink md:text-5xl">
                {heading}
              </h1>
            </Reveal>

            <Reveal delay={160}>
              <p className="mt-5 max-w-lg text-base leading-7 text-ink-muted md:text-lg">
                {subtitle}
              </p>
            </Reveal>

            <Reveal delay={240}>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                {isInternal(primaryLink) ? (
                  <Link to={primaryLink} className={primaryClass}>
                    {primaryText} <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                ) : (
                  <a href={primaryLink} className={primaryClass}>
                    {primaryText} <ArrowRight size={17} aria-hidden="true" />
                  </a>
                )}
                {isInternal(secondaryLink) ? (
                  <Link to={secondaryLink} className={secondaryClass}>{secondaryText}</Link>
                ) : (
                  <a href={secondaryLink} className={secondaryClass}>{secondaryText}</a>
                )}
              </div>
            </Reveal>

            <Reveal delay={320}>
              <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
                {points.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-2">
                    <Icon size={16} className="text-brand-text" aria-hidden="true" /> {t(text)}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>

          {/* RIGHT SIDE: a collage of real destinations, or the CMS hero image when one is set */}
          <Reveal delay={200} className="relative isolate w-full">
            {heroImage && !imageFailed ? (
              <img
                src={heroImage}
                alt=""
                width={1200}
                height={675}
                className="h-auto w-full rounded-2xl object-cover drop-shadow-sm"
                onError={() => setImageFailed(true)}
              />
            ) : (
              <HeroPhotos />
            )}
          </Reveal>

        </div>
      </div>
    </section>
  );
};

export default Banner;