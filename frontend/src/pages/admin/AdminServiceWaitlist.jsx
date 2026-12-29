import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { ChevronRight, Mail, MessageSquare, Phone, Search } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import AdminEnquiryCase from "./AdminEnquiryCase";
import { useAuth } from "../../context/AuthContext";
import { isStaff } from "../../lib/roles";
import { ENQUIRY_STATUS_ADMIN, FINAL_ENQUIRY_STATUSES, SERVICE_ADMIN_NAMES, CASE_SERVICES as SERVICES } from "../../lib/services";

// Admin -> Service requests: enquiries about medical treatment, travel, overseas jobs, academic
// careers and relocation, asked on /services/:kind. Each one is a case with a reference
// ("MED-1001"); "?case=<id>" opens it (AdminEnquiryCase). The team aims to reply within
// 2 working days; staff members see only the services an admin gave them; "Overdue" lists open requests nobody has replied to in time.
// (The address and API still say "service-waitlist", from when these services were upcoming.)

const VIEWS = [
  { id: "open", label: "Open" },
  { id: "overdue", label: "Reply overdue" },
  { id: "waiting", label: "Waiting for customer" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
];
const WAYS = { email: "Email", phone: "Phone call", whatsapp: "WhatsApp" };
const when = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });

export default function AdminServiceWaitlist() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const caseId = params.get("case");
  // Staff: only their services (the server shows them nothing else either).
  const services = isStaff(user) ? SERVICES.filter((s) => (user.staffServices || []).includes(s.kind)) : SERVICES;
  const service = services.some((s) => s.kind === params.get("service")) ? params.get("service") : services[0]?.kind || "medical";
  const view = VIEWS.some((v) => v.id === params.get("view")) ? params.get("view") : "open";
  const q = params.get("q") || "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [search, setSearch] = useState(q);
  const [reload, setReload] = useState(0);
  const loadKey = `${service}|${view}|${q}|${page}|${reload}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });

  useEffect(() => {
    if (caseId) return undefined;
    let ignore = false;
    const query = new URLSearchParams({ service, view, page: String(page), ...(q ? { q } : {}) });
    api(`/admin/service-waitlist?${query}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: loadKey, data: null, error: err.message }); });
    return () => { ignore = true; };
  }, [caseId, service, view, q, page, loadKey]);

  const go = (changes) => setParams((p) => {
    const next = new URLSearchParams(p);
    for (const [k, v] of Object.entries(changes)) { if (v) next.set(k, v); else next.delete(k); }
    if (!("page" in changes)) next.delete("page");
    return next;
  });

  if (caseId) {
    return <AdminEnquiryCase id={caseId} onBack={() => go({ case: "" })} onChanged={() => setReload((n) => n + 1)} />;
  }

  const loading = result.key !== loadKey;
  const data = result.data;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink">Service requests</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Free enquiries from the service pages. Open one to reply, ask for information, keep private notes, send an estimate and update its status.
          The aim is a first reply within 2 working days (Sunday to Thursday, not public holidays).
        </p>
      </header>

      {/* One tab per service, with how many requests are open and how many are new */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Service">
        {services.map(({ kind, icon: Icon }) => {
          const counts = data?.counts?.[kind];
          return (
            <button key={kind} type="button" aria-pressed={service === kind} onClick={() => go({ service: kind })}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${service === kind ? "border-brand-text bg-brand-soft text-brand-text" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
              <Icon size={16} aria-hidden="true" /> {SERVICE_ADMIN_NAMES[kind]}
              {counts && <span className="text-xs text-ink-muted">({counts.open ?? counts.total} open{counts.new ? `, ${counts.new} new` : ""})</span>}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Show">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => go({ view: v.id === "open" ? "" : v.id })}
              className={`min-h-10 rounded-full border px-3 text-xs font-medium ${view === v.id ? "border-brand-text bg-brand-soft text-brand-text" : "border-line text-ink-muted hover:border-brand-text"}`}>
              {v.label}
            </button>
          ))}
        </div>
        <form role="search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); go({ q: search.trim() }); }}>
          <label htmlFor="enquiry-search" className="sr-only">Search by reference, name or email</label>
          <input id="enquiry-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="MED-1001, name or email" maxLength={100}
            className="min-h-10 w-56 rounded-lg border border-line bg-surface px-3 text-sm text-ink focus:border-brand-text focus:outline-none focus:ring-2 focus:ring-lavender/40" />
          <button type="submit" className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:border-brand-text">
            <Search size={15} aria-hidden="true" /> Search
          </button>
        </form>
      </div>

      {result.error && !loading && <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{result.error}</p>}
      {loading && <p role="status" className="text-sm text-ink-muted">Loading…</p>}

      {!loading && data && data.entries.length === 0 && (
        <p className="rounded-xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-muted">
          {q ? `No ${SERVICE_ADMIN_NAMES[service].toLowerCase()} requests match “${q}”.` : `No ${VIEWS.find((v) => v.id === view).label.toLowerCase()} requests for ${SERVICE_ADMIN_NAMES[service].toLowerCase()}.`}
        </p>
      )}

      {!loading && data && data.entries.length > 0 && (
        <ul className="space-y-3">
          {data.entries.map((entry) => {
            const final = FINAL_ENQUIRY_STATUSES.includes(entry.status);
            return (
              <li key={entry._id} className={`rounded-xl border border-line border-l-4 bg-surface p-4 ${entry.overdue ? "border-l-danger-text" : entry.status === "new" ? "border-l-warm" : "border-l-line"}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {entry.reference && <span className="mr-2 font-mono text-sm text-ink-muted">{entry.reference}</span>}
                      {entry.name}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
                      <span className="inline-flex items-center gap-1"><Mail size={14} aria-hidden="true" /> {entry.email}</span>
                      {entry.phone && <span className="inline-flex items-center gap-1"><Phone size={14} aria-hidden="true" /> {entry.phone}</span>}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <Badge tone={final ? "muted" : entry.status === "new" ? "warm" : "brand"}>{ENQUIRY_STATUS_ADMIN[entry.status] || entry.status}</Badge>
                    {entry.overdue && <Badge tone="danger">Reply overdue</Badge>}
                    {entry.needsCustomer && !final && <Badge>Waiting for customer</Badge>}
                    <Badge>Reply by {WAYS[entry.contactBy] || "Email"}</Badge>
                    {entry.language === "bn" && <Badge>Bangla</Badge>}
                    <span>Asked {when(entry.createdAt)}</span>
                  </div>
                </div>
                {entry.option && <p className="mt-2 text-sm text-ink"><span className="text-ink-muted">About:</span> <span className="font-medium">{entry.option}</span></p>}
                {entry.message && <p className="mt-2 line-clamp-2 whitespace-pre-line break-words text-sm text-ink">{entry.message}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                  <button type="button" onClick={() => go({ case: entry._id })} aria-label={`Open ${entry.reference || "request"} from ${entry.name}`}
                    className="inline-flex min-h-10 items-center gap-1 rounded-lg bg-brand px-3 font-semibold text-white hover:bg-brand-hover">
                    Open {entry.reference || "request"} <ChevronRight size={15} aria-hidden="true" />
                  </button>
                  {entry.messageCount > 0 && <span className="inline-flex items-center gap-1 text-ink-muted"><MessageSquare size={14} aria-hidden="true" /> {entry.messageCount} message{entry.messageCount === 1 ? "" : "s"}</span>}
                  {entry.assignedTo?.fullName && <span className="text-ink-muted">Handled by {entry.assignedTo.fullName}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {!loading && data && data.pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
          <button type="button" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })} className="min-h-10 rounded-lg border border-line px-3 disabled:opacity-50">Previous</button>
          <span className="text-ink-muted">Page {page} of {data.pages}</span>
          <button type="button" disabled={page >= data.pages} onClick={() => go({ page: String(page + 1) })} className="min-h-10 rounded-lg border border-line px-3 disabled:opacity-50">Next</button>
        </nav>
      )}
    </div>
  );
}
