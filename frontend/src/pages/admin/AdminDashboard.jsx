import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import Badge from "../../components/Badge";

// "2026-11-17T..." -> "17 Nov 2026"
const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Loads the numbers and the newest users from our backend.
  // Promise.all asks for both at the same time, which is faster than one after the other.
  const load = useCallback(async () => {
    try {
      const [statsData, usersData] = await Promise.all([
        api("/admin/stats"),
        api("/admin/users?page=1"), // already sorted newest first
      ]);
      setStats(statsData.stats);
      setRecent(usersData.users.slice(0, 5)); // only show the first 5
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }, []);

  // Runs once when the page opens
  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const retry = () => {
    setError("");
    setLoading(true);
    load();
  };

  // The stat boxes as data (same pattern as the homepage sections)
  const items = stats && [
    { label: "Total users", value: stats.totalUsers },
    { label: "Applicants", value: stats.applicants },
    { label: "Admins", value: stats.admins },
    { label: "New this week", value: stats.newThisWeek },
    { label: "Deactivated", value: stats.inactive },
  ];

  return (
    <div>
      {/* Page heading */}
      <div className="mb-5">
        <h1 className="text-2xl font-semibold text-ink">Dashboard</h1>
        <p className="text-sm text-ink-muted">Welcome back, {user?.fullName.split(" ")[0]}. Here is how GLOBENTRA is doing.</p>
      </div>

      {/* Error state, with a way to try again */}
      {error && (
        <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{error}</span>
          <button onClick={retry} className="font-semibold underline">Try again</button>
        </div>
      )}

      {/* Stat boxes (grey pulsing boxes while loading) */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl bg-line" />
            ))
          : items?.map((item) => (
              <div key={item.label} className="rounded-xl border border-line bg-surface p-4">
                <p className="text-xs text-ink-muted">{item.label}</p>
                <p className="mt-1 font-display text-3xl font-semibold text-ink">{item.value}</p>
              </div>
            ))}
      </div>

      {/* Recent sign-ups */}
      <section className="mt-6 rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-sans text-base font-semibold text-ink">Recent sign-ups</h2>
          <Link to="/admin/users" className="text-sm font-medium text-brand-text hover:underline">
            View all users →
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-8 animate-pulse rounded bg-line" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-muted">No users yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((u) => (
              <li key={u._id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{u.fullName}</p>
                  <p className="truncate text-xs text-ink-muted">{u.email}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Badge tone={u.role === "admin" ? "brand" : "muted"}>{u.role}</Badge>
                  <span className="hidden text-xs text-ink-muted sm:inline">{formatDate(u.createdAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}