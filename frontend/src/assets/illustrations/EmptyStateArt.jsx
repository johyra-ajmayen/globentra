// A friendly, original illustration for empty and "no results" states.
// It shows a magnifying glass over a small stack of opportunity cards.
// Decorative only; the surrounding text carries the meaning.
export default function EmptyStateArt({ className = "" }) {
  return (
    <svg viewBox="0 0 200 140" aria-hidden="true" className={className}>
      {/* Back cards */}
      <g transform="rotate(-6 84 84)">
        <rect x="40" y="48" width="86" height="58" rx="9" className="fill-surface stroke-line" strokeWidth="1.5" />
        <rect x="50" y="58" width="34" height="6" rx="3" className="fill-brand/30" />
        <rect x="50" y="70" width="58" height="4" rx="2" className="fill-lavender/40" />
        <rect x="50" y="79" width="46" height="4" rx="2" className="fill-lavender/40" />
      </g>
      <g transform="rotate(4 104 92)">
        <rect x="62" y="58" width="86" height="58" rx="9" className="fill-surface stroke-line" strokeWidth="1.5" />
        <rect x="72" y="68" width="26" height="6" rx="3" className="fill-brand/40" />
        <rect x="72" y="80" width="60" height="4" rx="2" className="fill-lavender/50" />
        <rect x="72" y="89" width="44" height="4" rx="2" className="fill-lavender/50" />
        <rect x="72" y="101" width="30" height="7" rx="3.5" className="fill-brand/20" />
      </g>

      {/* Magnifying glass */}
      <g transform="translate(126 34)">
        <circle cx="22" cy="22" r="19" className="fill-brand-soft/80 stroke-brand-text/60" strokeWidth="3" />
        <circle cx="22" cy="22" r="12" fill="none" strokeWidth="1.5" className="stroke-lavender" />
        <path d="M36 36 L52 52" strokeWidth="5" strokeLinecap="round" className="stroke-brand-text/60" />
        <path d="M14 16 a10 10 0 0 1 8 -4" fill="none" strokeWidth="2" strokeLinecap="round" className="stroke-surface" />
      </g>

      {/* Dotted route + pin */}
      <path d="M18 112 C 42 96, 60 118, 84 108" fill="none" strokeWidth="1.5" strokeDasharray="2 6" strokeLinecap="round" className="stroke-lavender/70" />
      <path d="M28 34 C 24 34 21 38 21 42 C 21 48 28 55 28 55 C 28 55 35 48 35 42 C 35 38 32 34 28 34 Z" className="fill-brand/50" />
      <circle cx="28" cy="42" r="2.6" className="fill-surface" />

      {/* Sparkles */}
      <circle cx="164" cy="96" r="2.5" className="fill-warm" />
      <path d="M172 22 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z" className="fill-lavender/70" />
    </svg>
  );
}
