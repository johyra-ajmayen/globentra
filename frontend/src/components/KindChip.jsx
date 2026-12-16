// A filter button: icon, kind name and how many listings it has (homepage countries, country pages).
// The whole pill is the button, so a tap anywhere on it works.
export default function KindChip({ active, onClick, icon: Icon, label, count }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-text focus-visible:ring-offset-2 ${
        active ? "border-brand bg-brand text-white" : "border-line bg-raised text-ink hover:border-brand-text/60"
      }`}
    >
      {Icon && <Icon size={16} aria-hidden="true" className="shrink-0" />}
      {label}
      {count != null && <span className={`rounded-full px-2 py-0.5 text-xs ${active ? "bg-white/20" : "bg-brand-soft text-brand-text"}`}>{count}</span>}
    </button>
  );
}
