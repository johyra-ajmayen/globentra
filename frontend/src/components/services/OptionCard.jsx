import { Link } from "react-router";
import { CheckCircle2, Clock, Globe2, MapPin, Send } from "lucide-react";
import { formatTaka, serviceByKind } from "../../lib/services";
import { countryPhoto, servicePhoto } from "../../lib/placePhotos";
import { useLanguage } from "../../context/LanguageContext";

// "About ৳6,00,000 – ৳9,00,000", "From ৳60,000", "Free" or "Ask us".
function costText(o, t, lang) {
  if (o.costFrom === 0 && (o.costTo === 0 || o.costTo == null)) return t("services.costFree");
  if (o.costFrom != null && o.costTo != null && o.costTo !== o.costFrom) return t("services.costRange", { from: formatTaka(lang, o.costFrom), to: formatTaka(lang, o.costTo) });
  if (o.costFrom != null) return t("services.costFrom", { from: formatTaka(lang, o.costFrom) });
  if (o.costTo != null) return t("services.costUpTo", { to: formatTaka(lang, o.costTo) });
  return t("services.costAsk");
}

// The photo on an option card. Medical care shows a hospital (a landmark next to an operation
// would feel wrong); every other service shows the country, or the service when the option has
// no country (online, any country).
function optionPhoto(o) {
  if (o.service === "medical") return servicePhoto("medical");
  return countryPhoto(o.country) || servicePhoto(o.service);
}

// One option of a service ("Knee replacement in Chennai"): photo, place, what it includes, the
// estimated cost in taka and "Ask about this". Used on the service pages and the country pages.
// o: the option in the reader's language (localOption). Either onAsk (a button) or askTo (a link).
export default function OptionCard({ option: o, onAsk, askTo, showService = false }) {
  const { t, lang, country: countryName } = useLanguage();
  const service = serviceByKind(o.service);
  const tone = service?.tone;
  const photo = optionPhoto(o);
  const ServiceIcon = service?.icon;
  const askClass = "mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-text focus-visible:ring-offset-2";
  const askLabel = <><Send size={14} aria-hidden="true" /> {t("services.askAbout")}<span className="sr-only">: {o.title}</span></>;

  return (
    <li className="animate-fade-in flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transform-none">
      {photo && (
        <div className="relative h-32 overflow-hidden bg-line sm:h-36">
          {/* Decorative: the place is written just below */}
          <img src={photo.src} alt="" width={1200} height={675} loading="lazy" decoding="async"
            className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} />
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-black/45 via-transparent to-transparent" />
          {showService && service && (
            <span className="absolute bottom-2.5 left-3 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-[#282333] shadow-sm">
              {ServiceIcon && <ServiceIcon size={13} aria-hidden="true" className="shrink-0" />}
              <span className="truncate">{t(`dest.svc.${o.service}`)}</span>
            </span>
          )}
        </div>
      )}
      {/* A soft tint of the service colour, so the cards stay calm next to each other */}
      <div className={`relative flex items-start justify-between gap-2 border-b border-line/60 px-4 py-2.5 ${tone?.tile || "bg-brand-soft text-brand-text"}`}>
        <p className="flex min-w-0 items-center gap-1.5 text-xs font-semibold">
          {o.country ? <MapPin size={13} aria-hidden="true" className="shrink-0" /> : <Globe2 size={13} aria-hidden="true" className="shrink-0" />}
          <span className="truncate">{o.country ? [o.city, countryName(o.country)].filter(Boolean).join(", ") : t("services.anyCountry")}</span>
        </p>
        {o.tag && <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-ink shadow-sm">{o.tag}</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-sans text-base font-semibold leading-snug text-ink">{o.title}</h3>
        <p className="mt-1.5 text-sm leading-6 text-ink-muted">{o.summary}</p>
        {o.includes?.length > 0 && (
          <ul className="mt-3 space-y-1.5" aria-label={t("services.includes")}>
            {o.includes.slice(0, 4).map((item) => (
              <li key={item} className="flex items-start gap-2 text-sm text-ink">
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" /> <span className="min-w-0">{item}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto pt-4">
          <div className="rounded-xl bg-page p-3 text-xs">
            <dl className="grid grid-cols-2 gap-2">
              <div className="min-w-0">
                <dt className="font-semibold uppercase tracking-wide text-ink-muted">{t("services.estimate")}</dt>
                <dd className="mt-0.5 break-words text-sm font-bold text-ink">{costText(o, t, lang)}</dd>
              </div>
              {o.duration && (
                <div className="min-w-0">
                  <dt className="font-semibold uppercase tracking-wide text-ink-muted">{t("services.duration")}</dt>
                  <dd className="mt-0.5 flex items-start gap-1 break-words text-sm font-semibold text-ink"><Clock size={13} aria-hidden="true" className="mt-0.5 shrink-0" /> {o.duration}</dd>
                </div>
              )}
            </dl>
            {o.costNote && <p className="mt-2 leading-5 text-ink-muted">{o.costNote}</p>}
          </div>
          {askTo
            ? <Link to={askTo} className={askClass}>{askLabel}</Link>
            : <button type="button" onClick={() => onAsk(o)} className={askClass}>{askLabel}</button>}
        </div>
      </div>
    </li>
  );
}
