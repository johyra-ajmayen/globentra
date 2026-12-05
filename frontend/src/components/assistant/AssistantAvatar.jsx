import { useId } from "react";

// The GLOBENTRA AI Assistant's avatar (original artwork): a small globe with a route and a
// sparkle, on the brand gradient. Decorative: the name is always written next to it.
export default function AssistantAvatar({ className = "h-9 w-9" }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={`ga-bg-${id}`} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#8B68D0" />
          <stop offset="1" stopColor="#5B3E96" />
        </linearGradient>
        <clipPath id={`ga-globe-${id}`}><circle cx="22" cy="26" r="12" /></clipPath>
      </defs>
      <circle cx="24" cy="24" r="24" fill={`url(#ga-bg-${id})`} />
      {/* the globe */}
      <circle cx="22" cy="26" r="12" fill="#F3EEFB" />
      <g clipPath={`url(#ga-globe-${id})`} fill="none" stroke="#A88AE0" strokeWidth="1.6">
        <ellipse cx="22" cy="26" rx="5.2" ry="12" />
        <path d="M9 21.5 Q22 18.5 35 21.5 M9 30.5 Q22 33.5 35 30.5" />
      </g>
      <circle cx="22" cy="26" r="12" fill="none" stroke="#FFFFFF" strokeWidth="2.2" />
      {/* the route to the sparkle */}
      <path d="M26 22 C 29 18, 31 15.5, 33.5 14" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="0.1 3.4" />
      {/* the sparkle: the "AI" */}
      <path d="M37 7.5 L38.6 11.4 L42.5 13 L38.6 14.6 L37 18.5 L35.4 14.6 L31.5 13 L35.4 11.4 Z" fill="#E9DCCB" />
    </svg>
  );
}
