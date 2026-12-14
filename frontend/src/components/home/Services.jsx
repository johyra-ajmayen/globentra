import { Link } from "react-router";
import { ArrowRight, Clock, HandHeart, Languages } from "lucide-react";
import Reveal from "../Reveal";
import ServiceArt from "../../assets/illustrations/ServiceArt";
import { SERVICES } from "../../lib/services";
import { useLanguage } from "../../context/LanguageContext";

// Homepage: the services beyond study abroad (Phase 6). A short introduction, then a card per
// service with its 3D picture, linking to the service's page (options and "Ask for free help").
export default function Services() {
  const { t } = useLanguage();
  return (
    <section id="services" aria-labelledby="home-services" className="border-y border-line bg-surface py-12 md:py-16">
      <div className="mx-auto grid max-w-7xl gap-5 px-6 md:grid-cols-2 lg:grid-cols-3">
        <Reveal className="flex flex-col justify-center md:col-span-2 lg:col-span-1 lg:pr-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("home.services.eyebrow")}</p>
          <h2 id="home-services" className="mt-3 text-balance text-3xl font-semibold text-ink md:text-4xl">{t("home.services.heading")}</h2>
          <p className="mt-3 leading-7 text-ink-muted">{t("home.services.intro")}</p>
          <ul className="mt-5 space-y-2.5 text-sm text-ink">
            {[["services.perkFree", HandHeart], ["services.perkReply", Clock], ["services.perkLang", Languages]].map(([key, Icon]) => (
              <li key={key} className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text"><Icon size={16} aria-hidden="true" /></span>
                {t(key)}
              </li>
            ))}
          </ul>
          <Link to="/services" className="mt-7 inline-flex items-center gap-2 self-start rounded-full bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-hover">
            {t("home.services.cta")} <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </Reveal>

        {SERVICES.map(({ kind, tone }, i) => (
          <Reveal key={kind} delay={i * 80}>
            <Link to={`/services/${kind}`}
              className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-page shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-brand/10 motion-reduce:transform-none">
              <div className={`relative h-44 overflow-hidden bg-linear-to-br ${tone.banner}`}>
                <div aria-hidden="true" className="absolute -left-10 -top-12 h-36 w-36 rounded-full bg-white/10" />
                <div aria-hidden="true" className="absolute -bottom-16 right-10 h-32 w-32 rounded-full bg-black/10" />
                <ServiceArt kind={kind} className="absolute inset-x-0 bottom-0 mx-auto h-40 w-48 transition duration-500 group-hover:-translate-y-1 group-hover:scale-105" />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <h3 className="text-lg font-semibold text-ink group-hover:text-brand-text">{t(`services.${kind}.title`)}</h3>
                <p className="text-xs font-semibold text-brand-text">{t(`services.${kind}.who`)}</p>
                <p className="mt-2 line-clamp-2 flex-1 text-sm leading-6 text-ink-muted">{t(`services.${kind}.short`)}</p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-text">
                  {t("home.services.see")} <ArrowRight size={15} className="transition group-hover:translate-x-1" aria-hidden="true" />
                </span>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
