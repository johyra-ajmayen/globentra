import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  Plus, Users, GraduationCap, FileText, HelpCircle, LayoutTemplate,
  ArrowRight, ExternalLink, CalendarClock, Sparkles, TrendingUp, Inbox,
  Wallet, ClipboardCheck, Timer, MailCheck, ListChecks, Link2Off, AlarmClock, Hourglass,
} from "lucide-react";
import { formatMoney } from "../../lib/money";
import { CASE_SERVICES as SERVICES, SERVICE_ADMIN_NAMES } from "../../lib/services";

// The reply target, as the dashboard says it (counted in hours until the business calendar is set).
const REPLY_TARGET_LABEL = "2 working days";
import { api, assetUrl } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import Badge from "../../components/Badge";
import { typeLabels, statusLabels, deadlineInfo } from "../../lib/opportunityOptions";
import { typeVisuals } from "../../lib/opportunityVisuals";
import DashboardWelcome from "../../assets/illustrations/DashboardWelcome";
import { StorageMeter, StorageWarning } from "../../components/admin/StorageUsage";
import EmptyStateArt from "../../assets/illustrations/EmptyStateArt";

// "2026-11-17T..." -> "17 Nov 2026"
const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// A small thumbnail for an opportunity row. Uses the real cover when one exists;
// otherwise the same per-type icon and tint as the public cards, so the dashboard
// and the website look like one product.
function OpportunityThumb({ item }) {
  const visual = typeVisuals[item.type] || typeVisuals.scholarship;
  const Icon = visual.icon;
  const src = assetUrl(item.image);

  return (
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line ${visual.tint}`}>
      {src ? (
        <img
          src={src}
          alt=""
          className="h-full w-full object-cover"
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = "none"; }}
        />
      ) : (
        <Icon size={18} className="text-brand-text" aria-hidden="true" />
      )}
    </span>
  );
}

const statusTone = { published: "brand", draft: "warm", archived: "muted" };

// A stat card. Every number comes from the /admin/stats endpoint.
// With "to" it is a link to where the number comes from; without, a plain card.
function StatCard({ icon: Icon, label, value, to, hint }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-ink-muted">{label}</p>
        <Icon size={16} className="text-brand-text/70" aria-hidden="true" />
      </div>
      <p className="mt-1 break-words font-display text-3xl font-semibold tabular-nums text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-ink-muted">{hint}</p>}
    </>
  );
  const className = "rounded-xl border border-line bg-surface p-4";
  return to ? (
    <Link to={to} className={`group ${className} transition hover:border-brand-text/60 hover:shadow-md`}>{body}</Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

// "BDT 4,500" or "BDT 4,500 + USD 20" (each currency is added up separately).
const moneyList = (rows) => (rows?.length ? rows.map((r) => formatMoney(r.amount, r.currency)).join(" + ") : formatMoney(0));
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [statsData, usersData] = await Promise.all([
        api("/admin/stats"),
        api("/admin/users?page=1"),
      ]);
      setStats(statsData.stats);
      setRecent(usersData.users.slice(0, 5));
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const retry = () => {
    setError("");
    setLoading(true);
    load();
  };

  const firstName = user?.fullName?.split(" ")[0] || "there";
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  // KPI cards, all from real counts.
  const kpis = stats && [
    {
      icon: GraduationCap,
      label: "Published opportunities",
      value: stats.opportunities.published,
      hint: `${stats.opportunities.total} in total`,
      to: "/admin/opportunities?status=published",
    },
    {
      icon: FileText,
      label: "Drafts in progress",
      value: stats.opportunities.draft,
      hint: "Not visible to the public",
      to: "/admin/opportunities?status=draft",
    },
    {
      icon: Users,
      label: "Registered users",
      value: stats.totalUsers,
      hint: `${stats.admins} admin${stats.admins === 1 ? "" : "s"}`,
      to: "/admin/users",
    },
    {
      icon: TrendingUp,
      label: "New this week",
      value: stats.newThisWeek,
      hint: "Sign-ups in the last 7 days",
      to: "/admin/users",
    },
  ];

  // Second row: services, payments and engagement (Module 13). All totals across everyone.
  const insights = stats?.business && [
    {
      icon: Wallet,
      label: "Revenue",
      value: moneyList(stats.business.revenue),
      hint: `Last 30 days: ${moneyList(stats.business.revenueLast30Days)} · ${plural(stats.business.orders.pending, "order")} awaiting payment`,
      to: "/admin/orders",
    },
    {
      icon: ClipboardCheck,
      label: "Reviews to work on",
      value: stats.reviews.pending + stats.reviews["in-review"],
      hint: `${stats.reviews.pending} new · ${stats.reviews["in-review"]} in review · ${stats.reviews["needs-info"]} waiting on applicant`,
      to: "/admin/documents?tab=requests",
    },
    {
      icon: Timer,
      label: "Average time to complete",
      value: stats.reviews.avgDaysToComplete === null ? "—" : `${stats.reviews.avgDaysToComplete} d`,
      hint: stats.reviews.completedLast90Days
        ? `From submission to completion · ${plural(stats.reviews.completedLast90Days, "review")} in 90 days`
        : "No reviews completed in the last 90 days",
      to: "/admin/documents?tab=requests",
    },
    {
      icon: MailCheck,
      label: "Verified emails",
      value: stats.applicants ? `${Math.round((stats.verifiedApplicants / stats.applicants) * 100)}%` : "—",
      hint: `${stats.verifiedApplicants} of ${plural(stats.applicants, "applicant")}`,
      to: "/admin/users",
    },
    {
      icon: ListChecks,
      label: "Tracked applications",
      value: stats.applications.total,
      hint: `${stats.applications.inProgress} in progress · ${stats.applications.awaitingDecision} awaiting a decision · ${plural(stats.applications.offers, "offer")}`,
    },
  ];

  // Status split for the small stacked bar. Guard against a zero total.
  const statusTotal = stats
    ? stats.opportunities.published + stats.opportunities.draft + stats.opportunities.archived
    : 0;
  const statusParts = stats && [
    { key: "published", value: stats.opportunities.published, className: "bg-brand" },
    { key: "draft", value: stats.opportunities.draft, className: "bg-warm" },
    { key: "archived", value: stats.opportunities.archived, className: "bg-lavender/60" },
  ];

  const maxType = stats?.byType?.length ? Math.max(...stats.byType.map((t) => t.count), 1) : 1;

  const docsHint = stats?.documents
    ? `${stats.documents.templatesActive} active · ${stats.documents.requestsPending} pending reviews`
    : "Templates & review queue";

  const quickActions = [
    { label: "New opportunity", to: "/admin/opportunities/new", icon: Plus, hint: "Add a listing" },
    { label: "Homepage", to: "/admin/homepage", icon: LayoutTemplate, hint: "Edit hero & featured" },
    { label: "Documents", to: "/admin/documents", icon: FileText, hint: docsHint },
    { label: "Document reviews", to: "/admin/documents?tab=requests", icon: HelpCircle, hint: "Check, correct & draft" },
  ];

  return (
    <div>
      {/* Welcome header */}
      <section className="relative mb-6 overflow-hidden rounded-2xl bg-brand text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-25"
          style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "22px 22px" }}
        />
        <div className="relative grid items-center gap-4 p-6 md:grid-cols-[1fr_auto] md:p-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-white/70">{today}</p>
            <h1 className="mt-1 font-display text-2xl font-semibold md:text-3xl">
              Welcome back, {firstName}.
            </h1>
            <p className="mt-1 max-w-xl text-sm leading-6 text-white/80">
              {loading || !stats
                ? "Loading the latest numbers from the database…"
                : `${stats.opportunities.published} published opportunit${stats.opportunities.published === 1 ? "y" : "ies"}, ${stats.opportunities.draft} draft${stats.opportunities.draft === 1 ? "" : "s"} and ${stats.totalUsers} registered user${stats.totalUsers === 1 ? "" : "s"}.`}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/admin/opportunities/new"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-[#7653B8] transition hover:bg-white/90"
              >
                <Plus size={15} aria-hidden="true" /> New opportunity
              </Link>
              <Link
                to="/opportunities"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/40 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                View public site <ExternalLink size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
          <DashboardWelcome className="hidden h-40 w-72 md:block" />
        </div>
      </section>

      {error && (
        <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>Could not load the dashboard: {error}</span>
          <button onClick={retry} className="font-semibold underline">Try again</button>
        </div>
      )}

      {/* Phase 4: the database is getting full (from 80%) */}
      <StorageWarning storage={stats?.storage} />

      {/* Official links that need a look (Module 21) */}
      {stats?.links?.problems > 0 && (
        <Link
          to="/admin/opportunities?link=problems"
          className="mb-5 flex items-center gap-3 rounded-xl border border-line bg-brand-soft px-4 py-3 text-sm text-ink transition hover:border-brand-text/60"
        >
          <Link2Off size={18} aria-hidden="true" className="shrink-0 text-brand-text" />
          <span>
            <span className="font-semibold">
              {stats.links.problems} official link{stats.links.problems === 1 ? " needs" : "s need"} a look
            </span>
            {stats.links.unchecked > 0 && <>{" "}<span className="text-ink-muted">· {stats.links.unchecked} not checked yet</span></>}
          </span>
          <ArrowRight size={15} aria-hidden="true" className="ml-auto shrink-0 text-ink-muted" />
        </Link>
      )}

      {/* Quick actions */}
      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">Quick actions</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map(({ label, to, icon: Icon, hint }) => (
            <Link
              key={label}
              to={to}
              className="group flex items-center gap-3 rounded-xl border border-line bg-surface p-3 transition hover:border-brand-text/60 hover:shadow-md"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
                <Icon size={17} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-ink">{label}</span>
                <span className="block truncate text-[11px] text-ink-muted">{hint}</span>
              </span>
              <ArrowRight size={15} aria-hidden="true" className="ml-auto shrink-0 text-ink-muted transition group-hover:translate-x-0.5 group-hover:text-brand-text" />
            </Link>
          ))}
        </div>
      </section>

      {/* Service enquiries (the six-service cases): what needs the team first */}
      {stats?.enquiries && (
        <section aria-labelledby="dash-enquiries" className="mb-6">
          <h2 id="dash-enquiries" className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">Service enquiries</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={Inbox} label="Open enquiries" value={stats.enquiries.open} hint="Not completed, closed or cancelled" />
            <StatCard icon={Sparkles} label="New, not looked at" value={stats.enquiries.new} hint="Reply within 2 working days" />
            <StatCard icon={AlarmClock} label="Reply overdue" value={stats.enquiries.overdue} hint={`No reply after ${REPLY_TARGET_LABEL}`} />
            <StatCard icon={Hourglass} label="Waiting for the customer" value={stats.enquiries.waiting} hint="A question or an estimate to answer" />
          </div>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Open enquiries per service">
            {SERVICES.map(({ kind }) => (
              <li key={kind}>
                <Link to={`/admin/service-waitlist?service=${kind}`}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-3 text-xs font-medium text-ink hover:border-brand-text hover:text-brand-text">
                  {SERVICE_ADMIN_NAMES[kind]} <span className="rounded-full bg-brand-soft px-2 py-0.5 font-semibold text-brand-text">{stats.enquiries.byService[kind] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Key numbers */}
      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">At a glance</h2>
        {loading ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-line" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(kpis || []).map((kpi) => <StatCard key={kpi.label} {...kpi} />)}
          </div>
        )}
        {/* Feature 3: what the automatic daily check last did */}
        {stats && (
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
            <Timer size={13} aria-hidden="true" />
            {stats.dailyCheck?.lastRunAt ? (
              <>
                <span>
                  Daily check {new Date(stats.dailyCheck.lastRunAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}:{" "}
                  {stats.dailyCheck.lastResult
                    ? `${plural(stats.dailyCheck.lastResult.checked, "official link")} checked, ${stats.dailyCheck.lastResult.newlyBroken} newly broken, ${plural(stats.dailyCheck.lastResult.archived, "expired listing")} archived.`
                    : "running…"}
                </span>
                <span>Listings are archived {stats.dailyCheck.archiveAfterDays ? `${stats.dailyCheck.archiveAfterDays} days after their deadline` : "never (turned off)"}.</span>
              </>
            ) : (
              <span>The automatic daily check (official links, expired listings) has not run yet. It runs while the server is awake.</span>
            )}
          </p>
        )}
        {stats && <StorageMeter storage={stats.storage} />}
      </section>

      {/* Services & engagement */}
      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-muted">Services &amp; engagement</h2>
        {loading ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-line" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {(insights || []).map((card) => <StatCard key={card.label} {...card} />)}
          </div>
        )}
      </section>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Opportunities by type (real aggregation, CSS bars — no chart library) */}
        <section className="rounded-xl border border-line bg-surface p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-sans text-base font-semibold text-ink">Opportunities by type</h2>
            <Link to="/admin/opportunities" className="text-sm font-medium text-brand-text hover:underline">Manage →</Link>
          </div>

          {loading ? (
            <div className="h-32 animate-pulse rounded bg-line" />
          ) : !stats?.byType?.length ? (
            <div className="flex flex-col items-center gap-2 py-4 text-center">
              <EmptyStateArt className="h-20 w-28" />
              <p className="text-sm text-ink-muted">No opportunities yet. Add the first one to see the breakdown.</p>
              <Link to="/admin/opportunities/new" className="text-sm font-semibold text-brand-text hover:underline">Add an opportunity →</Link>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {stats.byType.map((t) => (
                <li key={t.type}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <Link to={`/admin/opportunities?type=${t.type}`} className="text-ink-muted hover:text-brand-text hover:underline">
                      {typeLabels[t.type] || t.type}
                    </Link>
                    <span className="font-medium text-ink">{t.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-page">
                    <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${(t.count / maxType) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Status split */}
          {stats && statusTotal > 0 && (
            <div className="mt-4 border-t border-line pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">By status</p>
              <div className="flex h-2.5 overflow-hidden rounded-full bg-page">
                {statusParts.map((part) => (
                  part.value > 0 && (
                    <span
                      key={part.key}
                      className={part.className}
                      style={{ width: `${(part.value / statusTotal) * 100}%` }}
                      title={`${statusLabels[part.key]}: ${part.value}`}
                    />
                  )
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                {statusParts.map((part) => (
                  <span key={part.key} className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className={`h-2 w-2 rounded-full ${part.className}`} />
                    {statusLabels[part.key]} <span className="font-medium text-ink">{part.value}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Closing soon — published records with a deadline in the next 30 days */}
        <section className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="inline-flex items-center gap-1.5 font-sans text-base font-semibold text-ink">
              <CalendarClock size={16} aria-hidden="true" className="text-brand-text" /> Closing soon
            </h2>
            <Link to="/admin/opportunities?deadline=soon" className="text-sm font-medium text-brand-text hover:underline">View →</Link>
          </div>

          {loading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-line" />)}
            </div>
          ) : !stats?.closingSoon?.length ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-ink">No published deadlines in the next 30 days</p>
              <p className="mt-1 text-xs text-ink-muted">Published opportunities with a near deadline will appear here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {stats.closingSoon.map((item) => {
                const deadline = deadlineInfo(item.deadline, undefined, item.deadlineTimeZone);
                return (
                  <li key={item._id}>
                    <Link to={`/admin/opportunities/${item._id}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-brand-soft/40">
                      <OpportunityThumb item={item} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{item.title}</span>
                        <span className="block truncate text-xs text-ink-muted">{item.country || typeLabels[item.type]}</span>
                      </span>
                      <Badge tone={deadline.tone} title={deadline.title}>{deadline.label}</Badge>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent opportunities (latest edited, any status) */}
        <section className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="inline-flex items-center gap-1.5 font-sans text-base font-semibold text-ink">
              <Sparkles size={16} aria-hidden="true" className="text-brand-text" /> Recently edited
            </h2>
            <Link to="/admin/opportunities" className="text-sm font-medium text-brand-text hover:underline">All opportunities →</Link>
          </div>

          {loading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-10 animate-pulse rounded bg-line" />)}
            </div>
          ) : !stats?.recentOpportunities?.length ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <Inbox size={22} aria-hidden="true" className="text-brand-text" />
              <p className="text-sm font-medium text-ink">No opportunities yet</p>
              <Link to="/admin/opportunities/new" className="text-sm font-semibold text-brand-text hover:underline">Create the first opportunity →</Link>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {stats.recentOpportunities.map((item) => (
                <li key={item._id}>
                  <Link to={`/admin/opportunities/${item._id}`} className="flex items-center gap-3 px-4 py-2.5 transition hover:bg-brand-soft/40">
                    <OpportunityThumb item={item} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{item.title}</span>
                      <span className="block truncate text-xs text-ink-muted">
                        {typeLabels[item.type] || item.type}
                        {item.country ? ` · ${item.country}` : ""} · edited {formatDate(item.updatedAt)}
                      </span>
                    </span>
                    <Badge tone={statusTone[item.status] || "muted"}>{statusLabels[item.status] || item.status}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent sign-ups */}
        <section className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="inline-flex items-center gap-1.5 font-sans text-base font-semibold text-ink">
              <Users size={16} aria-hidden="true" className="text-brand-text" /> Recent sign-ups
            </h2>
            <Link to="/admin/users" className="text-sm font-medium text-brand-text hover:underline">View all users →</Link>
          </div>

          {loading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-8 animate-pulse rounded bg-line" />)}
            </div>
          ) : recent.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <Users size={22} aria-hidden="true" className="text-brand-text" />
              <p className="text-sm font-medium text-ink">No users yet</p>
              <p className="text-xs text-ink-muted">New registrations will appear here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((u) => (
                <li key={u._id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold uppercase text-brand-text">
                    {(u.fullName || "?").slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">{u.fullName}</p>
                    <p className="truncate text-xs text-ink-muted">{u.email}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge tone={u.role === "admin" ? "brand" : "muted"}>{u.role}</Badge>
                    <span className="hidden text-xs text-ink-muted sm:inline">{formatDate(u.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
