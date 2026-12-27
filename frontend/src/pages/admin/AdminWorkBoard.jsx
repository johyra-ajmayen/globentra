import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, FileText, Hourglass, Inbox, LifeBuoy, PencilLine, Sparkles, UserRound, Users, Video } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { isStaff } from "../../lib/roles";
import { ENQUIRY_STATUS_ADMIN, SERVICE_ADMIN_NAMES } from "../../lib/services";

// Admin -> Work board (/admin/work, and /admin/work/<service> for one service's page).
// All team work in one place, from the real cases (backend: controllers/workBoardController.js):
// every open service case sits in ONE column, so nothing is counted twice; "Done" is the last
// 30 days. Below: each person's work, the service's team, and (admins) other waiting work.
// Staff see only their services and their own row.

const COLUMNS = [
  { id: "overdue", label: "Overdue", hint: "No reply within 2 working days", icon: AlertTriangle, tone: "border-danger-text/40 bg-danger-bg/40", text: "text-danger-text" },
  { id: "waitingCheck", label: "Waiting for admin check", hint: "Staff messages not sent yet", icon: ClipboardCheck, tone: "border-warm bg-warm/25", text: "text-ink" },
  { id: "returned", label: "Returned to staff", hint: "Messages that need changes", icon: PencilLine, tone: "border-warm bg-warm/10", text: "text-ink" },
  { id: "new", label: "New", hint: "Not answered yet, still in time", icon: Sparkles, tone: "border-brand/40 bg-brand-soft", text: "text-brand-text" },
  { id: "waitingCustomer", label: "Waiting for customer", hint: "A question or an estimate is with them", icon: Hourglass, tone: "border-line bg-surface", text: "text-ink" },
  { id: "inProgress", label: "In progress", hint: "Being worked on", icon: Clock, tone: "border-line bg-surface", text: "text-ink" },
  { id: "done", label: "Done", hint: "Finished in the last 30 days", icon: CheckCircle2, tone: "border-line bg-page", text: "text-ink-muted" },
];
const SERVICES = Object.keys(SERVICE_ADMIN_NAMES);
const ago = (iso) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};

