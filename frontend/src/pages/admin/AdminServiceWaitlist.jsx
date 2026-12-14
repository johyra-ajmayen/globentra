import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { Check, Mail, MessageCircle, Phone, RotateCcw, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import ConfirmDialog from "../../components/ConfirmDialog";
import { SERVICE_ADMIN_NAMES, SERVICES } from "../../lib/services";

// Admin -> Service requests (Phase 6): people who asked for free help with medical treatment,
// travel, overseas jobs, academic careers or relocation, on /services/:kind. Reply within
// 2 working days the way they chose (email, phone call or WhatsApp), then mark it replied.
// (The address and API still say "service-waitlist", from when these services were upcoming.)

const STATUS_VIEWS = [
  { id: "", label: "All" },
  { id: "new", label: "Needs a reply" },
  { id: "contacted", label: "Replied" },
];
const WAYS = { email: "Email", phone: "Phone call", whatsapp: "WhatsApp" };
const when = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
const digits = (phone) => phone.replace(/[^+\d]/g, "");
// wa.me needs the full international number without "+": a Bangladeshi "01…" becomes "8801…".
const whatsappLink = (phone) => {
  const d = phone.replace(/\D/g, "");
  return `https://wa.me/${d.startsWith("0") ? `88${d}` : d}`;
};
const button = "inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:border-brand-text hover:text-brand-text";

export default function AdminServiceWaitlist() {
  const [params, setParams] = useSearchParams();
  const service = SERVICES.some((s) => s.kind === params.get("service")) ? params.get("service") : "medical";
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

  async function setReplied(entry, replied) {
    setBusyId(entry._id);
    setActionError("");
    try {
      await api(`/admin/service-waitlist/${entry._id}`, { method: "PATCH", body: { status: replied ? "contacted" : "new" } });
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
        <h1 className="text-2xl font-bold text-ink">Service requests</h1>
        <p className="mt-1 text-sm text-ink-muted">
          People who asked for free help on a service page. Reply within 2 working days, the way they chose, then mark the request replied.
          Asking again puts a request back in “Needs a reply”.
        </p>
      </header>

      {/* One tab per service, with how many requests and how many still need a reply */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Service">
        {SERVICES.map(({ kind, icon: Icon }) => {
          const counts = data?.counts?.[kind];
          return (
            <button key={kind} type="button" aria-pressed={service === kind} onClick={() => go({ service: kind })}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${service === kind ? "border-brand-text bg-brand-soft text-brand-text" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
              <Icon size={16} aria-hidden="true" /> {SERVICE_ADMIN_NAMES[kind]}
              {counts && <span className="text-xs text-ink-muted">({counts.total}{counts.new ? `, ${counts.new} to reply` : ""})</span>}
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
          No {status === "contacted" ? "replied " : status === "new" ? "unanswered " : ""}requests for {SERVICE_ADMIN_NAMES[service].toLowerCase()} yet.
        </p>
      )}

      {!loading && data && data.entries.length > 0 && (
        <ul className="space-y-3">
          {data.entries.map((entry) => (
            <li key={entry._id} className={`rounded-xl border border-line border-l-4 bg-surface p-4 ${entry.status === "contacted" ? "border-l-line" : "border-l-warm"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{entry.name}</p>
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <span className="inline-flex items-center gap-1 text-ink-muted"><Mail size={14} aria-hidden="true" /> {entry.email}</span>
                    {entry.phone && <span className="inline-flex items-center gap-1 text-ink-muted"><Phone size={14} aria-hidden="true" /> {entry.phone}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <Badge tone="brand">Reply by {WAYS[entry.contactBy] || "Email"}</Badge>
                  {entry.language === "bn" && <Badge>Bangla</Badge>}
                  {entry.status === "contacted" ? <Badge>Replied {entry.contactedAt ? when(entry.contactedAt) : ""}</Badge> : <Badge tone="warm">Needs a reply</Badge>}
                  <span>Asked {when(entry.updatedAt || entry.createdAt)}</span>
                </div>
              </div>
              {entry.option && <p className="mt-2 text-sm text-ink"><span className="text-ink-muted">About:</span> <span className="font-medium">{entry.option}</span></p>}
              {entry.country && <p className="mt-2 text-sm text-ink"><span className="text-ink-muted">Country:</span> {entry.country}</p>}
              {entry.message && <p className="mt-2 whitespace-pre-line break-words rounded-lg bg-page p-3 text-sm text-ink">{entry.message}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={`mailto:${entry.email}?subject=${encodeURIComponent(`GLOBENTRA: your request about ${SERVICE_ADMIN_NAMES[entry.service].toLowerCase()}`)}`} className={button}>
                  <Mail size={15} aria-hidden="true" /> Email {entry.name}
                </a>
                {entry.phone && (
                  <a href={`tel:${digits(entry.phone)}`} className={button}><Phone size={15} aria-hidden="true" /> Call</a>
                )}
                {entry.phone && (
                  <a href={whatsappLink(entry.phone)} target="_blank" rel="noreferrer" className={button}>
                    <MessageCircle size={15} aria-hidden="true" /> WhatsApp<span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )}
                {entry.status === "contacted" ? (
                  <button type="button" disabled={busyId === entry._id} onClick={() => setReplied(entry, false)} className={`${button} disabled:opacity-50`}>
                    <RotateCcw size={15} aria-hidden="true" /> Mark not replied
                  </button>
                ) : (
                  <button type="button" disabled={busyId === entry._id} onClick={() => setReplied(entry, true)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
                    <Check size={15} aria-hidden="true" /> Mark replied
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
        title="Delete this request?"
        message={deleting ? `The ${SERVICE_ADMIN_NAMES[deleting.service].toLowerCase()} request from ${deleting.name} (${deleting.email}) will be deleted.` : ""}
        confirmLabel="Delete"
        danger
        busy={Boolean(deleting && busyId === deleting._id)}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
