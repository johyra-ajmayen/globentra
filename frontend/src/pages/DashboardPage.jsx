import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight, BellRing, BookOpen, Bookmark, CalendarClock, Calculator, Compass, Download, FileText, HandHeart, Hourglass, Inbox, ListChecks, MessagesSquare, Mic, Plus, Settings, Target, UserRoundPen, Video,
} from "lucide-react";
import { formatSlot } from "../lib/consultations";
import { applicationStatusTone } from "../lib/applicationOptions";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { SERVICE_CHOICES, wantsStudy } from "../lib/services";
import Badge from "../components/Badge";
import SaveButton from "../components/SaveButton";
import VerifyEmailBanner from "../components/VerifyEmailBanner";
import { flagFor } from "../lib/countries";
import { deadlineInfo } from "../lib/opportunityOptions";
import { requestStatusTone } from "../lib/documentOptions";
import { useLanguage } from "../context/LanguageContext";
import RecommendationList, { RecommendationEmpty } from "../components/RecommendationList";
import { useRecommendations } from "../lib/useRecommendations";
import DeadlineTime from "../components/DeadlineTime";

const STUDIO_REQUESTS = "/document-studio?tab=requests";

// "2 Dec" (or "২ ডিসে" in Bangla)
const fmtDay = (iso, lang) => new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short" });

// ─── small building blocks ──────────────────────────────────────────────────

// One headline number. The whole tile is a link to the page where the number comes from.
const TILE_TONES = {
  brand: { icon: "bg-brand-soft text-brand-text", edge: "from-brand/70" },
  warm: { icon: "bg-warm text-[#282333]", edge: "from-warm" },
  lavender: { icon: "bg-lavender/30 text-brand-text", edge: "from-lavender" },
  deep: { icon: "bg-[#5B3E96] text-white", edge: "from-[#5B3E96]/70" },
};

function StatTile({ label, value, hint, icon: Icon, to, tone = "brand" }) {
  const look = TILE_TONES[tone];
  return (
    <Link
      to={to}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 transition duration-300 hover:-translate-y-0.5 hover:border-brand-text hover:shadow-lg hover:shadow-brand/10 motion-reduce:transform-none"
    >
      <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 bg-linear-to-r ${look.edge} to-transparent`} />
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm text-ink-muted">{label}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${look.icon}`}>
          <Icon size={17} aria-hidden="true" />
        </span>
      </span>
      <span className="mt-2 font-sans text-3xl font-semibold tabular-nums text-ink">{value}</span>
      <span className="mt-1 text-xs text-ink-muted">{hint}</span>
    </Link>
  );
}

// The welcome banner: greeting, one line about where the student stands, quick actions.
function Hero({ firstName, data, study = true }) {
  const { t, n, lang } = useLanguage();
  const [today] = useState(() => new Date());
  let line = t(study ? "dash.intro" : "dash.introServices");
  if (data?.applications.offers) line = t("dash.heroOffer");
  else if (data?.applications.upcomingDeadlines.length === 1) line = t("dash.heroDeadlineOne");
  else if (data?.applications.upcomingDeadlines.length) line = t("dash.heroDeadlines", { count: n(data.applications.upcomingDeadlines.length) });
  else if (study && data && !data.applications.total) line = t("dash.heroStart");
  const action = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition";
  return (
    <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
      <div aria-hidden="true" className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
      <div aria-hidden="true" className="absolute -bottom-20 right-40 h-40 w-40 rounded-full bg-white/5" />
      <div className="relative">
        <p className="text-sm font-semibold uppercase tracking-widest text-white/80">
          {t("dash.eyebrow")} · {today.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("dash.welcome", { name: firstName })}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">{line}</p>
        {study ? (
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to="/opportunities" className={`${action} bg-white text-[#5B3E96] hover:bg-white/90`}>
            <Compass size={16} aria-hidden="true" /> {t("services.studentsCta")}
          </Link>
          <Link to="/document-studio" className={`${action} bg-white/15 text-white hover:bg-white/25`}>
            <Plus size={16} aria-hidden="true" /> {t("dash.docHelp")}
          </Link>
          <Link to="/consultations" className={`${action} bg-white/15 text-white hover:bg-white/25`}>
            <Video size={16} aria-hidden="true" /> {t("user.consultations")}
          </Link>
        </div>
        ) : (
        <div className="mt-5 flex flex-wrap gap-2">
          <Link to="/services" className={`${action} bg-white text-[#5B3E96] hover:bg-white/90`}>
            <HandHeart size={16} aria-hidden="true" /> {t("services.ask")}
          </Link>
          <Link to="/enquiries" className={`${action} bg-white/15 text-white hover:bg-white/25`}>
            <Inbox size={16} aria-hidden="true" /> {t("user.enquiries")}
          </Link>
        </div>
        )}
      </div>
    </section>
  );
}

