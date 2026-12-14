import { useId } from "react";

// 3D-style pictures for the services (Phase 6): shaded faces, highlights and soft shadows, drawn
// as SVG (light, sharp at any size, no photo licences). Decorative: the text next to them carries
// the meaning. Fixed colours, so they look the same in light and dark mode.
//   <ServiceArt kind="medical" className="h-40 w-48" />
// kinds: medical, travel, jobs, academic, relocation, study

// A soft shadow under an object, and a glossy ball (used as floating decoration).
function Shadow({ cx, cy, rx, id }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={rx * 0.18} fill={`url(#${id}-shadow)`} />;
}
function Ball({ cx, cy, r, from, to, id, name }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-${name}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-${name})`} />
      <ellipse cx={cx - r * 0.35} cy={cy - r * 0.4} rx={r * 0.3} ry={r * 0.18} fill="#fff" opacity="0.55" />
    </>
  );
}
function Sparkle({ x, y, s = 1, color = "#fff" }) {
  return <path d={`M${x} ${y - 7 * s} L${x + 2 * s} ${y - 2 * s} L${x + 7 * s} ${y} L${x + 2 * s} ${y + 2 * s} L${x} ${y + 7 * s} L${x - 2 * s} ${y + 2 * s} L${x - 7 * s} ${y} L${x - 2 * s} ${y - 2 * s} Z`} fill={color} opacity="0.9" />;
}

function Medical({ id }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-heart`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff7a93" /><stop offset="0.55" stopColor="#f43f5e" /><stop offset="1" stopColor="#9f1239" />
        </linearGradient>
        <linearGradient id={`${id}-heartSide`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#be123c" /><stop offset="1" stopColor="#881337" />
        </linearGradient>
        <linearGradient id={`${id}-pill`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e0f2fe" /><stop offset="0.5" stopColor="#ffffff" /><stop offset="0.5" stopColor="#38bdf8" /><stop offset="1" stopColor="#0284c7" />
        </linearGradient>
      </defs>
      <Shadow cx={120} cy={178} rx={70} id={id} />
      {/* the heart's depth, then its face */}
      <path d="M120 170 C70 135 40 108 40 76 C40 52 58 36 80 36 C98 36 112 46 120 60 C128 46 142 36 160 36 C182 36 200 52 200 76 C200 108 170 135 120 170 Z" fill={`url(#${id}-heartSide)`} transform="translate(6 7)" />
      <path d="M120 170 C70 135 40 108 40 76 C40 52 58 36 80 36 C98 36 112 46 120 60 C128 46 142 36 160 36 C182 36 200 52 200 76 C200 108 170 135 120 170 Z" fill={`url(#${id}-heart)`} />
      <path d="M62 62 C68 50 82 46 92 50" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.6" />
      {/* the white cross badge */}
      <rect x="96" y="78" width="48" height="48" rx="12" fill="#9f1239" opacity="0.35" transform="translate(3 4)" />
      <rect x="96" y="78" width="48" height="48" rx="12" fill="#fff" />
      <path d="M114 88 h12 v10 h10 v12 h-10 v10 h-12 v-10 h-10 v-12 h10 z" fill="#f43f5e" />
      {/* a pulse line */}
      <path d="M22 120 h30 l8 -16 l10 30 l8 -14 h18" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.85" />
      {/* a capsule */}
      <g transform="rotate(-35 196 140)">
        <rect x="176" y="130" width="44" height="20" rx="10" fill={`url(#${id}-pill)`} />
        <rect x="180" y="133" width="14" height="4" rx="2" fill="#fff" opacity="0.8" />
      </g>
      <Ball cx={204} cy={36} r={11} from="#fecdd3" to="#fb7185" id={id} name="b1" />
      <Sparkle x={34} y={40} s={1.1} />
      <Sparkle x={214} y={96} s={0.8} />
    </>
  );
}