export default function AdminWorkBoard() {
  const { service: param = "" } = useParams();
  const { user } = useAuth();
  const staff = isStaff(user);
  const service = SERVICES.includes(param) ? param : "";
  const [reloadKey, setReloadKey] = useState(0);
  const loadKey = `${service}|${reloadKey}`;
  const [result, setResult] = useState({ key: "", data: null, error: "" });

  useEffect(() => {
    let ignore = false;
    api(`/admin/work${service ? `?service=${service}` : ""}`)
      .then((data) => { if (!ignore) setResult({ key: loadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ key: loadKey, data: r.data, error: err.message })); });
    return () => { ignore = true; };
  }, [loadKey, service]);

  const loading = result.key !== loadKey;
  const data = result.data;
  const tabs = staff ? (data?.services || user?.staffServices || []) : SERVICES;
  const openTotal = data ? COLUMNS.filter((c) => c.id !== "done").reduce((sum, c) => sum + data.columns[c.id].count, 0) : 0;

  return (
    <div>
      <h1 className="text-2xl font-semibold text-ink">{service ? `Work board · ${SERVICE_ADMIN_NAMES[service]}` : "Work board"}</h1>
      <p className="mb-4 text-sm text-ink-muted">
        {staff ? "Your services' requests by where they stand, and your own work." : "Everything the team is working on, by where it stands: what is overdue, waiting for a check, waiting for the customer, in progress and done."}
      </p>

      <nav aria-label="Services" className="mb-5 flex flex-wrap gap-2">
        {!staff && (
          <Link to="/admin/work" aria-current={!service ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${!service ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
            All services
          </Link>
        )}
        {tabs.map((s) => (
          <Link key={s} to={`/admin/work/${s}`} aria-current={service === s ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${service === s ? "border-brand bg-brand text-white" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
            {SERVICE_ADMIN_NAMES[s]}
            {!service && data?.byService?.[s] && (
              <span className="ml-1 tabular-nums opacity-80">({COLUMNS.filter((c) => c.id !== "done").reduce((sum, c) => sum + data.byService[s][c.id], 0)})</span>
            )}
          </Link>
        ))}
      </nav>

      {result.error && (
        <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">Try again</button>
        </div>
      )}
      {loading && !data && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{COLUMNS.map((c) => <div key={c.id} className="h-40 animate-pulse rounded-xl bg-line" />)}</div>}

      {data && (
        <div className={loading ? "opacity-60" : ""}>
          <p className="mb-3 text-sm text-ink">
            <span className="font-semibold tabular-nums">{openTotal}</span> open request{openTotal === 1 ? "" : "s"}
            {!staff && data.unassigned.open > 0 && <> · <span className="font-semibold tabular-nums">{data.unassigned.open}</span> not given to anyone yet</>}
            {" · "}
            <Link to={`/admin/service-waitlist${service ? `?service=${service}` : ""}`} className="font-medium text-brand-text underline">Open the service requests</Link>
          </p>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((c) => {
              const column = data.columns[c.id];
              const Icon = c.icon;
              return (
                <section key={c.id} aria-labelledby={`col-${c.id}`} className={`flex flex-col rounded-xl border p-3 ${c.tone}`}>
                  <h2 id={`col-${c.id}`} className={`flex items-center justify-between gap-2 font-sans text-sm font-semibold ${c.text}`}>
                    <span className="flex items-center gap-1.5"><Icon size={15} aria-hidden="true" /> {c.label}</span>
                    <span className="rounded-full bg-surface px-2 py-0.5 text-xs tabular-nums text-ink shadow-sm">{column.count}</span>
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">{c.hint}</p>
                  {column.cases.length === 0 ? (
                    <p className="mt-3 text-xs text-ink-muted">Nothing here.</p>
                  ) : (
                    <ul className="mt-2 max-h-72 space-y-1.5 overflow-y-auto pr-1">
                      {column.cases.map((k) => (
                        <li key={k._id}>
                          <Link to={`/admin/service-waitlist?service=${k.service}&case=${k._id}`} className="block rounded-lg bg-surface px-2.5 py-2 text-xs shadow-sm hover:ring-2 hover:ring-brand/30">
                            <span className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-ink">{k.reference}</span>
                              <span className="text-ink-muted">{ago(k.lastActivityAt)}</span>
                            </span>
                            <span className="mt-0.5 block truncate text-ink">{k.name}{!service && <span className="text-ink-muted"> · {SERVICE_ADMIN_NAMES[k.service]}</span>}</span>
                            <span className="mt-0.5 block truncate text-ink-muted">{ENQUIRY_STATUS_ADMIN[k.status] || k.status} · {k.assignedTo ? k.assignedTo.fullName : "not assigned"}</span>
                          </Link>
                        </li>
                      ))}
                      {column.count > column.cases.length && <li className="px-1 text-xs text-ink-muted">and {column.count - column.cases.length} more</li>}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>

          {service && (
            <section aria-labelledby="team-heading" className="mt-6 rounded-xl border border-line bg-surface p-4">
              <h2 id="team-heading" className="flex items-center gap-2 font-sans text-base font-semibold text-ink"><Users size={17} aria-hidden="true" /> {SERVICE_ADMIN_NAMES[service]} team</h2>
              {data.teams[service]?.length ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {data.teams[service].map((p) => <li key={p._id} className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-sm text-ink"><UserRound size={14} aria-hidden="true" /> {p.fullName}</li>)}
                </ul>
              ) : (
                <p className="mt-1 text-sm text-ink-muted">No staff member for this service yet{!staff && <> (give one in <Link to="/admin/users" className="text-brand-text underline">Users</Link>)</>}.</p>
              )}
              <p className="mt-2 text-xs text-ink-muted">Admins can handle every service.</p>
            </section>
          )}

          <section aria-labelledby="people-heading" className="mt-6">
            <h2 id="people-heading" className="mb-2 font-sans text-base font-semibold text-ink">{staff ? "Your work" : "Work per person"}</h2>
            <div className="overflow-x-auto rounded-xl border border-line bg-surface">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-page text-left text-xs text-ink-muted">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">Person</th>
                    <th scope="col" className="px-3 py-2 font-medium">Open, given to them</th>
                    <th scope="col" className="px-3 py-2 font-medium">Overdue</th>
                    <th scope="col" className="px-3 py-2 font-medium">Waiting for check</th>
                    <th scope="col" className="px-3 py-2 font-medium">Returned</th>
                    <th scope="col" className="px-3 py-2 font-medium">Done ({data.doneDays} days)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.people.map((p) => (
                    <tr key={p._id}>
                      <th scope="row" className="px-3 py-2 text-left font-medium text-ink">
                        {p.fullName}
                        <span className="block text-xs font-normal text-ink-muted">{p.role === "staff" ? `Staff · ${p.services.map((s) => SERVICE_ADMIN_NAMES[s]).join(", ")}` : "Admin"}</span>
                      </th>
                      <td className="px-3 py-2 tabular-nums">{p.assigned}</td>
                      <td className={`px-3 py-2 tabular-nums ${p.overdue ? "font-semibold text-danger-text" : ""}`}>{p.overdue}</td>
                      <td className="px-3 py-2 tabular-nums">{p.waitingCheck}</td>
                      <td className={`px-3 py-2 tabular-nums ${p.returned ? "font-semibold" : ""}`}>{p.returned}</td>
                      <td className="px-3 py-2 tabular-nums">{p.done}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {data.other && (
            <section aria-labelledby="other-heading" className="mt-6">
              <h2 id="other-heading" className="mb-2 font-sans text-base font-semibold text-ink">Other work waiting</h2>
              <ul className="grid gap-3 sm:grid-cols-3">
                <li>
                  <Link to="/admin/consultations" className="flex h-full items-start gap-3 rounded-xl border border-line bg-surface p-3 text-sm hover:border-brand-text">
                    <Video size={18} aria-hidden="true" className="mt-0.5 text-brand-text" />
                    <span><span className="font-semibold text-ink">{data.other.consultations.upcoming} upcoming consultation{data.other.consultations.upcoming === 1 ? "" : "s"}</span>
                      <span className="block text-xs text-ink-muted">{data.other.consultations.needsLink} still need{data.other.consultations.needsLink === 1 ? "s" : ""} a video link</span></span>
                  </Link>
                </li>
                {data.other.documents && (
                  <li>
                    <Link to="/admin/documents" className="flex h-full items-start gap-3 rounded-xl border border-line bg-surface p-3 text-sm hover:border-brand-text">
                      <FileText size={18} aria-hidden="true" className="mt-0.5 text-brand-text" />
                      <span><span className="font-semibold text-ink">{(data.other.documents.pending || 0) + (data.other.documents["in-review"] || 0)} Document Studio request(s) to do</span>
                        <span className="block text-xs text-ink-muted">{data.other.documents["needs-info"] || 0} waiting for the customer</span></span>
                    </Link>
                  </li>
                )}
                {data.other.supportOpen !== undefined && (
                  <li>
                    <Link to="/admin/support" className="flex h-full items-start gap-3 rounded-xl border border-line bg-surface p-3 text-sm hover:border-brand-text">
                      <LifeBuoy size={18} aria-hidden="true" className="mt-0.5 text-brand-text" />
                      <span><span className="font-semibold text-ink">{data.other.supportOpen} open support ticket{data.other.supportOpen === 1 ? "" : "s"}</span>
                        <span className="block text-xs text-ink-muted">Waiting for a reply from the team</span></span>
                    </Link>
                  </li>
                )}
              </ul>
            </section>
          )}
          {!data.people.length && <p className="mt-3 flex items-center gap-2 text-sm text-ink-muted"><Inbox size={15} aria-hidden="true" /> No team members yet.</p>}
        </div>
      )}
    </div>
  );
}
