// A sophisticated "document workspace" mockup for the Document Assistance section.
// Uses entirely fictional sample content (no real certificates or university
// documents). Decorative: the surrounding text carries the meaning.
export default function DocumentWorkspace({ className = "" }) {
  const line = (x, y, w, cls) => <rect x={x} y={y} width={w} height="6" rx="3" className={cls} />;
  return (
    <svg viewBox="0 0 520 360" aria-hidden="true" className={className}>
      {/* App window */}
      <rect x="16" y="16" width="488" height="328" rx="18" className="fill-surface stroke-line" strokeWidth="2" />
      <rect x="16" y="16" width="488" height="40" rx="18" className="fill-brand-soft" />
      <circle cx="40" cy="36" r="5" className="fill-brand/70" />
      <circle cx="56" cy="36" r="5" className="fill-lavender" />
      <circle cx="72" cy="36" r="5" className="fill-warm" />

      {/* Editor page */}
      <rect x="44" y="76" width="300" height="244" rx="10" className="fill-page stroke-line" strokeWidth="1.5" />
      <rect x="64" y="96" width="120" height="10" rx="5" className="fill-brand/80" />
      {line(64, 120, 250, "fill-lavender/70")}
      {line(64, 136, 230, "fill-lavender/70")}
      {line(64, 152, 250, "fill-lavender/70")}
      {line(64, 176, 180, "fill-lavender/70")}
      {line(64, 192, 250, "fill-lavender/70")}
      {line(64, 208, 210, "fill-lavender/70")}
      {line(64, 232, 140, "fill-brand/40")}

      {/* Checklist card */}
      <rect x="360" y="92" width="128" height="120" rx="12" className="fill-brand-soft stroke-line" strokeWidth="1.5" />
      <rect x="374" y="106" width="70" height="8" rx="4" className="fill-brand/70" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="374" y={128 + i * 24} width="14" height="14" rx="3" className="fill-surface stroke-brand-text/60" strokeWidth="1.5" />
          <path d={`M378 ${135 + i * 24} l3 3 l5 -6`} className="stroke-brand-text" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {line(396, 132 + i * 24, 78, "fill-brand-text/30")}
        </g>
      ))}

      {/* CV preview thumbnail */}
      <rect x="360" y="228" width="128" height="92" rx="12" className="fill-surface stroke-line" strokeWidth="1.5" />
      <circle cx="384" cy="252" r="12" className="fill-warm" />
      {line(404, 246, 60, "fill-brand/60")}
      {line(404, 258, 44, "fill-lavender/70")}
      {line(376, 276, 96, "fill-lavender/70")}
      {line(376, 290, 80, "fill-lavender/70")}
      {line(376, 304, 88, "fill-lavender/70")}
    </svg>
  );
}