// Category tabs with counts, like the type tabs on the public Explorer.
// facets comes from /admin/opportunities/facets. value is the selected slug ("" = All).
export default function CategoryTabs({ facets, value, onChange }) {
  if (!facets) return null; // not loaded yet

  const tabs = [
    { value: "", label: "All", count: facets.total },
    ...facets.categories.map((c) => ({ value: c.slug, label: c.name, count: c.count })),
  ];
  // Only shown when some entries still have no category, so they are easy to find and fix
  if (facets.uncategorized > 0) tabs.push({ value: "none", label: "No category", count: facets.uncategorized });

  return (
    // On phones the row scrolls sideways (one tidy line). From tablets up it wraps.
    <div
      role="group"
      aria-label="Category"
      className="-mx-1 mb-3 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible"
    >
      {tabs.map((tab) => {
        const active = value === tab.value;
        return (
          <button
            key={tab.value || "all"}
            onClick={() => onChange(tab.value)}
            aria-pressed={active}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-medium transition ${
              active
                ? "border-brand bg-brand text-white"
                : "border-line text-ink hover:border-brand-text hover:text-brand-text"
            }`}
          >
            {tab.label}{" "}
            <span className={active ? "text-white/80" : "text-ink-muted"}>{tab.count}</span>
          </button>
        );
      })}
    </div>
  );
}