function Travel({ id }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-globe`} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#7dd3fc" /><stop offset="0.6" stopColor="#0ea5e9" /><stop offset="1" stopColor="#075985" />
        </radialGradient>
        <linearGradient id={`${id}-land`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#86efac" /><stop offset="1" stopColor="#16a34a" />
        </linearGradient>
        <linearGradient id={`${id}-case`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fdba74" /><stop offset="1" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <Shadow cx={112} cy={180} rx={66} id={id} />
      <circle cx="112" cy="100" r="66" fill={`url(#${id}-globe)`} />
      <clipPath id={`${id}-clip`}><circle cx="112" cy="100" r="66" /></clipPath>
      <g clipPath={`url(#${id}-clip)`} fill={`url(#${id}-land)`}>
        <path d="M60 58 c14 -10 34 -8 40 4 c6 12 -8 18 -4 30 c4 12 -10 22 -22 16 c-12 -6 -6 -20 -18 -26 c-10 -6 -6 -18 4 -24 z" />
        <path d="M128 92 c12 -6 30 -2 36 10 c6 12 -4 30 -18 34 c-12 4 -16 -8 -24 -14 c-8 -6 -6 -24 6 -30 z" />
        <path d="M138 44 c10 -4 22 0 24 8 c2 8 -10 10 -18 8 c-8 -2 -14 -12 -6 -16 z" />
      </g>
      <ellipse cx="88" cy="66" rx="20" ry="12" fill="#fff" opacity="0.35" />
      {/* the flight path and plane */}
      <path d="M30 128 C60 176 170 176 206 92" stroke="#fff" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round" fill="none" opacity="0.9" />
      <g transform="translate(200 78) rotate(-55)">
        <path d="M0 -18 C4 -18 5 -12 5 -6 L5 0 L22 10 L22 15 L5 9 L4 20 L10 25 L10 29 L0 26 L-10 29 L-10 25 L-4 20 L-5 9 L-22 15 L-22 10 L-5 0 L-5 -6 C-5 -12 -4 -18 0 -18 Z" fill="#fff" />
        <path d="M0 -18 C4 -18 5 -12 5 -6 L5 0 L0 -2 Z" fill="#cbd5e1" />
      </g>
      {/* a suitcase */}
      <g transform="translate(166 132)">
        <rect x="4" y="6" width="44" height="40" rx="8" fill="#9a3412" />
        <rect x="0" y="2" width="44" height="40" rx="8" fill={`url(#${id}-case)`} />
        <rect x="14" y="-6" width="16" height="10" rx="4" fill="none" stroke="#7c2d12" strokeWidth="4" />
        <rect x="12" y="2" width="4" height="40" fill="#fff" opacity="0.5" />
        <rect x="28" y="2" width="4" height="40" fill="#fff" opacity="0.5" />
      </g>
      <Ball cx={34} cy={42} r={10} from="#fef3c7" to="#f59e0b" id={id} name="sun" />
      <Sparkle x={196} y={30} s={1} />
    </>
  );
}

