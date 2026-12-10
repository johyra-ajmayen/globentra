import { useEffect, useState } from "react";
import { Link } from "react-router";
import { CalendarCheck, CalendarPlus, Clock, ExternalLink, Loader2, Video } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";
import ConfirmDialog from "../components/ConfirmDialog";
import Badge from "../components/Badge";
import { CONSULTATION_TOPICS, formatSlot, formatSlotDay, formatSlotTime, slotDayKey } from "../lib/consultations";
import { buildEventIcs, downloadIcs } from "../lib/calendar";

// "Book a consultation" (Phase 5): a free video call with a GLOBENTRA advisor.
// With a booking: when it is, the video link once the advisor adds it, add to calendar, cancel.
// Without one: the free times by day; pick one, say what it is about, book.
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

  return (
    <section aria-labelledby="your-consultation" className="rounded-2xl border border-brand-text/40 bg-surface p-5 shadow-sm">
      <h2 id="your-consultation" className="flex items-center gap-2 font-sans text-lg font-semibold text-ink">
        <CalendarCheck size={20} aria-hidden="true" className="text-brand-text" /> {t("consult.yours")}
      </h2>
      <p className="mt-2 text-xl font-semibold text-ink">{formatSlot(c.startsAt, lang)}</p>
      <p className="text-sm text-ink-muted">{t("consult.length", { minutes: n(c.durationMinutes) })}</p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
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
function BookATime({ slots, onBooked, onTaken }) {
  const { t, lang } = useLanguage();
  const [chosen, setChosen] = useState(null);
  const [topic, setTopic] = useState("");
  const [question, setQuestion] = useState("");
  const [state, setState] = useState({ busy: false, error: "" });

  if (!slots.length) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
        <p className="font-medium text-ink">{t("consult.noSlots")}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {t("consult.noSlotsHint")} <Link to="/contact" className="font-semibold text-brand-text hover:underline">{t("consult.contact")}</Link>
        </p>
      </div>
    );
  }

  async function book(e) {
    e.preventDefault();
    setState({ busy: true, error: "" });
    try {
      await api(`/consultations/${chosen._id}/book`, { method: "POST", body: { topic, question: question.trim() } });
      onBooked();
    } catch (err) {
      // Someone else was quicker: back to the (reloaded) list of free times, with a clear note.
      if (err.code === "SLOT_TAKEN") {
        setChosen(null);
        onTaken();
      }
      setState({ busy: false, error: err.code === "SLOT_TAKEN" ? t("consult.taken") : err.message });
    }
  }

  if (chosen) {
    return (
      <form onSubmit={book} className="rounded-2xl border border-line bg-surface p-5" aria-labelledby="book-heading">
        <h2 id="book-heading" className="font-sans text-lg font-semibold text-ink">{t("consult.chosen", { date: formatSlot(chosen.startsAt, lang) })}</h2>
        <fieldset className="mt-4">
          <legend className="text-sm font-medium text-ink">{t("consult.topicQuestion")}</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {CONSULTATION_TOPICS.map((id) => (
              <label key={id} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${topic === id ? "border-brand bg-brand-soft" : "border-line"}`}>
                <input type="radio" name="topic" value={id} required checked={topic === id} onChange={() => setTopic(id)} className="accent-brand" />
                {t(`consult.topic.${id}`)}
              </label>
            ))}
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
      <div className="mt-4 space-y-4">
        {days.map((day) => (
          <div key={day.key}>
            <h3 className="font-sans text-sm font-semibold text-ink">{formatSlotDay(day.first, lang)}</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {day.slots.map((slot) => (
                <li key={slot._id}>
                  <button type="button" onClick={() => { setChosen(slot); setState({ busy: false, error: "" }); }}
                    aria-label={t("consult.pickSlot", { date: formatSlot(slot.startsAt, lang) })}
                    className="rounded-lg border border-line bg-surface px-3 py-2 text-sm font-medium text-ink transition hover:border-brand-text hover:bg-brand-soft">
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

const PAST_TONE = { done: "brand", missed: "warm", cancelled: "muted", booked: "muted" };

export default function ConsultationsPage() {
  const { t, lang } = useLanguage();
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState({ key: -1, mine: null, slots: [], error: "" });
  const [notice, setNotice] = useState("");
  const loading = result.key !== reloadKey;
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    let ignore = false;
    Promise.all([api("/consultations/mine"), api("/consultations/slots")])
      .then(([mine, open]) => { if (!ignore) setResult({ key: reloadKey, mine, slots: open.slots, error: "" }); })
      .catch((err) => { if (!ignore) setResult((r) => ({ ...r, key: reloadKey, error: err.message })); });
    return () => { ignore = true; };
  }, [reloadKey]);

  const upcoming = result.mine?.upcoming;
  const past = result.mine?.past || [];

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("consult.eyebrow")}</p>
      <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t("consult.title")}</h1>
      <p className="mt-3 text-ink-muted">{t("consult.intro")}</p>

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
          <BookATime slots={result.slots} onBooked={() => { setNotice(t("consult.booked")); reload(); }} onTaken={reload} />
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
                <p className="text-xs text-ink-muted">{c.topic && t(`consult.topic.${c.topic}`)}{c.cancelReason && <> · {t("consult.reasonGiven", { reason: c.cancelReason })}</>}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
