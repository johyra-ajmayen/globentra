import { ExternalLink } from "lucide-react";
import { PHOTOS } from "../lib/photoCredits";
import { useLanguage } from "../context/LanguageContext";

// Credits for the destination and topic photos (Wikimedia Commons). Most are under Creative Commons
// licences that require naming the photographer and the licence, which this page does.
const entries = Object.entries(PHOTOS).sort(([, a], [, b]) => a.place.localeCompare(b.place));

export default function PhotoCreditsPage() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <h1 className="text-3xl font-semibold text-ink">{t("credits.title")}</h1>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-ink-muted">
        {t("credits.intro")}
      </p>

      <h2 className="sr-only">{t("credits.photos")}</h2>
      <ul className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map(([slug, photo]) => (
          <li key={slug} className="overflow-hidden rounded-2xl border border-line bg-surface">
            <img src={photo.src} alt={photo.alt} width={1200} height={675} loading="lazy" decoding="async" className="aspect-video w-full bg-brand-soft object-cover" />
            <div className="p-4 text-sm">
              <h3 className="font-sans font-semibold text-ink">{photo.place}</h3>
              <p className="mt-1 text-ink-muted">{t("credits.by", { author: photo.author })}</p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {photo.licenseUrl ? (
                  <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer license" className="inline-flex items-center gap-1 font-medium text-brand-text hover:underline">
                    {photo.license} <ExternalLink size={12} aria-hidden="true" /><span className="sr-only">{t("common.newTab")}</span>
                  </a>
                ) : (
                  <span className="text-ink-muted">{photo.license}</span>
                )}
                <a href={photo.source} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand-text hover:underline">
                  {t("credits.source")}<span className="sr-only">: {photo.place}</span> <ExternalLink size={12} aria-hidden="true" /><span className="sr-only">{t("common.newTab")}</span>
                </a>
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-6 text-xs text-ink-muted">
        {t("credits.own")}
      </p>
    </div>
  );
}
