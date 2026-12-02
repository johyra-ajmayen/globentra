import { useId } from "react";

// The GLOBENTRA logo mark (original artwork): a globe whose doorway is the "entry" to global
// opportunities, with a dotted route and a paper plane leaving it. Brand colours only:
// #7653B8 (brand), #A88AE0 (lavender), #E9DCCB (warm), so it looks the same in light and dark mode.
// Decorative next to the "GLOBENTRA." wordmark, so it is hidden from screen readers.
export function LogoMark({ className = "h-9 w-9" }) {
  const clip = `globe-${useId().replace(/:/g, "")}`; // unique per copy on the page
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={`shrink-0 ${className}`}>
      <defs>
        <clipPath id={clip}><circle cx="29" cy="35" r="20" /></clipPath>
      </defs>
      <circle cx="29" cy="35" r="20" fill="#F3EEFB" />
      <g clipPath={`url(#${clip})`} fill="none" stroke="#A88AE0" strokeWidth="2.2">
        <ellipse cx="29" cy="35" rx="8.5" ry="20" />
        <path d="M7 27 Q29 22 51 27 M7 43 Q29 48 51 43" />
      </g>
      {/* the doorway: the "entry" */}
      <path d="M22.5 55 V45.5 a6.5 6.5 0 0 1 13 0 V55 Z" fill="#E9DCCB" stroke="#7653B8" strokeWidth="2.4" strokeLinejoin="round" />
      <circle cx="29" cy="35" r="20" fill="none" stroke="#7653B8" strokeWidth="4" />
      {/* the route and the paper plane */}
      <path d="M33 33 C 38 25, 42 19, 47 15.5" fill="none" stroke="#7653B8" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 5" />
      <path d="M61 5 L43 12.5 L50.5 15 Z" fill="#7653B8" stroke="#7653B8" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M61 5 L50.5 15 L53 22.5 Z" fill="#A88AE0" stroke="#7653B8" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

// Mark + the existing "GLOBENTRA." wordmark (unchanged font and colours).
export default function Logo({ markClassName = "h-9 w-9", children }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark className={markClassName} />
      <span>GLOBENTRA<span className="text-lavender">.</span>{children}</span>
    </span>
  );
}
