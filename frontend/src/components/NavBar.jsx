import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Menu, X, ShieldCheck, LogOut, Moon, Sun } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ASK_FOR_HELP, publicLinks, userLinkGroups } from "../lib/navLinks";
import { isStaff, isTeam, teamHome } from "../lib/roles";
import ThemeToggle from "./ThemeToggle";
import UserMenu from "./UserMenu";
import NotificationBell from "./NotificationBell";
import Logo from "./Logo";
import LanguageToggle from "./LanguageToggle";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";

// One top-bar link: a router Link for pages, a plain <a> for a homepage section (if ever needed)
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
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false); // mobile menu open or closed

  const closeMenu = () => setMenuOpen(false);

  const handleLogout = () => {
    logout();
    closeMenu();
    navigate("/");
  };

  // z-55: the open menus sit above the floating assistant button (z-50), below its chat panel (z-60)
  return (
    <header className="sticky top-0 z-55 border-b border-line bg-page print:hidden">
      <nav className="mx-auto max-w-7xl px-4 py-3 sm:px-6" aria-label={t("nav.main")}>
        <div className="flex items-center justify-between gap-2 sm:gap-4">

          {/* Brand */}
          {/* Slightly smaller on phones, so the whole bar fits a 360px screen. */}
          <Link to="/" className="shrink-0 font-display text-xl font-semibold text-brand-text sm:text-2xl">
            <Logo markClassName="h-8 w-8 sm:h-9 sm:w-9" />
          </Link>

          {/* Page links: large screens only */}
          <div className="hidden items-center gap-5 whitespace-nowrap text-sm text-ink-muted min-[1120px]:flex xl:gap-8">
            {publicLinks.map((link) => (
              <NavItem key={link.key} link={link} className="transition hover:text-brand-text" />
            ))}
          </div>

          {/* Right side: theme toggle, login area, mobile menu button */}
          <div className="flex items-center gap-1 sm:gap-2">
            <LanguageToggle />
            {/* On phones the theme switch is inside the menu, to keep the bar narrow. */}
            <ThemeToggle className="hidden sm:flex" />
            {/* Only shown when signed in (the bell hides itself for visitors) */}
            {!loading && user && <NotificationBell />}

            {/* Login area: large screens only. The free enquiry is the main button (asking is
                free and needs no account); admins work in the admin area instead. Creating an account is
                on the sign-in page ("Create Account") and in the phone menu. */}
            <div className="hidden items-center gap-3 whitespace-nowrap min-[1120px]:flex xl:gap-4">
              {loading ? (
                <div className="h-9 w-32 animate-pulse rounded-full bg-line" />
              ) : user ? (
                <>
                  {!isTeam(user) && (
                    <Link to={ASK_FOR_HELP} className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover">
                      {t("nav.askFree")}
                    </Link>
                  )}
                  <UserMenu user={user} onLogout={handleLogout} />
                </>
              ) : (
                <>
                  <Link to="/login" className="text-sm font-medium text-brand-text hover:underline">
                    {t("nav.signIn")}
                  </Link>
                  <Link to={ASK_FOR_HELP} className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover">
                    {t("nav.askFree")}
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
              className="flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-brand-soft min-[1120px]:hidden"
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          // Inside the pinned top bar: it scrolls by itself when taller than the screen, so the last
          // links (Profile & Settings, Log out) can always be reached.
          <div id="mobile-menu" className="mt-3 max-h-[calc(100dvh-5rem)] space-y-1 overflow-y-auto overscroll-contain border-t border-line pb-2 pt-3 text-sm min-[1120px]:hidden">
            {!isTeam(user) && (
              <Link to={ASK_FOR_HELP} onClick={closeMenu}
                className="mb-2 flex min-h-11 items-center justify-center rounded-full bg-brand px-4 py-2 font-medium text-white hover:bg-brand-hover">
                {t("nav.askFree")}
              </Link>
            )}
            {publicLinks.map((link) => (
              <NavItem key={link.key} link={link} onClick={closeMenu} className="flex min-h-11 items-center rounded-lg px-3 py-2 text-ink hover:bg-brand-soft" />
            ))}

            <button type="button" onClick={toggleTheme}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft sm:hidden">
              {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              {theme === "dark" ? t("theme.toLight") : t("theme.toDark")}
            </button>

            <div className="my-2 border-t border-line" />

            {user ? (
              <>
                <p className="px-3 py-1 text-xs text-ink-muted">{t("nav.signedInAs", { name: user.fullName })}</p>
                {isTeam(user) && (
                  <Link to={teamHome(user)} onClick={closeMenu}
                    className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                    <ShieldCheck size={16} /> {t(isStaff(user) ? "nav.teamArea" : "nav.adminDashboard")}
                  </Link>
                )}
                {userLinkGroups.map((group) => (
                  <div key={group.key} role="group" aria-labelledby={`mobile-${group.key}`}>
                    <p id={`mobile-${group.key}`} className="px-3 pb-0.5 pt-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{t(group.key)}</p>
                    {group.links.map(({ key, to, icon: Icon }) => (
                      <Link key={to} to={to} onClick={closeMenu}
                        className="flex min-h-11 items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
                        <Icon size={16} aria-hidden="true" /> {t(key)}
                      </Link>
                    ))}
                  </div>
                ))}
                <button onClick={handleLogout}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-ink hover:bg-brand-soft">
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