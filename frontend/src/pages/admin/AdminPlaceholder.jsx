import { Link } from "react-router";

// Shown for an admin address that does not exist (e.g. a mistyped or old link).
export default function AdminPlaceholder() {
  return (
    <div className="rounded-xl border border-dashed border-line bg-surface p-10 text-center">
      <h1 className="text-xl font-semibold text-ink">Admin page not found</h1>
      <p className="mt-2 text-sm text-ink-muted">
        This address does not match any admin page. Use the sidebar, or go back to the dashboard.
      </p>
      <Link to="/admin" className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">Admin dashboard</Link>
    </div>
  );
}