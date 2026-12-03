import { MapPin, Plane } from "lucide-react";
import { photoBySlug } from "../../lib/placePhotos";
import { useLanguage } from "../../context/LanguageContext";

// The homepage hero picture: a small collage of real study destinations (credits on /photo-credits).
// Purely decorative (the heading next to it says what the site is), so screen readers skip it.
// If a photo cannot load, its soft brand-coloured frame stays instead of a broken image.
// (No flag emoji here: Windows shows them as letters, e.g. "JP".)
function Frame({ slug, country, className, labelTop = false, sizes = "(min-width: 768px) 40vw, 90vw", priority = false }) {
  const photo = photoBySlug(slug);
  const { country: countryName } = useLanguage();
  if (!photo) return null;
  return (
    <div className={`absolute overflow-hidden bg-brand-soft shadow-xl ${className}`}>
      <img
        src={photo.src}
        alt=""
        width={1200}
        height={675}
        sizes={sizes}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        className="h-full w-full object-cover"
        onError={(e) => { e.currentTarget.style.display = "none"; }}
      />
      {/* Place label on a dark fade, readable on any photo */}
      <div className={`absolute inset-x-0 from-black/70 to-transparent px-3 ${labelTop ? "top-0 bg-linear-to-b pb-6 pt-2" : "bottom-0 bg-linear-to-t pb-2 pt-6"}`}>
        <p className="flex items-center gap-1 text-xs font-medium text-white">
          <MapPin size={12} className="shrink-0" /> {photo.place.split(",")[0]}, {countryName(country)}
        </p>
      </div>
    </div>
  );
}

export default function HeroPhotos({ className = "" }) {
  const { t, country } = useLanguage();
  return (
    <div aria-hidden="true" className={`relative mx-auto aspect-5/4 w-full max-w-xl ${className}`}>
      {/* Dotted route between the photos (drawn first, so it stays behind them) */}
      <svg viewBox="0 0 100 80" className="pointer-events-none absolute inset-0 h-full w-full" fill="none">
        <path d="M10 46 C 6 26, 12 10, 22 4" stroke="#A88AE0" strokeWidth="0.9" strokeLinecap="round" strokeDasharray="0.1 2.6" />
      </svg>

      <Frame slug="united-kingdom" country="United Kingdom" priority labelTop className="right-0 top-0 h-[74%] w-[80%] rounded-3xl border border-line" />
      <Frame slug="japan" country="Japan" sizes="(min-width: 768px) 22vw, 50vw" className="bottom-0 left-0 h-[44%] w-[50%] rounded-2xl border-4 border-page" />

      {/* A small "boarding pass" card, in the brand colours */}
      <div className="absolute bottom-[6%] right-[2%] w-[44%] rounded-2xl border border-line bg-surface/95 p-3 shadow-lg backdrop-blur-sm sm:p-4">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-brand-text">
          <Plane size={13} /> {t("hero.nextStop")}
        </p>
        <p className="mt-1 text-sm font-semibold leading-snug text-ink">{t("hero.studyAnywhere")}</p>
        <p className="mt-1 hidden text-xs text-ink-muted sm:block">{["Germany", "Canada", "Japan", "Australia"].map(country).join(" · ")} · {t("hero.andMore")}</p>
      </div>
    </div>
  );
}
