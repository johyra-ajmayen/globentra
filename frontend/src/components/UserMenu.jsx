import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ChevronDown, ShieldCheck, LogOut } from "lucide-react";
import { userLinkGroups } from "../lib/navLinks";
import { isStaff, isTeam, teamHome } from "../lib/roles";
import { useLanguage } from "../context/LanguageContext";

// Style shared by every row in the dropdown
// (min-h-10: an easy target for a finger, too).
const itemClass =
  "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink hover:bg-brand-soft hover:text-brand-text";

export default function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null); // points to the menu's outer element

  // Close the menu when clicking outside it or pressing Escape
  useEffect(() => {
    const onClickOutside = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onEscape = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, []);

  const { t } = useLanguage();
  const firstName = user.fullName.split(" ")[0];

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 text-sm text-ink transition hover:border-brand-text"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-xs font-semibold text-white">
          {firstName[0].toUpperCase()}
        </span>
        <span className="max-w-32 truncate">{firstName}</span>
        <ChevronDown size={16} className={`transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        // The top bar stays pinned while the page scrolls, so a list taller than the window could
        // never be scrolled into view: it scrolls inside itself instead (Profile & Settings and
        // Log out are at the bottom).
        <div role="menu" className="absolute right-0 mt-2 max-h-[calc(100dvh-5rem)] w-64 overflow-y-auto overscroll-contain rounded-xl border border-line bg-raised p-1.5 shadow-lg">
          {/* Who is logged in */}
          <div className="px-3 py-2">
            <p className="truncate text-sm font-semibold text-ink">{user.fullName}</p>
            <p className="truncate text-xs text-ink-muted">{user.email}</p>
          </div>
          <div className="my-1 border-t border-line" />

          {/* Shortcut to the admin area (admins) or the team's service requests (staff) */}
          {isTeam(user) && (
            <Link to={teamHome(user)} onClick={() => setOpen(false)} role="menuitem" className={itemClass}>
              <ShieldCheck size={16} /> {t(isStaff(user) ? "nav.teamArea" : "nav.adminDashboard")}
            </Link>
          )}

          {/* The links in labelled groups (plan, documents, account), so the list is easy to scan. */}
          {userLinkGroups.map((group, i) => (
            <div key={group.key} role="group" aria-labelledby={`menu-${group.key}`} className={i > 0 ? "mt-1 border-t border-line pt-1" : ""}>
              <p id={`menu-${group.key}`} className="px-3 pb-0.5 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">{t(group.key)}</p>
              {group.links.map(({ key, to, icon: Icon }) => (
                <Link key={to} to={to} onClick={() => setOpen(false)} role="menuitem" className={itemClass}>
                  <Icon size={16} aria-hidden="true" /> {t(key)}
                </Link>
              ))}
            </div>
          ))}

          <div className="my-1 border-t border-line" />
          <button onClick={onLogout} role="menuitem" className={itemClass}>
            <LogOut size={16} /> {t("nav.logout")}
          </button>
        </div>
      )}
    </div>
  );
}