// Shortcuts to the planning tools.
const TOOLS = [
  { to: "/cost-planner", key: "user.costPlanner", icon: Calculator },
  { to: "/interview-practice", key: "user.interview", icon: Mic },
  { to: "/alerts", key: "user.alerts", icon: BellRing },
  { to: "/document-templates", key: "nav.templates", icon: FileText },
  { to: "/community", key: "nav.community", icon: MessagesSquare },
  { to: "/guidance", key: "footer.faqs", icon: BookOpen },
];

// Tools that help whatever the service (the rest are for studying abroad).
const GENERAL_TOOLS = ["/document-templates", "/community", "/guidance"];

function QuickTools({ study = true }) {
  const { t } = useLanguage();
  return (
    <Panel title={t("dash.tools")}>
      <ul className="grid grid-cols-2 gap-2">
        {TOOLS.filter((tool) => study || GENERAL_TOOLS.includes(tool.to)).map(({ to, key, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex h-full items-center gap-2 rounded-xl border border-line bg-page px-3 py-2.5 text-sm font-medium text-ink transition hover:border-brand-text hover:text-brand-text">
              <Icon size={16} aria-hidden="true" className="shrink-0 text-brand-text" /> {t(key)}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// The top 3 recommendations, or how to get some (feature 1).
function DashboardRecommendations() {
  const { loading, profileSet, items, error } = useRecommendations(3);
  if (loading) return <div className="h-24 animate-pulse rounded-xl bg-line" aria-busy="true" />;
  if (error) return <p role="alert" className="text-sm text-danger-text">{error}</p>;
  return items.length ? <RecommendationList items={items} compact /> : <RecommendationEmpty profileSet={profileSet} />;
}

// "Your next steps" (Phase 1): the 2-3 most urgent things to do now, worked out by the server
// from the person's own data (backend/src/utils/nextSteps.js), most urgent first.
const STEP_ACTIONS = { reply: "next.goReply", finish: "next.goFinish", submit: "next.goSubmit", start: "next.goStart", pay: "next.goPay", save: "next.goSave", track: "next.goTrack" };

function stepText(step, { t, n }) {
  switch (step.key) {
    case "reply": return step.count === 1 ? t("next.replyOne", { title: step.title }) : t("next.replyMany", { count: n(step.count) });
    case "finish": return t("next.finish", { title: step.title, done: n(step.done), total: n(step.total) });
    case "submit": return t("next.submit", { title: step.title });
    case "start": return t("next.start", { title: step.title });
    case "pay": return step.count === 1 ? t("next.payOne") : t("next.payMany", { count: n(step.count) });
    case "save": return t("next.save");
    case "track": return t("next.track");
    default: return "";
  }
}

function NextSteps({ steps }) {
  const lang = useLanguage();
  const { t } = lang;
  const known = steps.filter((step) => STEP_ACTIONS[step.key]);
  return (
    <section aria-labelledby="next-steps" className="mt-6 rounded-2xl border border-line bg-surface p-5">
      <h2 id="next-steps" className="font-sans text-base font-semibold text-ink">{t("next.title")}</h2>
      {known.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">{t("next.allDone")}</p>
      ) : (
        <ol className="mt-3 divide-y divide-line">
          {known.map((step, i) => {
            const deadline = step.deadline ? deadlineInfo(step.deadline, lang, step.deadlineTimeZone) : null;
            return (
              <li key={`${step.key}-${i}`} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${step.key === "reply" ? "bg-danger-bg text-danger-text" : "bg-brand-soft text-brand-text"}`}>
                  {lang.n(i + 1)}
                </span>
                <p className="min-w-0 flex-1 basis-48 text-sm text-ink">{stepText(step, lang)}</p>
                {deadline && <Badge tone={deadline.tone} title={deadline.title}>{deadline.label}</Badge>}
                <Link to={step.to} className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-hover">
                  {t(STEP_ACTIONS[step.key])} <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// "Complete your study profile" (Phase 1): shown until every part is filled in, with what is
// still missing. Hidden while loading or if the profile cannot be loaded (nothing to act on).
function ProfilePrompt() {
  const { t } = useLanguage();
  const [missing, setMissing] = useState([]);
  useEffect(() => {
    let ignore = false;
    api("/account/study-profile")
      .then((d) => { if (!ignore) setMissing(d.status?.missing || []); })
      .catch(() => {});
    return () => { ignore = true; };
  }, []);
  if (!missing.length) return null;
  return (
    <section aria-labelledby="profile-prompt" className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-brand/30 bg-brand-soft p-5">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface text-brand-text">
          <UserRoundPen size={18} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="profile-prompt" className="font-sans text-base font-semibold text-ink">{t("dash.profileTitle")}</h2>
          <p className="mt-0.5 text-sm text-ink-muted">
            {t("dash.profileText", { missing: missing.map((m) => t(`profilePart.${m}`)).join(", ") })}
          </p>
        </div>
      </div>
      <Link to="/settings#study-profile" className="inline-flex items-center gap-1 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
        {t("dash.profileCta")} <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}

// "Talk to an advisor" (Phase 5): the student's next free video consultation, or a way to book one.
// Hidden while loading or if it cannot be loaded (the rest of the dashboard matters more).
function DashboardConsultation() {
  const { t, lang } = useLanguage();
  const [mine, setMine] = useState(null);
  useEffect(() => {
    let ignore = false;
    api("/consultations/mine")
      .then((d) => { if (!ignore) setMine(d); })
      .catch(() => {});
    return () => { ignore = true; };
  }, []);
  if (!mine) return null;
  const next = mine.upcoming;
  return (
      <Panel title={t("dash.consultTitle")} icon={Video} linkTo="/consultations" linkLabel={next ? t("dash.consultOpen") : t("dash.consultBook")}>
        {next ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium text-ink">{formatSlot(next.startsAt, lang)}</p>
              <p className="text-sm text-ink-muted">{t(`consult.topic.${next.topic}`)}</p>
            </div>
            {next.meetingLink ? (
              <a href={next.meetingLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
                <Video size={15} aria-hidden="true" /> {t("consult.join")}<span className="sr-only"> {t("common.newTab")}</span>
              </a>
            ) : (
              <p className="text-sm text-ink-muted">{t("consult.noLinkYet")}</p>
            )}
          </div>
        ) : (
          <EmptyNote>
            <Video size={22} className="mx-auto mb-2 text-brand-text" aria-hidden="true" />
            {t("dash.consultNone")}
          </EmptyNote>
        )}
      </Panel>
  );
}

// The customer's service enquiries (treatment, travel, jobs, academic, relocation): the three most
// recent with their status, or an invitation to ask. Hidden while loading or on an error.
function DashboardEnquiries() {
  const { t } = useLanguage();
  const [list, setList] = useState(null);
  useEffect(() => {
    let ignore = false;
    api("/services/enquiries")
      .then((d) => { if (!ignore) setList(d.enquiries || []); })
      .catch(() => {});
    return () => { ignore = true; };
  }, []);
  if (!list) return null;
  return (
    <Panel title={t("dash.enquiriesTitle")} icon={Inbox} linkTo={list.length ? "/enquiries" : "/services"} linkLabel={list.length ? t("dash.enquiriesOpen") : t("dash.enquiriesAsk")}>
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.slice(0, 3).map((e) => (
            <li key={e.reference} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
              <Link to={`/enquiries/${e.reference}`} className="min-w-0 font-medium text-ink hover:text-brand-text">
                {t(`services.${e.service}.title`)} <span className="font-mono text-xs text-ink-muted">{e.reference}</span>
              </Link>
              <span className="flex flex-wrap gap-1.5">
                {e.needsAction && <Badge tone="warm">{t("enq.needsAction")}</Badge>}
                <Badge tone={["completed", "closed", "cancelled"].includes(e.status) ? "muted" : "brand"}>{t(`enq.status.${e.status}`)}</Badge>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyNote>
          <Inbox size={22} className="mx-auto mb-2 text-brand-text" aria-hidden="true" />
          {t("dash.enquiriesNone")}
        </EmptyNote>
      )}
    </Panel>
  );
}

// The services the person chose (after sign-up or in settings), as shortcuts to each service.
function YourServices({ kinds }) {
  const { t } = useLanguage();
  const chosen = SERVICE_CHOICES.filter((c) => kinds.includes(c.kind));
  return (
    <Panel title={t("dash.yourServices")} icon={Compass} linkTo="/settings#services" linkLabel={t("dash.changeServices")}>
      <ul className="grid gap-2 sm:grid-cols-2">
        {chosen.map(({ kind, icon: Icon, title, to, tile }) => (
          <li key={kind}>
            <Link to={to} className="flex h-full items-center gap-3 rounded-xl border border-line bg-page px-3 py-3 text-sm font-medium text-ink transition hover:border-brand-text hover:text-brand-text">
              <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tile}`}><Icon size={18} /></span>
              <span className="flex-1">{t(title)}</span>
              <ArrowRight size={15} aria-hidden="true" className="text-ink-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-ink-muted">{t("dash.servicesPromise")}</p>
    </Panel>
  );
}

// Visa interview practice (Phase 5): the latest practice's score, or an invitation to practise.
function DashboardInterview() {
  const { t, n, country } = useLanguage();
  const [last, setLast] = useState(undefined); // undefined while loading
  useEffect(() => {
    let ignore = false;
    api("/interview/practices")
      .then((d) => { if (!ignore) setLast(d.practices?.[0] || null); })
      .catch(() => { if (!ignore) setLast(null); });
    return () => { ignore = true; };
  }, []);
  if (last === undefined) return null;
  return (
      <Panel title={t("dash.interviewTitle")} icon={Mic} linkTo="/interview-practice" linkLabel={t("dash.interviewOpen")}>
        <p className="flex items-start gap-2 text-sm text-ink">
          <Mic size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-text" />
          {last ? t("dash.interviewLast", { country: country(last.country), score: n(last.score) }) : t("dash.interviewEmpty")}
        </p>
      </Panel>
  );
}

// Cost planner (Phase 5): the student's saved cost plans, newest first. Shown only when there are some.
function DashboardCostPlans() {
  const { t } = useLanguage();
  const [plans, setPlans] = useState([]);
  useEffect(() => {
    let ignore = false;
    api("/cost-plans")
      .then((d) => { if (!ignore) setPlans(d.plans || []); })
      .catch(() => {});
    return () => { ignore = true; };
  }, []);
  if (!plans.length) return null;
  return (
      <Panel title={t("dash.plansTitle")} icon={Calculator} linkTo="/cost-planner" linkLabel={t("dash.plansOpen")}>
        <ul className="divide-y divide-line">
          {plans.slice(0, 3).map((p) => (
            <li key={p._id} className="py-2.5">
              <Link to={`/cost-planner?plan=${p._id}`} className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-brand-text">
                <Calculator size={15} aria-hidden="true" className="text-brand-text" /> {p.name}
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
  );
}

// A titled card with an optional "see all" link.
function Panel({ title, linkTo, linkLabel, icon: Icon, children }) {
  return (
    <section className="animate-fade-in rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2 font-sans text-base font-semibold text-ink">
          {Icon && <Icon size={17} aria-hidden="true" className="text-brand-text" />}
          {title}
        </h2>
        {linkTo && (
          <Link to={linkTo} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand-text hover:underline">
            {linkLabel} <ArrowRight size={14} aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function EmptyNote({ children }) {
  return <div className="rounded-xl border border-dashed border-line bg-page p-5 text-center text-sm text-ink-muted">{children}</div>;
}

// One opportunity row: flag, title, country/type, deadline badge.
function OpportunityRow({ item, showSave = false }) {
  const lang = useLanguage();
  const { t, country } = lang;
  const deadline = deadlineInfo(item.deadline, lang, item.deadlineTimeZone);
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-page text-xl" aria-hidden="true">
        {flagFor(item.country)}
      </span>
      <div className="min-w-0 flex-1">
        <Link to={`/opportunities/${item._id}`} className="block truncate text-sm font-medium text-ink hover:text-brand-text">
          {item.title}
        </Link>
        <p className="text-xs leading-5 text-ink-muted">
          {country(item.country)}
          {item.type && ` · ${t(`type.${item.type}`)}`}
          {item.deadline && <> · <DeadlineTime value={item.deadline} timeZone={item.deadlineTimeZone} /></>}
        </p>
      </div>
      <Badge tone={deadline.tone} title={deadline.title}>{deadline.label}</Badge>
      {showSave && <SaveButton opportunityId={item._id} title={item.title} />}
    </li>
  );
}

// One tracked application row: status, deadline and how many documents are ready.
function ApplicationRow({ app }) {
  const lang = useLanguage();
  const { t, n, country } = lang;
  const deadline = deadlineInfo(app.deadline, lang, app.deadlineTimeZone);
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
        <ListChecks size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <Link to="/applications" className="block truncate text-sm font-medium text-ink hover:text-brand-text">{app.title}</Link>
        <p className="truncate text-xs text-ink-muted">
          {t(`appStatus.${app.status}`)}
          {app.checklistTotal > 0 && ` · ${t("dash.docsReady", { done: n(app.checklistDone), total: n(app.checklistTotal) })}`}
          {app.country && ` · ${country(app.country)}`}
        </p>
        {app.checklistTotal > 0 && (
          <span aria-hidden="true" className="mt-1.5 block h-1.5 w-full max-w-56 overflow-hidden rounded-full bg-line">
            <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round((app.checklistDone / app.checklistTotal) * 100)}%` }} />
          </span>
        )}
      </div>
      <Badge tone={deadline.tone || applicationStatusTone[app.status]} title={deadline.title}>{deadline.label}</Badge>
    </li>
  );
}

// One document request row.
function RequestRow({ req }) {
  const { t, lang } = useLanguage();
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-text">
        <FileText size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <Link to={STUDIO_REQUESTS} className="block truncate text-sm font-medium text-ink hover:text-brand-text">
          {req.title}
        </Link>
        <p className="truncate text-xs text-ink-muted">
          {t(`service.${req.serviceType}`)}
          {req.documentType && ` · ${t(`docType.${req.documentType}`)}`}
          {` · ${t("templates.updated", { date: fmtDay(req.updatedAt, lang) })}`}
          {req.hasReturnedFile && ` · ${t("dash.fileReady")}`}
        </p>
      </div>
      <Badge tone={requestStatusTone[req.status] || "muted"}>{t(`reqStatus.${req.status}`)}</Badge>
    </li>
  );
}

// ─── page ───────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuth();
  const { t, n } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  // The answer remembers which load it belongs to, so "loading" needs no manual switch.
  const [result, setResult] = useState({ key: -1, data: null, error: "" });
  const loading = result.key !== reloadKey;

  useEffect(() => {
    let ignore = false;
    api("/dashboard")
      .then((data) => { if (!ignore) setResult({ key: reloadKey, data, error: "" }); })
      .catch((err) => { if (!ignore) setResult({ key: reloadKey, data: null, error: err.message }); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const firstName = (user?.fullName || "").split(" ")[0];
  const data = result.data;
  // People who didn't choose Study abroad get their services first, without the study panels.
  const study = wantsStudy(user);

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <Hero firstName={firstName} data={data} study={study} />

      {/* The 2-3 most urgent things to do now (Phase 1) */}
      {!loading && data && <NextSteps steps={data.nextSteps || []} />}

      <VerifyEmailBanner className="mt-6" />
      {study && <ProfilePrompt />}

      {loading && (
        <div className="mt-6 space-y-6" aria-busy="true">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-line" />)}
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="h-72 animate-pulse rounded-2xl bg-line lg:col-span-2" />
            <div className="h-72 animate-pulse rounded-2xl bg-line" />
          </div>
        </div>
      )}

      {!loading && result.error && (
        <div role="alert" className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={() => setReloadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      {!loading && data && !study && (
        <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
          <div className="min-w-0 space-y-6 lg:col-span-2">
            <DashboardEnquiries />
            <YourServices kinds={user.serviceInterests} />
          </div>
          <div className="min-w-0 space-y-6">
            <Panel title={t("dash.yourRequests")} icon={FileText} linkTo={STUDIO_REQUESTS} linkLabel={t("dash.openStudio")}>
              {data.requests.recent.length ? (
                <ul className="divide-y divide-line">
                  {data.requests.recent.map((req) => <RequestRow key={req._id} req={req} />)}
                </ul>
              ) : (
                <EmptyNote>
                  <FileText size={22} className="mx-auto mb-2 text-brand-text" aria-hidden="true" />
                  {t("dash.noRequestsServices")}{" "}
                  <Link to="/document-studio" className="font-semibold text-brand-text hover:underline">{t("dash.startRequest")}</Link>
                </EmptyNote>
              )}
            </Panel>
            <QuickTools study={false} />
          </div>
        </div>
      )}

      {!loading && data && study && (
        <>
          {/* Headline numbers */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile
              tone="brand"
              label={t("dash.saved")}
              value={n(data.saved.count)}
              hint={data.saved.upcomingDeadlines.length ? t("dash.savedClosing", { count: n(data.saved.upcomingDeadlines.length) }) : t("dash.shortlist")}
              icon={Bookmark}
              to="/saved"
            />
            <StatTile
              tone="deep"
              label={t("dash.apps")}
              value={n(data.applications.active + data.applications.waiting)}
              hint={t("dash.appsHint", { active: n(data.applications.active), waiting: n(data.applications.waiting) }) +
                (data.applications.offers ? (data.applications.offers === 1 ? t("dash.offersOne") : t("dash.offersMany", { count: n(data.applications.offers) })) : "")}
              icon={ListChecks}
              to="/applications"
            />
            <StatTile
              tone="warm"
              label={t("dash.requests")}
              value={n(data.requests.pending + data.requests.inReview + data.requests.needsInfo)}
              hint={
                data.requests.needsInfo
                  ? t("dash.waitingReply", { count: n(data.requests.needsInfo) })
                  : t("dash.pendingReview", { pending: n(data.requests.pending), review: n(data.requests.inReview) })
              }
              icon={Hourglass}
              to={STUDIO_REQUESTS}
            />
            <StatTile
              tone="lavender"
              label={t("dash.files")}
              value={n(data.requests.readyFiles)}
              hint={data.requests.completed === 1 ? t("dash.completedOne") : t("dash.completedMany", { count: n(data.requests.completed) })}
              icon={Download}
              to={STUDIO_REQUESTS}
            />
          </div>

          <div className="mt-6 grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
            {/* Main column: applications, recommendations, what is closing soon */}
            <div className="min-w-0 space-y-6 lg:col-span-2">
              <Panel title={t("dash.appDeadlines")} icon={ListChecks} linkTo="/applications" linkLabel={t("dash.myApps")}>
                {data.applications.upcomingDeadlines.length ? (
                  <ul className="divide-y divide-line">
                    {data.applications.upcomingDeadlines.map((app) => <ApplicationRow key={app._id} app={app} />)}
                  </ul>
                ) : (
                  <EmptyNote>
                    <ListChecks size={22} className="mx-auto mb-2 text-brand-text" aria-hidden="true" />
                    {data.applications.total ? t("dash.noAppDeadlines") : t("dash.trackHint")}{" "}
                    <Link to="/applications" className="font-semibold text-brand-text hover:underline">{t("dash.openApps")}</Link>
                  </EmptyNote>
                )}
              </Panel>

              {/* Feature 1: opportunities that fit the student's study profile */}
              <Panel title={t("rec.heading")} icon={Target} linkTo="/recommendations" linkLabel={t("rec.seeAll")}>
                <DashboardRecommendations />
              </Panel>

              {/* Suggestions: real published opportunities closing soon that are not saved yet */}
              {data.closingSoon.length > 0 && (
                <Panel title={t("dash.closingSoon")} icon={CalendarClock} linkTo="/opportunities" linkLabel={t("dash.exploreAll")}>
                  <ul className="divide-y divide-line">
                    {data.closingSoon.map((item) => <OpportunityRow key={item._id} item={item} showSave />)}
                  </ul>
                </Panel>
              )}
            </div>

            {/* Side column: saved deadlines, documents, advisor and tools */}
            <div className="min-w-0 space-y-6">
              <Panel title={t("dash.upcoming")} icon={Bookmark} linkTo="/saved" linkLabel={t("dash.allSaved")}>
                {data.saved.upcomingDeadlines.length ? (
                  <ul className="divide-y divide-line">
                    {data.saved.upcomingDeadlines.map((item) => <OpportunityRow key={item._id} item={item} />)}
                  </ul>
                ) : (
                  <EmptyNote>
                    <CalendarClock size={22} className="mx-auto mb-2 text-brand-text" aria-hidden="true" />
                    {t("dash.noSavedDeadlines")}{" "}
                    <Link to="/opportunities" className="font-semibold text-brand-text hover:underline">{t("dash.findOpps")}</Link>{" "}
                    {t("dash.bookmarkHint")}
                  </EmptyNote>
                )}
              </Panel>

              <Panel title={t("dash.yourRequests")} icon={FileText} linkTo={STUDIO_REQUESTS} linkLabel={t("dash.openStudio")}>
                {data.requests.recent.length ? (
                  <ul className="divide-y divide-line">
                    {data.requests.recent.map((req) => <RequestRow key={req._id} req={req} />)}
                  </ul>
                ) : (
                  <EmptyNote>
                    <FileText size={22} className="mx-auto mb-2 text-brand-text" aria-hidden="true" />
                    {t("dash.noRequests")}{" "}
                    <Link to="/document-studio" className="font-semibold text-brand-text hover:underline">{t("dash.startRequest")}</Link>
                  </EmptyNote>
                )}
              </Panel>

              <DashboardEnquiries />
              <DashboardConsultation />
              <DashboardInterview />
              <DashboardCostPlans />
              <QuickTools />
            </div>
          </div>

          <p className="mt-8 text-center text-xs text-ink-muted">
            {t("dash.confirm")}{" "}
            <Link to="/settings" className="inline-flex items-center gap-1 font-medium text-brand-text hover:underline">
              <Settings size={12} aria-hidden="true" /> {t("dash.settings")}
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
