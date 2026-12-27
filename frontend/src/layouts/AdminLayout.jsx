import { Suspense, useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Menu, X, Home, LogOut, Settings } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { adminNav } from "../lib/adminNav";
import { isStaff, STAFF_HOME, STAFF_PAGES, staffMayOpen } from "../lib/roles";
import ThemeToggle from "../components/ThemeToggle";
import BrandLoader from "../components/BrandLoader";
import SkipLink from "../components/SkipLink";
import NotificationBell from "../components/NotificationBell";
import Logo from "../components/Logo";
// The sidebar content. Used twice: fixed on large screens, and inside a drawer on phones.
// It lives OUTSIDE AdminLayout so React does not rebuild it on every render.
function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  // Staff see their pages only: the service requests and the work board of their services.
  const staff = isStaff(user);
  const nav = staff
    ? [{ title: "Team", items: adminNav.flatMap((g) => g.items).filter((item) => STAFF_PAGES.includes(item.to)) }]
    : adminNav;

  return (
    <div className="flex h-full flex-col">
      {/* Brand + Admin label */}
      {/* The "Admin" label sits under the logo, so logo, label and bell fit the sidebar's width
          (side by side they spilled over the page heading on laptop screens). */}
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <span className="flex min-w-0 flex-col items-start gap-1">
          <Link to={staff ? STAFF_HOME : "/admin"} onClick={onNavigate} className="font-display text-xl font-semibold text-brand-text">
            <Logo markClassName="h-8 w-8" />
          </Link>
          <span className="rounded bg-brand-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-brand-text">
            {staff ? "Team" : "Admin"}
          </span>
        </span>
        {/* Opens towards the page content (to the right of the sidebar) */}
        {!onNavigate && <NotificationBell align="left" />}
      </div>

      {/* Navigation groups */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label="Admin">
        {nav.map((group) => (
          <div key={group.title}>
            <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {group.title}
            </p>
            {group.items.map(({ label, to, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                // NavLink tells us if this link matches the current page (isActive)
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${
                    isActive
                      ? "bg-brand-soft font-medium text-brand-text"
                      : "text-ink-muted hover:bg-brand-soft hover:text-ink"
                  }`
                }
              >
                <Icon size={17} aria-hidden="true" />
                {label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Bottom area: website link, who is logged in, theme, log out */}
      <div className="space-y-1 border-t border-line p-3">
        <Link to="/" className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-muted hover:bg-brand-soft hover:text-ink">
          <Home size={17} aria-hidden="true" /> View website
        </Link>
        {/* Profile, password and two-step sign-in live on the shared settings page */}
        <Link to="/settings" className="flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-muted hover:bg-brand-soft hover:text-ink">
          <Settings size={17} aria-hidden="true" /> Profile &amp; settings
        </Link>
        <div className="flex items-center justify-between px-3 py-1">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink">{user?.fullName}</p>
            <p className="truncate text-xs text-ink-muted">{user?.email}</p>
          </div>
          <ThemeToggle />
        </div>
        <button onClick={handleLogout} className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-muted hover:bg-brand-soft hover:text-ink">
          <LogOut size={17} aria-hidden="true" /> Log out
        </button>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { user } = useAuth();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false); // phone menu

  // Pressing Escape closes the phone menu
  useEffect(() => {
    const onEscape = (e) => e.key === "Escape" && setDrawerOpen(false);
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, []);

  // Staff opening any other admin page go to their service requests (the server refuses the rest too).
  if (isStaff(user) && !staffMayOpen(location.pathname)) return <Navigate to={STAFF_HOME} replace />;

  return (
    <div className="min-h-screen bg-page">
      <SkipLink />

      {/* Large screens: fixed sidebar on the left */}
      {/* z-30: above the page content, so the bell's dropdown (which opens over the content) is never hidden under it */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 border-r border-line bg-surface lg:block">
        <SidebarContent />
      </aside>

      {/* Phones and tablets: slim top bar with a menu button */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
        <span className="font-display text-lg font-semibold text-brand-text">
          <Logo markClassName="h-7 w-7">
            <span className="ml-2 text-xs font-sans font-semibold uppercase tracking-wide text-ink-muted">Admin</span>
          </Logo>
        </span>
        <span className="flex items-center gap-1">
          <NotificationBell />
          <button
            onClick={() => setDrawerOpen(true)}
            aria-label="Open admin menu"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-brand-soft"
          >
            <Menu size={20} />
          </button>
        </span>
      </header>

      {/* The phone drawer: dark backdrop + sliding panel */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-surface shadow-xl">
            <button
              onClick={() => setDrawerOpen(false)}
              aria-label="Close admin menu"
              className="absolute right-2 top-3 flex h-10 w-10 items-center justify-center rounded-lg text-ink-muted hover:bg-brand-soft"
            >
              <X size={18} />
            </button>
            <SidebarContent onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* Page content. lg:pl-60 leaves room for the fixed sidebar. */}
      <main id="main-content" tabIndex={-1} className="focus:outline-none lg:pl-60">
        <div className="mx-auto max-w-6xl p-4 sm:p-6">
          <Suspense fallback={<BrandLoader />}>
            <Outlet />
          </Suspense>
        </div>
      </main>
    </div>
  );
}