import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Menu, X, ShieldCheck, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { publicLinks, userLinks } from "../lib/navLinks";
import ThemeToggle from "./ThemeToggle";
import UserMenu from "./UserMenu";
import NotificationBell from "./NotificationBell";
import Logo from "./Logo";
import LanguageToggle from "./LanguageToggle";
import { useLanguage } from "../context/LanguageContext";

// One top-bar link: a router Link for pages, a plain <a> for homepage sections
function NavItem({ link, className, onClick }) {
  const { t } = useLanguage();
  return link.to ? (
    <Link to={link.to} className={className} onClick={onClick}>{t(link.key)}</Link>
  ) : (
    <a href={link.href} className={className} onClick={onClick}>{t(link.key)}</a>
  );
}

const NavBar = () => {
  const { user, loading, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu open or closed

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-page">
      <nav className="mx-auto max-w-7xl px-6 py-3" aria-label={t("nav.main")}>
        <div className="flex items-center justify-between gap-4">

          {/* Brand */}
          <Link to="/" className="font-display text-2xl font-semibold text-brand-text">
            <Logo />
          </Link>

          {/* Page links: large screens only */}
          <div className="hidden items-center gap-8 text-sm text-ink-muted lg:flex">
            {publicLinks.map((link) => (
              <NavItem key={link.key} link={link} className="transition hover:text-brand-text" />
            ))}
          </div>

          {/* Right side: theme toggle, login area, mobile menu button */}
          <div className="flex items-center gap-2">
            <LanguageToggle />
            <ThemeToggle />
            {/* Only shown when signed in (the bell hides itself for visitors) */}
            {!loading && user && <NotificationBell />}

            {/* Login area: large screens only */}
            <div className="hidden items-center gap-4 lg:flex">
              {loading ? (
                <div className="h-9 w-32 animate-pulse rounded-full bg-line" />
              ) : user ? (
                <UserMenu user={user} onLogout={handleLogout} />
              ) : (
                <>
                  <Link to="/login" className="text-sm font-medium text-brand-text hover:underline">
                    {t("nav.signIn")}
                  </Link>
                  <Link
                    to="/register"
                    className="rounded-full bg-brand px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-hover"
                  >
                    {t("nav.getStarted")}
                  </Link>
                </>
              )}
            </div>

            {/* Menu button: phones and tablets only */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              aria-label={menuOpen ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-brand-soft lg:hidden"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div id="mobile-menu" className="mt-3 space-y-1 border-t border-line pt-3 text-sm lg:hidden">
            {publicLinks.map((link) => (
              <NavItem key={link.key} link={link} onClick={closeMenu} className="block rounded-lg px-3 py-2 text-ink hover:bg-brand-soft" />
            ))}

            <div className="my-2 border-t border-line" />

            {user ? (
              <>
                <p className="px-3 py-1 text-xs text-ink-muted">{t("nav.signedInAs", { name: user.fullName })}</p>
                {user.role === "admin" && (
                  <Link to="/admin" onClick={closeMenu}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                    <ShieldCheck size={16} /> {t("nav.adminDashboard")}
                  </Link>
                )}
                {userLinks.map(({ key, to, icon: Icon }) => (
                  <Link key={to} to={to} onClick={closeMenu}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                    <Icon size={16} /> {t(key)}
                  </Link>
                ))}
                <button onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                  <LogOut size={16} /> {t("nav.logout")}
                </button>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link to="/login" onClick={closeMenu}
                  className="rounded-full border border-brand-text py-2 text-center font-medium text-brand-text">
                  {t("nav.signIn")}
                </Link>
                <Link to="/register" onClick={closeMenu}
                  className="rounded-full bg-brand py-2 text-center font-medium text-white">
                  {t("nav.getStarted")}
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