import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Menu, X, ShieldCheck, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { publicLinks, userLinks } from "../lib/navLinks";
import ThemeToggle from "./ThemeToggle";
import UserMenu from "./UserMenu";

const NavBar = () => {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu open or closed

  const closeMenu = () => setMenuOpen(false);

  // Hash links scroll to a homepage section; real paths use <Link> so the app does not reload.
  const isRoute = (href) => href.startsWith("/") && !href.includes("#");

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-page">
      <nav className="mx-auto max-w-7xl px-6 py-3" aria-label="Main">
        <div className="flex items-center justify-between gap-4">

          {/* Brand */}
          <Link to="/" className="font-display text-2xl font-semibold text-brand-text">
            GLOBENTRA<span className="text-lavender">.</span>
          </Link>

          {/* Page links: wide screens only. Below xl the menu button is used,
              because six links plus the account area do not fit on a laptop. */}
          <div className="hidden items-center gap-5 text-sm text-ink-muted xl:flex">
            {publicLinks.map((link) =>
              isRoute(link.href) ? (
                <Link key={link.href} to={link.href} className="transition hover:text-brand-text">
                  {link.label}
                </Link>
              ) : (
                <a key={link.href} href={link.href} className="transition hover:text-brand-text">
                  {link.label}
                </a>
              )
            )}
          </div>

          {/* Right side: theme toggle, login area, mobile menu button */}
          <div className="flex items-center gap-2">
            <ThemeToggle />

            {/* Login area: wide screens only */}
            <div className="hidden items-center gap-4 xl:flex">
              {loading ? (
                // Grey placeholder while we check the saved login (prevents a flicker)
                <div className="h-9 w-32 animate-pulse rounded-full bg-line" />
              ) : user ? (
                <UserMenu user={user} onLogout={handleLogout} />
              ) : (
                <>
                  <Link to="/login" className="text-sm font-medium text-brand-text hover:underline">
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-full bg-brand px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-hover"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>

            {/* Menu button: phones and tablets only */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-brand-soft xl:hidden"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile menu: drawn only when open */}
        {menuOpen && (
          <div id="mobile-menu" className="mt-3 space-y-1 border-t border-line pt-3 text-sm xl:hidden">
            {publicLinks.map((link) =>
              isRoute(link.href) ? (
                <Link key={link.href} to={link.href} onClick={closeMenu}
                  className="block rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                  {link.label}
                </Link>
              ) : (
                <a key={link.href} href={link.href} onClick={closeMenu}
                  className="block rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                  {link.label}
                </a>
              )
            )}

            <div className="my-2 border-t border-line" />

            {user ? (
              <>
                <p className="px-3 py-1 text-xs text-ink-muted">Signed in as {user.fullName}</p>
                {user.role === "admin" && (
                  <Link to="/admin" onClick={closeMenu}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                    <ShieldCheck size={16} /> Admin Dashboard
                  </Link>
                )}
                {userLinks.map(({ label, to, icon: Icon }) => (
                  <Link key={to} to={to} onClick={closeMenu}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                    <Icon size={16} /> {label}
                  </Link>
                ))}
                <button onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                  <LogOut size={16} /> Log out
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link to="/login" onClick={closeMenu}
                  className="rounded-full border border-brand-text py-2 text-center font-medium text-brand-text">
                  Sign In
                </Link>
                <Link to="/register" onClick={closeMenu}
                  className="rounded-full bg-brand py-2 text-center font-medium text-white">
                  Get Started
                </Link>
              </div>
            )}
          </div>
        )}
      </nav>
    </header>
  );
};

export default NavBar;