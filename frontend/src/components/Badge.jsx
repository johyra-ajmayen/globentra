// Colour tones use our theme roles, so badges work in light and dark mode
const tones = {
  brand: "bg-brand-soft text-brand-text",
  muted: "border border-line bg-page text-ink-muted",
  danger: "bg-danger-bg text-danger-text",
  // Warm accent from the brand palette, used for "closing soon".
  // Dark text keeps it readable in both light and dark mode.
  warm: "bg-warm text-[#282333]",
};

export default function Badge({ tone = "muted", children }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}