function Jobs({ id }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fbbf24" /><stop offset="1" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id={`${id}-top`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fde68a" /><stop offset="1" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id={`${id}-coin`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fef9c3" /><stop offset="1" stopColor="#eab308" />
        </linearGradient>
      </defs>
      <Shadow cx={112} cy={178} rx={76} id={id} />
      {/* handle */}
      <path d="M88 56 v-14 a10 10 0 0 1 10 -10 h28 a10 10 0 0 1 10 10 v14" fill="none" stroke="#92400e" strokeWidth="9" strokeLinecap="round" />
      {/* box: side face, top face, front face */}
      <path d="M182 74 l16 -12 v92 l-16 14 z" fill="#b45309" />
      <path d="M42 74 l16 -12 h140 l-16 12 z" fill={`url(#${id}-top)`} />
      <rect x="42" y="74" width="140" height="94" rx="6" fill={`url(#${id}-front)`} />
      <rect x="42" y="108" width="140" height="8" fill="#b45309" opacity="0.5" />
      <rect x="100" y="100" width="24" height="22" rx="5" fill="#fff7ed" />
      <rect x="106" y="106" width="12" height="10" rx="3" fill="#d97706" />
      <path d="M52 84 h40" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.55" />
      {/* coins */}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <ellipse cx="206" cy={168 - i * 9} rx="20" ry="7" fill="#a16207" />
          <ellipse cx="206" cy={164 - i * 9} rx="20" ry="7" fill={`url(#${id}-coin)`} />
        </g>
      ))}
      {/* a check badge */}
      <circle cx="52" cy="50" r="18" fill="#15803d" transform="translate(2 3)" />
      <circle cx="52" cy="50" r="18" fill="#22c55e" />
      <path d="M43 50 l6 6 l11 -12" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Ball cx={206} cy={44} r={10} from="#e0e7ff" to="#6366f1" id={id} name="b1" />
      <Sparkle x={176} y={28} s={0.9} />
    </>
  );
}

