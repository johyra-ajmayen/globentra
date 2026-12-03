import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { BellOff, Settings } from "lucide-react";
import { api } from "../lib/api";
import { iconFor, timeAgo } from "../lib/notificationIcons";
import { useLanguage } from "../context/LanguageContext";

// All of the signed-in person's notifications (newest 100; older ones are removed after 90 days).
export default function NotificationsPage() {
  const navigate = useNavigate();
  const lang = useLanguage();
  const { t, n } = lang;
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, items: [], unread: 0, error: "" });
  const [filter, setFilter] = useState("all"); // "all" | "unread"
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/notifications?limit=100")
      .then((d) => { if (!ignore) setResult({ key: reloadKey, items: d.notifications, unread: d.unreadCount, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, items: [], unread: 0, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const shown = filter === "unread" ? result.items.filter((n) => !n.readAt) : result.items;

  async function openItem(note) {
    if (!note.readAt) {
      api(`/notifications/${note._id}/read`, { method: "PATCH" }).catch(() => {});
    }
    if (note.link?.startsWith("/")) navigate(note.link);
    else setResult((r) => ({ ...r, items: r.items.map((n) => (n._id === note._id ? { ...n, readAt: new Date().toISOString() } : n)) }));
  }

  async function markAllRead() {
    await api("/notifications/read-all", { method: "POST" }).catch(() => {});
    setResult((r) => ({ ...r, unread: 0, items: r.items.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })) }));
  }

  const unreadCount = result.items.filter((n) => !n.readAt).length;

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-ink">{t("bell.label")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("notes.intro")}</p>
        </div>
        <div className="flex items-center gap-3">
          {unreadCount > 0 && (
            <button type="button" onClick={markAllRead} className="text-sm font-medium text-brand-text hover:underline">{t("notes.markAll")}</button>
          )}
          <Link to="/settings" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-brand-soft">
            <Settings size={14} aria-hidden="true" /> {t("notes.emailSettings")}
          </Link>
        </div>
      </div>

      <div role="group" aria-label={t("notes.show")} className="mt-5 flex gap-2">
        {[["all", t("notes.all", { count: n(result.items.length) })], ["unread", t("notes.unread", { count: n(unreadCount) })]].map(([value, label]) => (
          <button key={value} type="button" onClick={() => setFilter(value)} aria-pressed={filter === value}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${filter === value ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
            {label}
          </button>
        ))}
      </div>

      {loading && <ul className="mt-5 space-y-2" aria-busy="true">{[0, 1, 2, 3].map((i) => <li key={i} className="h-16 animate-pulse rounded-xl bg-line" />)}</ul>}

      {!loading && result.error && (
        <div role="alert" className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      {!loading && !result.error && shown.length === 0 && (
        <div className="mt-5 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <BellOff size={26} className="mx-auto text-brand-text" aria-hidden="true" />
          <p className="mt-2 font-medium text-ink">{filter === "unread" ? t("notes.noUnread") : t("notes.none")}</p>
          <p className="mt-1 text-sm text-ink-muted">{t("notes.emptyText")}</p>
        </div>
      )}

      {!loading && shown.length > 0 && (
        <ul className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
          {shown.map((note) => {
            const Icon = iconFor(note.type);
            return (
              <li key={note._id}>
                <button type="button" onClick={() => openItem(note)}
                  className={`flex w-full gap-3 px-5 py-4 text-left transition hover:bg-brand-soft ${note.readAt ? "" : "bg-brand-soft/40"}`}>
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                    <Icon size={17} aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-3">
                      <span className={`text-sm ${note.readAt ? "text-ink" : "font-semibold text-ink"}`}>{note.title}</span>
                      <span className="shrink-0 text-xs text-ink-muted">{timeAgo(note.createdAt, lang)}</span>
                    </span>
                    {note.message && <span className="mt-1 block text-sm leading-6 text-ink-muted">{note.message}</span>}
                    {!note.readAt && <span className="sr-only">{t("notes.unreadSr")}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
