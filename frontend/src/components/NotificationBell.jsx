import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bell, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { iconFor, timeAgo } from "../lib/notificationIcons";

const POLL_MS = 60 * 1000; // check for new notifications once a minute

// The 🔔 with an unread counter and a dropdown of the latest notifications.
// It only appears for signed-in users. align: which side the dropdown opens towards.
export default function NotificationBell({ align = "right" }) {
  const { user } = useAuth();
  const lang = useLanguage();
  const { t, n } = lang;
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [list, setList] = useState({ loaded: false, items: [], error: "" });
  const [ringing, setRinging] = useState(false); // a short ring when the count goes up
  const boxRef = useRef(null);
  const lastCount = useRef(null);

  // The small unread count: on load, every minute, and when the person comes back to the tab.
  // When it grows (not on the first load), the bell rings once so the person notices.
  const refreshCount = useCallback(() => {
    api("/notifications/unread-count").then((d) => {
      if (lastCount.current !== null && d.unreadCount > lastCount.current) setRinging(true);
      lastCount.current = d.unreadCount;
      setUnread(d.unreadCount);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (!user) return;
    refreshCount();
    const timer = setInterval(refreshCount, POLL_MS);
    const onFocus = () => refreshCount();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(timer); window.removeEventListener("focus", onFocus); };
  }, [user, refreshCount]);

  // Close on a click outside or Escape (same behaviour as the user menu).
  useEffect(() => {
    const onClick = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, []);

  if (!user) return null;

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) {
      setList((l) => ({ ...l, error: "" }));
      api("/notifications?limit=8")
        .then((d) => { setList({ loaded: true, items: d.notifications, error: "" }); setUnread(d.unreadCount); })
        .catch((err) => setList({ loaded: true, items: [], error: err.message }));
    }
  }

  async function openItem(note) {
    setOpen(false);
    if (!note.readAt) {
      setUnread((n) => Math.max(0, n - 1));
      api(`/notifications/${note._id}/read`, { method: "PATCH" }).catch(() => {});
    }
    if (note.link?.startsWith("/")) navigate(note.link); // internal links only
  }

  async function markAllRead() {
    await api("/notifications/read-all", { method: "POST" }).catch(() => {});
    setUnread(0);
    setList((l) => ({ ...l, items: l.items.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })) }));
  }

  const label = unread ? t("bell.unread", { count: n(unread) }) : t("bell.label");

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        aria-haspopup="true"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-ink transition hover:bg-brand-soft"
      >
        <Bell size={19} aria-hidden="true" className={ringing ? "animate-bell-ring origin-top" : ""} onAnimationEnd={() => setRinging(false)} />
        {unread > 0 && (
          <span aria-hidden="true" className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold tabular-nums text-white ring-2 ring-page">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        // Phones: pinned below the top bar across the screen, so it can never run off an edge.
        // Larger screens: hangs from the bell, towards `align`.
        <div
          className={`animate-pop-in z-50 overflow-hidden rounded-xl border border-line bg-raised shadow-xl max-sm:fixed max-sm:inset-x-3 max-sm:top-16 sm:absolute sm:mt-2 sm:w-[22rem] ${align === "left" ? "sm:left-0 sm:origin-top-left" : "sm:right-0 sm:origin-top-right"}`}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
            <p className="text-sm font-semibold text-ink">{t("bell.label")}</p>
            {unread > 0 && (
              <button type="button" onClick={markAllRead} className="text-xs font-medium text-brand-text hover:underline">
                {t("notes.markAll")}
              </button>
            )}
          </div>

          <div className="max-h-[60vh] overflow-y-auto">
            {!list.loaded && (
              <p className="flex items-center gap-2 px-4 py-6 text-sm text-ink-muted"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> {t("notes.loading")}</p>
            )}
            {list.loaded && list.error && <p role="alert" className="px-4 py-4 text-sm text-danger-text">{list.error}</p>}
            {list.loaded && !list.error && list.items.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-ink-muted">{t("notes.caughtUp")}</p>
            )}
            <ul>
              {list.items.map((note) => {
                const Icon = iconFor(note.type);
                return (
                  <li key={note._id}>
                    <button
                      type="button"
                      onClick={() => openItem(note)}
                      className={`flex w-full gap-3 px-4 py-3 text-left transition hover:bg-brand-soft ${note.readAt ? "" : "bg-brand-soft/40"}`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                        <Icon size={15} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className={`text-sm ${note.readAt ? "text-ink" : "font-semibold text-ink"}`}>{note.title}</span>
                          {!note.readAt && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" aria-label={t("notes.unreadDot")} />}
                        </span>
                        {note.message && <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-ink-muted">{note.message}</span>}
                        <span className="mt-0.5 block text-[11px] text-ink-muted">{timeAgo(note.createdAt, lang)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line px-4 py-2.5 text-center text-sm font-medium text-brand-text hover:bg-brand-soft">
            {t("notes.seeAll")}
          </Link>
        </div>
      )}
    </div>
  );
}
