// Shown for admin sections we have not built yet (Opportunities, Templates, Orders...)
export default function AdminPlaceholder() {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface p-10 text-center">
      <h1 className="text-xl font-semibold text-ink">This section is coming soon</h1>
      <p className="mt-2 text-sm text-ink-muted">
        We will build it together in a later step. Use the sidebar to open another section.
      </p>
    </div>
  );
}