function Academic({ id }) {
  const book = (y, front, side, top) => (
    <g>
      <path d={`M54 ${y} l18 -12 h120 l-18 12 z`} fill={top} />
      <path d={`M174 ${y} l18 -12 v22 l-18 12 z`} fill={side} />
      <rect x="54" y={y} width="120" height="22" rx="3" fill={front} />
      <rect x="62" y={y + 5} width="104" height="3" rx="1.5" fill="#fff" opacity="0.6" />
    </g>
  );
  return (
    <>
      <defs>
        <linearGradient id={`${id}-cap`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#334155" /><stop offset="1" stopColor="#0f172a" />
        </linearGradient>
      </defs>
      <Shadow cx={122} cy={180} rx={76} id={id} />
      {book(148, "#10b981", "#047857", "#a7f3d0")}
      {book(124, "#6366f1", "#4338ca", "#c7d2fe")}
      {book(100, "#f59e0b", "#b45309", "#fde68a")}
      {/* graduation cap */}
      <path d="M118 86 l-44 -18 l50 -20 l50 20 z" fill="#1e293b" transform="translate(0 4)" />
      <path d="M118 82 l-44 -18 l50 -20 l50 20 z" fill={`url(#${id}-cap)`} />
      <path d="M96 72 v14 c0 8 56 8 56 0 v-14 l-28 11 z" fill="#1e293b" />
      <path d="M170 64 v22" stroke="#f59e0b" strokeWidth="3" />
      <circle cx="170" cy="90" r="5" fill="#f59e0b" />
      {/* a lightbulb idea */}
      <Ball cx={204} cy={50} r={16} from="#fef9c3" to="#facc15" id={id} name="bulb" />
      <rect x="198" y="64" width="12" height="8" rx="2" fill="#94a3b8" />
      <Sparkle x={36} y={52} s={1.1} />
      <Sparkle x={218} y={110} s={0.8} />
      <Ball cx={34} cy={124} r={9} from="#ccfbf1" to="#14b8a6" id={id} name="b1" />
    </>
  );
}

function Relocation({ id }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-roof`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f87171" /><stop offset="1" stopColor="#b91c1c" />
        </linearGradient>
        <linearGradient id={`${id}-wall`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#e0e7ff" />
        </linearGradient>
        <linearGradient id={`${id}-pin`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" /><stop offset="1" stopColor="#6d28d9" />
        </linearGradient>
      </defs>
      <Shadow cx={112} cy={180} rx={80} id={id} />
      {/* house: side wall, front wall, roof faces */}
      <path d="M150 96 l44 -22 v76 l-44 22 z" fill="#c7d2fe" />
      <path d="M50 96 l50 -40 l50 40 v76 h-100 z" fill={`url(#${id}-wall)`} />
      <path d="M40 100 l60 -50 l60 50 l-10 6 l-50 -42 l-50 42 z" fill={`url(#${id}-roof)`} />
      <path d="M100 50 l52 -26 l52 44 l-44 26 z" fill="#991b1b" />
      <path d="M100 50 l52 -26 l52 44 l-10 5 l-46 -38 l-42 21 z" fill="#ef4444" />
      <rect x="86" y="128" width="28" height="44" rx="4" fill="#6366f1" />
      <circle cx="108" cy="152" r="2.5" fill="#fff" />
      <rect x="62" y="108" width="18" height="18" rx="3" fill="#93c5fd" />
      <rect x="120" y="108" width="18" height="18" rx="3" fill="#93c5fd" />
      <path d="M160 116 l22 -11 v16 l-22 11 z" fill="#93c5fd" />
      {/* a map pin */}
      <g transform="translate(186 112)">
        <path d="M0 50 C-18 28 -24 18 -24 6 a24 24 0 0 1 48 0 c0 12 -6 22 -24 44 z" fill="#4c1d95" transform="translate(3 3)" />
        <path d="M0 50 C-18 28 -24 18 -24 6 a24 24 0 0 1 48 0 c0 12 -6 22 -24 44 z" fill={`url(#${id}-pin)`} />
        <circle cx="0" cy="5" r="9" fill="#fff" />
      </g>
      {/* a small heart: family */}
      <path d="M36 58 c-8 -6 -14 -10 -14 -17 c0 -5 4 -8 8 -8 c3 0 5 2 6 4 c1 -2 3 -4 6 -4 c4 0 8 3 8 8 c0 7 -6 11 -14 17 z" fill="#fb7185" />
      <Ball cx={210} cy={28} r={9} from="#fef3c7" to="#f59e0b" id={id} name="b1" />
      <Sparkle x={30} y={140} s={0.9} />
    </>
  );
}

function Study({ id }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-board`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#a78bfa" /><stop offset="1" stopColor="#5b3e96" />
        </linearGradient>
        <linearGradient id={`${id}-paper`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#ede9fe" />
        </linearGradient>
      </defs>
      <Shadow cx={118} cy={180} rx={78} id={id} />
      {/* diploma scroll */}
      <g transform="rotate(-12 120 150)">
        <rect x="58" y="134" width="124" height="30" rx="15" fill="#c4b5fd" />
        <rect x="58" y="130" width="124" height="30" rx="15" fill={`url(#${id}-paper)`} />
        <rect x="112" y="128" width="16" height="34" fill="#f43f5e" />
      </g>
      {/* mortarboard */}
      <path d="M120 98 l-80 -30 l80 -32 l80 32 z" fill="#3b2a66" transform="translate(0 7)" />
      <path d="M120 94 l-80 -30 l80 -32 l80 32 z" fill={`url(#${id}-board)`} />
      <path d="M78 80 v24 c0 14 84 14 84 0 v-24 l-42 16 z" fill="#4c1d95" />
      <path d="M86 58 l34 -13" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.45" />
      <path d="M192 64 v34" stroke="#fbbf24" strokeWidth="3.5" />
      <circle cx="192" cy="102" r="6" fill="#fbbf24" />
      <Ball cx={40} cy={40} r={12} from="#e0f2fe" to="#38bdf8" id={id} name="b1" />
      <Ball cx={212} cy={150} r={9} from="#fef3c7" to="#f59e0b" id={id} name="b2" />
      <Sparkle x={210} y={34} s={1.1} />
      <Sparkle x={30} y={118} s={0.8} />
    </>
  );
}

const ART = { medical: Medical, travel: Travel, jobs: Jobs, academic: Academic, relocation: Relocation, study: Study };

export default function ServiceArt({ kind, className = "" }) {
  const id = useId().replace(/:/g, "");
  const Art = ART[kind] || Study;
  return (
    <svg viewBox="0 0 240 200" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <radialGradient id={`${id}-shadow`}>
          <stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Art id={id} />
    </svg>
  );
}
