// A distinct, consistent illustration motif for each opportunity type.
// Used as the fallback cover art on opportunity cards (behind any real photo).
// All motifs share one line weight and the brand palette so a grid of mixed
// types still reads as a single design system. Pure inline SVG.
const COMMON = {
  fill: "none",
  strokeWidth: 3,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

function Motif({ type }) {
  switch (type) {
    case "scholarship": // graduation cap + sparkle
      return (
        <g {...COMMON}>
          <path d="M100 44 L150 64 L100 84 L50 64 Z" className="fill-brand/15 stroke-brand-text" />
          <path d="M150 64 L150 92" className="stroke-brand-text" />
          <circle cx="150" cy="98" r="4" className="fill-brand stroke-none" />
          <path d="M70 92 L78 100 M186 40 l6 6 M180 34 l6 6" className="stroke-lavender" />
        </g>
      );
    case "university": // domed building with columns
      return (
        <g {...COMMON}>
          <path d="M60 96 H140 L132 60 H68 Z" className="fill-brand/15 stroke-brand-text" />
          <path d="M68 60 Q100 34 132 60" className="fill-brand/15 stroke-brand-text" />
          <path d="M78 96 V70 M100 96 V70 M122 96 V70" className="stroke-brand-text" />
          <path d="M54 100 H146" className="stroke-lavender" />
        </g>
      );
    case "destination": // globe with a pin
      return (
        <g {...COMMON}>
          <circle cx="92" cy="70" r="34" className="fill-lavender/15 stroke-brand-text" />
          <ellipse cx="92" cy="70" rx="14" ry="34" className="stroke-brand-text/70" />
          <path d="M58 70 H126 M92 36 V104" className="stroke-brand-text/70" />
          <path d="M140 52 C 132 52 126 60 126 68 C 126 80 140 92 140 92 C 140 92 154 80 154 68 C 154 60 148 52 140 52 Z" className="fill-brand stroke-none" />
          <circle cx="140" cy="68" r="5" className="fill-surface stroke-none" />
        </g>
      );
    case "fellowship": // briefcase
      return (
        <g {...COMMON}>
          <rect x="62" y="60" width="76" height="48" rx="8" className="fill-brand/15 stroke-brand-text" />
          <path d="M84 60 V52 a6 6 0 0 1 6 -6 h20 a6 6 0 0 1 6 6 v8" className="stroke-brand-text" />
          <path d="M62 78 H138" className="stroke-brand-text" />
          <rect x="94" y="74" width="12" height="8" rx="2" className="fill-lavender stroke-none" />
        </g>
      );
    case "exchange": // two curved swap arrows
      return (
        <g {...COMMON}>
          <path d="M70 58 C 96 40, 128 44, 140 62" className="stroke-brand-text" />
          <path d="M140 62 l-2 -14 M140 62 l-14 -2" className="stroke-brand-text" />
          <path d="M130 86 C 104 104, 72 100, 60 82" className="stroke-lavender" />
          <path d="M60 82 l2 14 M60 82 l14 2" className="stroke-lavender" />
        </g>
      );
    case "course": // laptop
      return (
        <g {...COMMON}>
          <rect x="66" y="52" width="68" height="44" rx="5" className="fill-brand/15 stroke-brand-text" />
          <path d="M56 100 H144 L136 96 H64 Z" className="fill-brand/20 stroke-brand-text" />
          <path d="M84 86 l10 -12 l8 8 l12 -16" className="stroke-lavender" />
        </g>
      );
    case "event": // presentation board
      return (
        <g {...COMMON}>
          <rect x="60" y="46" width="80" height="52" rx="6" className="fill-brand/15 stroke-brand-text" />
          <path d="M100 98 V112 M84 118 H116" className="stroke-brand-text" />
          <path d="M76 84 l10 -14 l10 8 l12 -18" className="stroke-lavender" />
        </g>
      );
    default: // generic globe
      return (
        <g {...COMMON}>
          <circle cx="100" cy="70" r="34" className="fill-brand/15 stroke-brand-text" />
          <ellipse cx="100" cy="70" rx="14" ry="34" className="stroke-brand-text/70" />
          <path d="M66 70 H134 M100 36 V104" className="stroke-brand-text/70" />
        </g>
      );
  }
}

export default function CategoryMotif({ type, className = "" }) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className}>
      <circle cx="100" cy="70" r="52" className="fill-surface/70" />
      <Motif type={type} />
    </svg>
  );
}