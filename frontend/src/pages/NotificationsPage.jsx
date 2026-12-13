import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { BellOff, CheckCheck, ChevronRight, Settings } from "lucide-react";
import { api } from "../lib/api";
import { iconFor, timeAgo } from "../lib/notificationIcons";
import { useLanguage } from "../context/LanguageContext";

const DAY = 24 * 60 * 60 * 1000;

// Which day group a notification belongs to: today, yesterday, this week or earlier
// (by the reader's own calendar days).
function dayGroup(iso, now) {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const time = new Date(iso).getTime();
  if (time >= startOfToday.getTime()) return "today";
  if (time >= startOfToday.getTime() - DAY) return "yesterday";
  if (time >= startOfToday.getTime() - 6 * DAY) return "week";
  return "earlier";
}
const GROUPS = ["today", "yesterday", "week", "earlier"];

// Deadline reminders get the warm colour, so they stand out from other updates.
const iconTone = (type) => (type === "application-deadline" ? "bg-warm text-[#282333]" : "bg-brand-soft text-brand-text");

// All of the signed-in person's notifications (newest 100; older ones are removed after 90 days),
// grouped by day, with filters for unread ones and deadline reminders.
export default function NotificationsPage() {
  const navigate = useNavigate();
  const lang = useLanguage();
  const { t, n } = lang;
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, items: [], unread: 0, error: "" });
  const [filter, setFilter] = useState("all"); // "all" | "unread" | "deadlines"
  const [now] = useState(() => Date.now()); // read once (rendering stays pure)
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/notifications?limit=100")
      .then((d) => { if (!ignore) setResult({ key: reloadKey, items: d.notifications, unread: d.unreadCount, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, items: [], unread: 0, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const unreadCount = result.items.filter((note) => !note.readAt).length;
  const deadlineCount = result.items.filter((note) => note.type === "application-deadline").length;
  const shown = result.items.filter((note) =>
    filter === "unread" ? !note.readAt : filter === "deadlines" ? note.type === "application-deadline" : true);

  const markReadHere = (id) =>
    setResult((r) => ({ ...r, items: r.items.map((note) => (note._id === id ? { ...note, readAt: note.readAt || new Date().toISOString() } : note)) }));

  function openItem(note) {
    if (!note.readAt) {
      api(`/notifications/${note._id}/read`, { method: "PATCH" }).catch(() => {});
      markReadHere(note._id);
    }
    if (note.link?.startsWith("/")) navigate(note.link); // internal links only
  }

  async function markAllRead() {
    await api("/notifications/read-all", { method: "POST" }).catch(() => {});
    setResult((r) => ({ ...r, unread: 0, items: r.items.map((note) => ({ ...note, readAt: note.readAt || new Date().toISOString() })) }));
  }

  const filters = [
    ["all", t("notes.all", { count: n(result.items.length) })],
    ["unread", t("notes.unread", { count: n(unreadCount) })],
    ["deadlines", t("notes.deadlines", { count: n(deadlineCount) })],
  ];

  return (
    <div className="mx-auto max-w-3xl px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-ink">{t("bell.label")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("notes.intro")}</p>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button type="button" onClick={markAllRead} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-text transition hover:bg-brand-soft">
              <CheckCheck size={15} aria-hidden="true" /> {t("notes.markAll")}
            </button>
          )}
          <Link to="/settings" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink transition hover:bg-brand-soft">
            <Settings size={14} aria-hidden="true" /> {t("notes.emailSettings")}
          </Link>
        </div>
      </div>

      <div role="group" aria-label={t("notes.show")} className="mt-5 flex flex-wrap gap-2">
        {filters.map(([value, label]) => (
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
        <div className="animate-fade-in mt-5 rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
            <BellOff size={22} aria-hidden="true" />
          </span>
          <p className="mt-3 font-medium text-ink">{filter === "unread" ? t("notes.noUnread") : t("notes.none")}</p>
          <p className="mt-1 text-sm text-ink-muted">{t("notes.emptyText")}</p>
        </div>
      )}

      {!loading && shown.length > 0 && GROUPS.map((group) => {
        const notes = shown.filter((note) => dayGroup(note.createdAt, now) === group);
        if (notes.length === 0) return null;
        return (
          <section key={group} aria-labelledby={`notes-${group}`} className="mt-6">
            <h2 id={`notes-${group}`} className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">{t(`notes.group.${group}`)}</h2>
            <ul className="space-y-2">
              {notes.map((note) => {
                const Icon = iconFor(note.type);
                const unread = !note.readAt;
                return (
                  <li key={note._id} className="animate-fade-in">
                    <button type="button" onClick={() => openItem(note)}
                      className={`group relative flex w-full gap-3 overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0 sm:px-5 ${
                        unread ? "border-brand/30 bg-brand-soft/50" : "border-line bg-surface"
                      }`}>
                      {/* A brand-coloured edge marks unread notifications (also said in words below) */}
                      {unread && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-brand" />}
                      <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconTone(note.type)}`}>
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-3">
                          <span className={`text-sm ${unread ? "font-semibold text-ink" : "text-ink"}`}>{note.title}</span>
                          <span className="shrink-0 text-xs text-ink-muted">{timeAgo(note.createdAt, lang)}</span>
                        </span>
                        {note.message && <span className="mt-1 block text-sm leading-6 text-ink-muted">{note.message}</span>}
                        {unread && <span className="sr-only">{t("notes.unreadSr")}</span>}
                      </span>
                      {note.link?.startsWith("/") && (
                        <ChevronRight size={16} aria-hidden="true" className="mt-3 shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-brand-text" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
