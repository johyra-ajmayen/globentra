import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Check, Mail, Phone, RotateCcw, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { SERVICE_ADMIN_NAMES, UPCOMING_SERVICES } from "../../lib/services";

// Admin -> Service waitlist (Phase 6): people who asked to hear when an upcoming service opens
// (medical treatment, travel, overseas jobs, academic careers, relocation). Contact them by email
// when a service opens, then mark them "contacted".

const STATUS_VIEWS = [
  { id: "", label: "All" },
  { id: "new", label: "Not contacted" },
  { id: "contacted", label: "Contacted" },
];
const when = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

export default function AdminServiceWaitlist() {
  const [params, setParams] = useSearchParams();
  const service = UPCOMING_SERVICES.some((s) => s.kind === params.get("service")) ? params.get("service") : "medical";
  const status = ["new", "contacted"].includes(params.get("status")) ? params.get("status") : "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [reload, setReload] = useState(0);
  const loadKey = `${service}|${status}|${page}|${reload}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });
  const [busyId, setBusyId] = useState("");
  const [actionError, setActionError] = useState("");
  const [deleting, setDeleting] = useState(null);

  useEffect(() => {
    let ignore = false;
    const query = new URLSearchParams({ service, page: String(page), ...(status ? { status } : {}) });
    api(`/admin/service-waitlist?${query}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: loadKey, data: null, error: err.message }); });
    return () => { ignore = true; };
  }, [service, status, page, loadKey]);

  const loading = result.key !== loadKey;
  const data = result.data;
  const go = (changes) => setParams((p) => {
    const next = new URLSearchParams(p);
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); }
    if (!("page" in changes)) next.delete("page");
    return next;
  });

  async function setContacted(entry, contacted) {
    setBusyId(entry._id);
    setActionError("");
    try {
      await api(`/admin/service-waitlist/${entry._id}`, { method: "PATCH", body: { status: contacted ? "contacted" : "new" } });
      setReload((n) => n + 1);
    } catch (err) {
      setActionError(err.message);
    }
    setBusyId("");
  }

  async function remove() {
    setBusyId(deleting._id);
    setActionError("");
    try {
      await api(`/admin/service-waitlist/${deleting._id}`, { method: "DELETE" });
      setDeleting(null);
      setReload((n) => n + 1);
    } catch (err) {
      setActionError(err.message);
      setDeleting(null);
    }
    setBusyId("");
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink">Service waitlist</h1>
        <p className="mt-1 text-sm text-ink-muted">
          People who asked to hear when an upcoming service opens. These services are not offered yet: email them when one opens, then mark them contacted.
        </p>
      </header>

      {/* One tab per service, with how many are waiting */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Service">
        {UPCOMING_SERVICES.map(({ kind, icon: Icon }) => {
          const counts = data?.counts?.[kind];
          return (
            <button key={kind} type="button" aria-pressed={service === kind} onClick={() => go({ service: kind })}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${service === kind ? "border-brand-text bg-brand-soft text-brand-text" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
              <Icon size={16} aria-hidden="true" /> {SERVICE_ADMIN_NAMES[kind]}
              {counts && <span className="text-xs text-ink-muted">({counts.total}{counts.new ? `, ${counts.new} new` : ""})</span>}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Status">
        {STATUS_VIEWS.map((v) => (
          <button key={v.id || "all"} type="button" aria-pressed={status === v.id} onClick={() => go({ status: v.id })}
            className={`min-h-10 rounded-full border px-3 text-xs font-medium ${status === v.id ? "border-brand-text bg-brand-soft text-brand-text" : "border-line text-ink-muted hover:border-brand-text"}`}>
            {v.label}
          </button>
        ))}
      </div>

      {actionError && <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{actionError}</p>}
      {result.error && !loading && <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{result.error}</p>}
      {loading && <p role="status" className="text-sm text-ink-muted">Loading…</p>}

      {!loading && data && data.entries.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-muted">
          Nobody {status === "contacted" ? "has been contacted" : status === "new" ? "is waiting to be contacted" : "has joined"} for {SERVICE_ADMIN_NAMES[service].toLowerCase()} yet.
        </p>
      )}

      {!loading && data && data.entries.length > 0 && (
        <ul className="space-y-3">
          {data.entries.map((entry) => (
            <li key={entry._id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{entry.name}</p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <a href={`mailto:${entry.email}`} className="inline-flex items-center gap-1 text-brand-text hover:underline"><Mail size={14} aria-hidden="true" /> {entry.email}</a>
                    {entry.phone && <a href={`tel:${entry.phone.replace(/[^+\d]/g, "")}`} className="inline-flex items-center gap-1 text-ink hover:underline"><Phone size={14} aria-hidden="true" /> {entry.phone}</a>}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  {entry.language === "bn" && <Badge>Bangla</Badge>}
                  {entry.status === "contacted" ? <Badge tone="brand">Contacted {entry.contactedAt ? when(entry.contactedAt) : ""}</Badge> : <Badge tone="warm">Not contacted</Badge>}
                  <span>Joined {when(entry.createdAt)}</span>
                </div>
              </div>
              {entry.country && <p className="mt-2 text-sm text-ink"><span className="text-ink-muted">Country:</span> {entry.country}</p>}
              {entry.message && <p className="mt-1 whitespace-pre-line break-words text-sm text-ink">{entry.message}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {entry.status === "contacted" ? (
                  <button type="button" disabled={busyId === entry._id} onClick={() => setContacted(entry, false)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-ink hover:border-brand-text disabled:opacity-50">
                    <RotateCcw size={15} aria-hidden="true" /> Mark not contacted
                  </button>
                ) : (
                  <button type="button" disabled={busyId === entry._id} onClick={() => setContacted(entry, true)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
                    <Check size={15} aria-hidden="true" /> Mark contacted
                  </button>
                )}
                <button type="button" disabled={busyId === entry._id} onClick={() => setDeleting(entry)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-danger-text hover:border-danger-text disabled:opacity-50">
                  <Trash2 size={15} aria-hidden="true" /> Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!loading && data && data.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })} className="min-h-10 rounded-lg border border-line px-3 disabled:opacity-50">Previous</button>
          <span className="text-ink-muted">Page {page} of {data.pages}</span>
          <button type="button" disabled={page >= data.pages} onClick={() => go({ page: String(page + 1) })} className="min-h-10 rounded-lg border border-line px-3 disabled:opacity-50">Next</button>
        </nav>
      )}

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete this entry?"
        message={deleting ? `${deleting.name} (${deleting.email}) will be removed from the ${SERVICE_ADMIN_NAMES[deleting.service].toLowerCase()} waitlist.` : ""}
        confirmLabel="Delete"
        danger
        busy={Boolean(deleting && busyId === deleting._id)}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
