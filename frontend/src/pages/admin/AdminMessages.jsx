import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Mail, RotateCcw, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";

// Admin -> Messages (Module 31): what people sent through the Contact page.
// Answer by email ("Reply by email" opens the admin's email program), then mark it handled.

const FILTERS = [
  { id: "new", label: "New" },
  { id: "handled", label: "Handled" },
  { id: "", label: "All" },
];
const fmt = (iso) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AdminMessages() {
  const [status, setStatus] = useState("new");
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const loadKey = `${status}|${page}|${reloadKey}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });
  const [open, setOpen] = useState({});
  const [busyId, setBusyId] = useState("");
  const [toDelete, setToDelete] = useState(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let ignore = false;
    const params = new URLSearchParams({ page: String(page) });
    if (status) params.set("status", status);
    api(`/admin/messages?${params}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ key: loadKey, data: r.data, error: err.message })); });
    return () => { ignore = true; };
  }, [loadKey, page, status]);

  const loading = result.key !== loadKey;
  const data = result.data;
  const messages = data?.messages || [];

  async function setHandled(message, handled) {
    setActionError("");
    setBusyId(message._id);
    try {
      await api(`/admin/messages/${message._id}`, { method: "PATCH", body: { status: handled ? "handled" : "new" } });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setBusyId("");
  }

  async function confirmDelete() {
    setActionError("");
    try {
      await api(`/admin/messages/${toDelete._id}`, { method: "DELETE" });
      setReloadKey((k) => k + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setToDelete(null);
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink">Messages</h1>
      <p className="mb-4 text-sm text-ink-muted">Sent through the Contact page. Reply by email, then mark the message as handled.</p>

      <div role="group" aria-label="Filter messages" className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id || "all"}
            type="button"
            aria-pressed={status === f.id}
            onClick={() => { setStatus(f.id); setPage(1); }}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${status === f.id ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`}
          >
            {f.label}
            {data?.counts && <span className="ml-1 tabular-nums opacity-80">({f.id ? data.counts[f.id] : data.counts.new + data.counts.handled})</span>}
          </button>
        ))}
      </div>

      {(result.error || actionError) && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{actionError || result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}

      {loading && !data && <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-lg bg-line" />)}</div>}

      {data && messages.length === 0 && !loading && (
        <div className="rounded-xl border border-dashed border-line bg-surface p-8 text-center">
          <p className="font-medium text-ink">{status === "new" ? "No new messages" : "No messages here"}</p>
          <p className="mt-1 text-sm text-ink-muted">Messages from the Contact page appear here, and admins get a notification.</p>
        </div>
      )}

      {messages.length > 0 && (
        <ul className={`divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface ${loading ? "opacity-60" : ""}`}>
          {messages.map((m) => {
            const isOpen = Boolean(open[m._id]);
            const replyLink = `mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`;
            return (
              <li key={m._id} className="px-4 py-3">
                <div className="flex flex-wrap items-start gap-3">
                  <button
                    type="button"
                    onClick={() => setOpen((o) => ({ ...o, [m._id]: !o[m._id] }))}
                    aria-expanded={isOpen}
                    className="min-w-0 flex-1 basis-64 text-left"
                  >
                    <span className="flex items-center gap-2">
                      {isOpen ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
                      <span className="truncate text-sm font-semibold text-ink">{m.subject}</span>
                      {m.status === "new" ? <Badge tone="warm">New</Badge> : <Badge tone="muted">Handled</Badge>}
                      {m.language === "bn" && <Badge tone="muted">বাংলা</Badge>}
                    </span>
                    <span className="mt-0.5 block truncate pl-6 text-xs text-ink-muted">{m.name} ({m.email}) · {fmt(m.createdAt)}</span>
                  </button>
                  <div className="flex shrink-0 items-center gap-1">
                    <a href={replyLink} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand-soft">
                      <Mail size={14} aria-hidden="true" /> Reply by email
                    </a>
                    {m.status === "new" ? (
                      <button type="button" disabled={busyId === m._id} onClick={() => setHandled(m, true)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-text hover:bg-brand-soft disabled:opacity-50">
                        <CheckCircle2 size={14} aria-hidden="true" /> Mark handled
                      </button>
                    ) : (
                      <button type="button" disabled={busyId === m._id} onClick={() => setHandled(m, false)}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-muted hover:bg-line disabled:opacity-50">
                        <RotateCcw size={14} aria-hidden="true" /> Reopen
                      </button>
                    )}
                    <button type="button" onClick={() => setToDelete(m)} aria-label={`Delete the message "${m.subject}"`} className="rounded-lg p-2 text-danger-text hover:bg-danger-bg">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                {isOpen && (
                  <div className="mt-3 pl-6">
                    <p className="whitespace-pre-line rounded-lg bg-page p-3 text-sm leading-6 text-ink">{m.message}</p>
                    {m.status === "handled" && m.handledAt && (
                      <p className="mt-2 text-xs text-ink-muted">Handled {fmt(m.handledAt)}{m.handledBy?.fullName ? ` by ${m.handledBy.fullName}` : ""}</p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-line px-3 py-1.5 text-ink hover:bg-brand-soft disabled:opacity-40">Previous</button>
          <span className="text-ink-muted">Page {data.page} of {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-line px-3 py-1.5 text-ink hover:bg-brand-soft disabled:opacity-40">Next</button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this message?"
        message={toDelete ? `The message "${toDelete.subject}" from ${toDelete.name} will be removed. This cannot be undone.` : ""}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
