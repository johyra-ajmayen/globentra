import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  BadgeCheck, CalendarCheck, CalendarClock, CalendarPlus, CalendarX, Clock, ExternalLink, FileText,
  GraduationCap, HandCoins, Hospital, Loader2, MessageCircle, Plane, Video,
  Briefcase, BookOpenCheck, House, Ticket, Map as MapIcon, Microscope, Search, Wallet, KeyRound,
} from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";
import ConfirmDialog from "../components/ConfirmDialog";
import Badge from "../components/Badge";
import { CONSULTATION_SERVICES, TOPICS_BY_SERVICE, formatSlot, formatSlotDay, formatSlotTime, slotDateParts, slotDayKey } from "../lib/consultations";
import { buildEventIcs, downloadIcs } from "../lib/calendar";
import { SERVICE_CHOICES } from "../lib/services";

// "Book a consultation" (Phase 5): a free video call with a GLOBENTRA advisor.
// With a booking: when it is, the video link once the advisor adds it, add to calendar, cancel.
// Without one: choose the service (study, medical...), then a free time for it, the topic, book.
// ?service=medical in the address chooses the service straight away (links from service pages).
// Times are always in Bangladesh time (lib/consultations.js), as the advisor sets them.

function YourConsultation({ c, onCancelled }) {
  const { t, lang, n } = useLanguage();
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState({ busy: false, error: "" });

  async function cancel() {
    setState({ busy: true, error: "" });
    try {
      await api(`/consultations/${c._id}/cancel`, { method: "POST" });
      setAsking(false);
      onCancelled();
    } catch (err) {
      setAsking(false);
      setState({ busy: false, error: err.message });
    }
  }

  const addToCalendar = () => {
    const start = new Date(c.startsAt);
    const end = new Date(start.getTime() + c.durationMinutes * 60000);
    const ics = buildEventIcs({
      title: t("consult.calendarTitle"),
      start, end, uid: `consultation-${c._id}`,
      details: t(`consult.topic.${c.topic}`),
      url: c.meetingLink || `${window.location.origin}/consultations`,
    });
    downloadIcs("globentra-consultation.ics", ics);
  };

  const parts = slotDateParts(c.startsAt, lang);
  return (
    <section aria-labelledby="your-consultation" className="animate-fade-in overflow-hidden rounded-2xl border border-line border-l-4 border-l-brand bg-surface shadow-sm">
      <div className="flex items-center gap-4 bg-brand-soft px-5 py-4">
        <span aria-hidden="true" className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand text-white shadow-sm">
          <span className="text-2xl font-bold leading-none">{parts.day}</span>
          <span className="mt-1 text-xs font-semibold uppercase">{parts.month}</span>
        </span>
        <div className="min-w-0">
          <h2 id="your-consultation" className="flex items-center gap-2 font-sans text-sm font-semibold uppercase tracking-wide text-brand-text">
            <CalendarCheck size={16} aria-hidden="true" /> {t("consult.yours")}
          </h2>
          <p className="mt-1 text-lg font-semibold text-ink sm:text-xl">{formatSlot(c.startsAt, lang)}</p>
          <p className="text-sm text-ink-muted">{t("consult.length", { minutes: n(c.durationMinutes) })}</p>
        </div>
      </div>
      <div className="p-5">
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className="text-ink-muted">{t("consult.serviceLabel")}</dt><dd className="font-medium text-ink">{t(`consult.service.${c.service || "study"}`)}</dd></div>
        <div><dt className="text-ink-muted">{t("consult.topicLabel")}</dt><dd className="font-medium text-ink">{t(`consult.topic.${c.topic}`)}</dd></div>
        {c.question && <div className="sm:col-span-2"><dt className="text-ink-muted">{t("consult.questionLabel")}</dt><dd className="whitespace-pre-line text-ink">{c.question}</dd></div>}
      </dl>

      <div className="mt-5">
        {c.meetingLink ? (
          <a href={c.meetingLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover">
            <Video size={16} aria-hidden="true" /> {t("consult.join")} <ExternalLink size={14} aria-hidden="true" /><span className="sr-only">{t("common.newTab")}</span>
          </a>
        ) : (
          <p className="flex items-start gap-2 rounded-lg bg-brand-soft px-3 py-2 text-sm text-ink">
            <Clock size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-text" /> {t("consult.noLinkYet")}
          </p>
        )}
      </div>

      {state.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={addToCalendar} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink hover:bg-brand-soft">
          <CalendarPlus size={15} aria-hidden="true" /> {t("consult.addCalendar")}
        </button>
        <button type="button" onClick={() => setAsking(true)} className="rounded-lg px-3 py-2 text-sm font-semibold text-danger-text hover:bg-danger-bg">
          {t("consult.cancel")}
        </button>
      </div>
      </div>

      <ConfirmDialog
        open={asking}
        title={t("consult.cancelTitle")}
        message={t("consult.cancelMessage")}
        confirmLabel={t("consult.cancel")}
        danger
        busy={state.busy}
        onConfirm={cancel}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}

// The free times by day, then the short booking form for the chosen one.
function BookATime({ service, slots, onBooked, onTaken }) {
  const { t, lang } = useLanguage();
  const [chosen, setChosen] = useState(null);
  const [topic, setTopic] = useState("");
  const [question, setQuestion] = useState("");
  const [state, setState] = useState({ busy: false, error: "" });

  if (!slots.length) {
    return (
      <div className="animate-fade-in rounded-2xl border border-line bg-surface p-6 text-center sm:p-10">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand-text">
          <CalendarX size={26} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-ink">{t("consult.noSlotsFor", { service: t(`consult.service.${service}`) })}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-muted">
          {t("consult.noSlotsHint")} <Link to="/contact" className="font-semibold text-brand-text hover:underline">{t("consult.contact")}</Link>
        </p>
      </div>
    );
  }

  async function book(e) {
    e.preventDefault();
    setState({ busy: true, error: "" });
    try {
      await api(`/consultations/${chosen._id}/book`, { method: "POST", body: { service, topic, question: question.trim() } });
      onBooked();
    } catch (err) {
      // Someone else was quicker: back to the (reloaded) list of free times, with a clear note.
      if (err.code === "SLOT_TAKEN" || err.code === "WRONG_SERVICE") {
        setChosen(null);
        onTaken();
      }
      setState({ busy: false, error: err.code === "SLOT_TAKEN" ? t("consult.taken") : err.code === "WRONG_SERVICE" ? t("consult.wrongService") : err.message });
    }
  }

  if (chosen) {
    return (
      <form onSubmit={book} className="animate-fade-in rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6" aria-labelledby="book-heading">
        <h2 id="book-heading" className="font-sans text-lg font-semibold text-ink">{t("consult.chosen", { date: formatSlot(chosen.startsAt, lang) })}</h2>
        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-ink">{t("consult.topicQuestion")}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {TOPICS_BY_SERVICE[service].map((id) => {
                const Icon = TOPIC_ICONS[id];
                return (
                  <label key={id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm transition ${topic === id ? "border-brand bg-brand-soft font-medium" : "border-line hover:border-brand-text"}`}>
                    <input type="radio" name="topic" value={id} required checked={topic === id} onChange={() => setTopic(id)} className="accent-brand" />
                    <Icon size={16} aria-hidden="true" className="shrink-0 text-brand-text" />
                    {t(`consult.topic.${id}`)}
                  </label>
                );
            })}
          </div>
        </fieldset>
        <label htmlFor="consult-question" className="mt-4 block text-sm font-medium text-ink">{t("consult.question")}</label>
        <p id="consult-question-hint" className="text-xs text-ink-muted">{t("consult.questionHint")}</p>
        <textarea id="consult-question" aria-describedby="consult-question-hint" rows={4} maxLength={1000} value={question} onChange={(e) => setQuestion(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
        {state.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" disabled={state.busy} className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
            {state.busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />} {t("consult.book")}
          </button>
          <button type="button" onClick={() => { setChosen(null); setState({ busy: false, error: "" }); }} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-soft">
            {t("consult.change")}
          </button>
        </div>
      </form>
    );
  }

  // Group the free times by day (in Bangladesh).
  const days = [];
  for (const slot of slots) {
    const key = slotDayKey(slot.startsAt);
    if (days.at(-1)?.key !== key) days.push({ key, first: slot.startsAt, slots: [] });
    days.at(-1).slots.push(slot);
  }
  return (
    <section aria-labelledby="free-times">
      <h2 id="free-times" className="font-sans text-lg font-semibold text-ink">{t("consult.pick")}</h2>
      <p className="text-sm text-ink-muted">{t("consult.timesNote")}</p>
      {state.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
      <div className="mt-4 space-y-3">
        {days.map((day) => (
          <div key={day.key} className="rounded-2xl border border-line bg-surface p-4">
            <h3 className="flex items-center gap-2 font-sans text-sm font-semibold text-ink">
              <CalendarClock size={16} aria-hidden="true" className="text-brand-text" /> {formatSlotDay(day.first, lang)}
            </h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {day.slots.map((slot) => (
                <li key={slot._id}>
                  <button type="button" onClick={() => { setChosen(slot); setState({ busy: false, error: "" }); }}
                    aria-label={t("consult.pickSlot", { date: formatSlot(slot.startsAt, lang) })}
                    className="rounded-full border border-brand-text/40 bg-surface px-4 py-2 text-sm font-semibold text-brand-text transition hover:bg-brand hover:text-white">
                    {formatSlotTime(slot.startsAt, lang)}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

const TOPIC_ICONS = {
  choosing: GraduationCap, funding: HandCoins, documents: FileText, visa: Plane, other: MessageCircle,
  hospital: Hospital, cost: Wallet, planning: MapIcon, tickets: Ticket, jobSearch: Search, cv: Briefcase,
  positions: BookOpenCheck, research: Microscope, housing: House, settling: KeyRound,
};
const SERVICE_ICONS = Object.fromEntries(SERVICE_CHOICES.map((s) => [s.kind, s]));

// Step 1: the six services as large buttons (one is always chosen; study by default).
function ServicePicker({ service, onChange }) {
  const { t } = useLanguage();
  return (
    <fieldset className="mb-6">
      <legend className="font-sans text-lg font-semibold text-ink">{t("consult.serviceQuestion")}</legend>
      <p className="text-sm text-ink-muted">{t("consult.serviceHint")}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {CONSULTATION_SERVICES.map((id) => {
          const { icon: Icon, tile } = SERVICE_ICONS[id];
          const on = service === id;
          return (
            <label key={id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm transition focus-within:ring-2 focus-within:ring-brand ${on ? "border-brand bg-brand-soft font-semibold text-ink shadow-sm" : "border-line bg-surface text-ink hover:border-brand-text"}`}>
              <input type="radio" name="service" value={id} checked={on} onChange={() => onChange(id)} className="sr-only" />
              <span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tile}`}><Icon size={18} /></span>
              {t(`consult.service.${id}`)}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
const PERKS = [[BadgeCheck, "consult.perkFree"], [Video, "consult.perkVideo"], [Clock, "consult.perkCancel"]];

const PAST_TONE ={ done: "brand", missed: "warm", cancelled: "muted", booked: "muted" };

export default function ConsultationsPage() {
  const { t, lang, n } = useLanguage();
  const [params, setParams] = useSearchParams();
  const service = CONSULTATION_SERVICES.includes(params.get("service")) ? params.get("service") : "study";
  const chooseService = (id) => setParams(id === "study" ? {} : { service: id }, { replace: true });
  const [reloadKey, setReloadKey] = useState(0);
  const loadKey = `${service}|${reloadKey}`;
  const [result, setResult] = useState({ key: "", service: "", mine: null, slots: [], error: "" });
  const [notice, setNotice] = useState("");
  const loading = result.key !== loadKey;
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let ignore = false;
    Promise.all([api("/consultations/mine"), api(`/consultations/slots?service=${service}`)])
      .then(([mine, open]) => { if (!ignore) setResult({ key: loadKey, service, mine, slots: open.slots, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ ...r, key: loadKey, error: err.message })); });
    return () => { ignore = true; };
  }, [loadKey, service]);

  const upcoming = result.mine?.upcoming;
  const past = result.mine?.past || [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
        <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden="true" className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/5" />
        <div className="relative">
          <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
            <Video size={15} aria-hidden="true" /> {t("consult.eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("consult.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">{t("consult.intro")}</p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {PERKS.map(([Icon, key]) => (
              <li key={key} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white">
                <Icon size={14} aria-hidden="true" /> {t(key)}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {result.mine && !upcoming && (
        <ol aria-label={t("consult.howTitle")} className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <li key={i} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3 text-sm text-ink">
              <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n(i)}</span>
              {t(`consult.step${i}`)}
            </li>
          ))}
        </ol>
      )}

      {notice && <p role="status" className="mt-5 rounded-lg bg-brand-soft px-3 py-2 text-sm font-medium text-ink">{notice}</p>}
      {result.error && (
        <div role="alert" className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{result.error}</span>
          <button onClick={reload} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      <div className="mt-6">
        {loading && !result.mine ? (
          <div className="h-40 animate-pulse rounded-2xl bg-line" aria-busy="true" />
        ) : upcoming ? (
          <YourConsultation key={upcoming._id} c={upcoming} onCancelled={() => { setNotice(t("consult.cancelled")); reload(); }} />
        ) : result.mine ? (
          <>
            <ServicePicker service={service} onChange={chooseService} />
            {result.service !== service ? <div className="h-40 animate-pulse rounded-2xl bg-line" aria-busy="true" /> : (
              <BookATime key={service} service={service} slots={result.slots} onBooked={() => { setNotice(t("consult.booked")); reload(); }} onTaken={reload} />
            )}
          </>
        ) : null}
      </div>

      {past.length > 0 && (
        <section aria-labelledby="past-consultations" className="mt-10">
          <h2 id="past-consultations" className="font-sans text-base font-semibold text-ink">{t("consult.past")}</h2>
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-surface">
            {past.map((c) => (
              <li key={c._id} className="px-4 py-3 text-sm">
                <p className="flex flex-wrap items-center gap-2 text-ink">
                  {formatSlot(c.startsAt, lang)} <Badge tone={PAST_TONE[c.status] || "muted"}>{t(`consult.status.${c.status}`)}</Badge>
                </p>
                <p className="text-xs text-ink-muted">{t(`consult.service.${c.service || "study"}`)}{c.topic && <> · {t(`consult.topic.${c.topic}`)}</>}{c.cancelReason && <> · {t("consult.reasonGiven", { reason: c.cancelReason })}</>}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
