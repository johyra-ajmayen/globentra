import { typeVisuals } from "../lib/opportunityVisuals";
import CategoryMotif from "../assets/illustrations/CategoryMotif";
import OpportunityScene from "../assets/illustrations/OpportunityScene";
import { assetUrl } from "../lib/api";
import { photoForOpportunity } from "../lib/placePhotos";

// The cover of an opportunity: a real photo if one exists, otherwise an original
// illustrated scene that is unique to its category. The illustration is always
// drawn first, so a slow or missing photo never leaves an empty box.
// className sets size/shape (16:9). children are drawn on top (badges, buttons).
export default function OpportunityVisual({ item, className = "", priority = false, children }) {
  const visual = typeVisuals[item.type] || typeVisuals.scholarship;
  // 1. the photo an admin uploaded; 2. a real photo of the country (or of the topic);
  // 3. nothing: the illustration below stays visible.
  const src = assetUrl(item.image) || photoForOpportunity(item)?.src || "";

  // Deterministic variation from the id, so the same card always looks the same.
  const seed = parseInt(String(item._id || "").slice(-2), 16) || 0;

  return (
    <div className={`relative isolate overflow-hidden ${visual.tint} ${className}`}>
      {/* Dot texture keeps flat areas from looking empty */}
      <div
        aria-hidden="true"
        className="absolute inset-0 text-brand-text/20"
        style={{ backgroundImage: "radial-gradient(currentColor 1.2px, transparent 1.2px)", backgroundSize: "18px 18px" }}
      />

      {/* Original landscape scene (sun, hills, route) */}
      <OpportunityScene type={item.type} seed={seed} className="absolute inset-0 h-full w-full" />

      {/* Bespoke per-category illustration, centred over the scene as a medallion
          so the landscape stays visible around it. */}
      <CategoryMotif
        type={item.type}
        className="absolute left-1/2 top-1/2 h-3/5 w-3/5 -translate-x-1/2 -translate-y-1/2"
      />

      {/* PHOTO. alt="" because the title next to it already says what this is.
          If the file does not exist, we hide the broken image and the illustration shows. */}
      {src && (
        <>
          <img
            src={src}
            alt=""
            width={1200}
            height={675}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 motion-reduce:transform-none"
            onError={(e) => { e.currentTarget.style.display = "none"; }}
          />
          {/* Soft depth gradient so overlaid badges stay readable on any photo */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/25 via-transparent to-transparent" />
        </>
      )}

      {children}
    </div>
  );
}
