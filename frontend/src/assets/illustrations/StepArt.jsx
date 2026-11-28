// One small, unified illustration per process step (64x64). Consistent line
// weight and palette so the four steps read as one journey. Decorative only.
const S = { fill: "none", strokeWidth: 2.5, strokeLinecap: "round", strokeLinejoin: "round" };

function Art({ index }) {
  switch (index) {
    case 0: // Explore — magnifier over opportunity cards
      return (
        <g {...S}>
          <rect x="10" y="14" width="26" height="20" rx="3" className="fill-brand/15 stroke-brand-text" />
          <rect x="16" y="20" width="14" height="4" rx="2" className="fill-lavender stroke-none" />
          <rect x="16" y="27" width="10" height="3" rx="1.5" className="fill-lavender stroke-none" />
          <circle cx="42" cy="40" r="12" className="fill-surface stroke-brand-text" />
          <path d="M51 49 L58 56" className="stroke-brand-text" />
        </g>
      );
    case 1: // Guidance — chat bubbles + sparkle
      return (
        <g {...S}>
          <path d="M10 16 h30 a4 4 0 0 1 4 4 v12 a4 4 0 0 1 -4 4 h-16 l-8 7 v-7 h-6 a4 4 0 0 1 -4 -4 v-12 a4 4 0 0 1 4 -4 Z" className="fill-brand/15 stroke-brand-text" />
          <path d="M22 44 h24 a4 4 0 0 0 4 -4 v-6" className="stroke-lavender" />
          <path d="M50 12 l2 6 l6 2 l-6 2 l-2 6 l-2 -6 l-6 -2 l6 -2 Z" className="fill-warm stroke-none" />
        </g>
      );
    case 2: // Prepare — document + checklist
      return (
        <g {...S}>
          <rect x="14" y="10" width="26" height="40" rx="3" className="fill-surface stroke-brand-text" />
          <path d="M20 20 h14 M20 27 h14 M20 34 h9" className="stroke-brand-text/70" />
          <rect x="34" y="30" width="22" height="24" rx="3" className="fill-brand/15 stroke-brand-text" />
          <path d="M39 38 l3 3 l5 -6 M39 48 l3 3 l5 -6" className="stroke-brand-text" />
        </g>
      );
    default: // Track — dashboard bars + progress
      return (
        <g {...S}>
          <rect x="10" y="12" width="44" height="38" rx="4" className="fill-surface stroke-brand-text" />
          <rect x="16" y="34" width="6" height="10" rx="1.5" className="fill-brand stroke-none" />
          <rect x="26" y="28" width="6" height="16" rx="1.5" className="fill-lavender stroke-none" />
          <rect x="36" y="22" width="6" height="22" rx="1.5" className="fill-brand stroke-none" />
          <path d="M16 20 h20" className="stroke-brand-text/60" />
        </g>
      );
  }
}

export default function StepArt({ index, className = "" }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <Art index={index} />
    </svg>
  );
}