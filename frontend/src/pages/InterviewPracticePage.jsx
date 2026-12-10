import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, CircleAlert, Loader2, Mic, MicOff, RotateCcw, Video } from "lucide-react";
import { api } from "../lib/api";
import { useLanguage } from "../context/LanguageContext";
import { PRACTICE_LENGTH, averageScore, englishCountry, fillCountry, pickQuestions, speechRecognition } from "../lib/interview";

// Visa interview practice (Phase 5).
// 1. Choose the country. 2. Answer the questions one at a time, typed or spoken (where the browser
// can turn speech into text), and get feedback with a score after each. 3. The result: the average
// score is saved (only the score, never the answers) so the student can see their progress.

const MAX_ANSWER = 3000;

// Speech to text with the browser's own engine (nothing is recorded or uploaded by GLOBENTRA).
function useSpeech(onText) {
  const [state, setState] = useState("idle"); // idle | listening | blocked | error
  const engine = useRef(null);
  const onTextRef = useRef(onText);
  useEffect(() => { onTextRef.current = onText; }, [onText]);
  useEffect(() => () => engine.current?.abort?.(), []);
  const Recognition = speechRecognition();

  function start() {
    if (!Recognition) return;
    const r = new Recognition();
    r.lang = "en-US"; // interviews are in English
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (event) => {
      const text = [...event.results].slice(event.resultIndex).filter((res) => res.isFinal).map((res) => res[0].transcript).join(" ").trim();
      if (text) onTextRef.current(text);
    };
    r.onerror = (event) => setState(event.error === "not-allowed" || event.error === "service-not-allowed" ? "blocked" : "error");
    r.onend = () => setState((s) => (s === "listening" ? "idle" : s));
    engine.current = r;
    setState("listening");
    try { r.start(); } catch { setState("error"); }
  }
  const stop = () => { engine.current?.stop(); setState("idle"); };
  return { supported: Boolean(Recognition), state, start, stop };
}

function Feedback({ fb }) {
  const { t, n } = useLanguage();
  return (
    <div className="mt-4 rounded-xl border border-line bg-page p-4" role="status" aria-live="polite">
      {fb.score != null && (
        <p className="text-lg font-semibold text-ink">{t("iv.score", { score: n(fb.score) })}</p>
      )}
      {fb.fallback && <p className="mt-1 text-xs text-ink-muted">{t("iv.fallback")}</p>}
      {fb.reply ? (
        <p className="mt-2 whitespace-pre-line text-sm text-ink">{fb.reply}</p>
      ) : (
        <>
          {fb.good?.length > 0 && (
            <>
              <h3 className="mt-3 font-sans text-sm font-semibold text-ink">{t("iv.good")}</h3>
              <ul className="mt-1 space-y-1">
                {fb.good.map((g) => (
                  <li key={g} className="flex gap-2 text-sm text-ink"><CheckCircle2 size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-text" />{g}</li>
                ))}
              </ul>
            </>
          )}
          {fb.improve?.length > 0 && (
            <>
              <h3 className="mt-3 font-sans text-sm font-semibold text-ink">{t("iv.improve")}</h3>
              <ul className="mt-1 space-y-1">
                {fb.improve.map((g) => (
                  <li key={g} className="flex gap-2 text-sm text-ink"><CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-ink-muted" />{g}</li>
                ))}
              </ul>
            </>
          )}
          {fb.note && <p className="mt-3 text-xs text-ink-muted">{fb.note}</p>}
        </>
      )}
    </div>
  );
}

// One question: answer, get feedback, then go on.
function QuestionStep({ question, index, total, countryName, onDone, onEnd }) {
  const { t, lang, n } = useLanguage();
  const [answer, setAnswer] = useState("");
  const [fb, setFb] = useState(null);
  const [state, setState] = useState({ busy: false, error: "" });
  const speech = useSpeech((text) => setAnswer((a) => `${a}${a && !/\s$/.test(a) ? " " : ""}${text}`.slice(0, MAX_ANSWER)));
  const last = index === total - 1;

  async function check(e) {
    e.preventDefault();
    if (speech.state === "listening") speech.stop();
    setState({ busy: true, error: "" });
    try {
      const result = await api("/interview/feedback", { method: "POST", body: { key: question.key, country: question.countryKey, answer, language: lang } });
      setFb(result);
      setState({ busy: false, error: "" });
    } catch (err) {
      setState({ busy: false, error: err.message });
    }
  }

  const questionEn = fillCountry(question.textEn, englishCountry(question.countryKey));
  const questionBn = lang === "bn" && question.textBn ? fillCountry(question.textBn, countryName) : "";

  return (
    <section aria-labelledby="iv-question" className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink-muted">{t("iv.progress", { i: n(index + 1), n: n(total) })}</p>
        <button type="button" onClick={() => onEnd(fb ? { key: question.key, text: questionEn, score: fb.score ?? null } : null)} className="min-h-10 rounded-lg px-2 text-sm font-medium text-ink-muted underline-offset-2 hover:underline">{t("iv.end")}</button>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full rounded-full bg-brand" style={{ width: `${((index + (fb ? 1 : 0)) / total) * 100}%` }} />
      </div>
      <h2 id="iv-question" lang="en" className="mt-4 text-xl font-semibold text-ink">{questionEn}</h2>
      {questionBn && <p lang="bn" className="mt-1 text-sm text-ink-muted">{t("iv.inBangla")} {questionBn}</p>}

      {!fb ? (
        <form onSubmit={check} className="mt-4">
          <label htmlFor="iv-answer" className="text-sm font-medium text-ink">{t("iv.answerLabel")}</label>
          <p id="iv-answer-hint" className="text-xs text-ink-muted">{t("iv.answerHint")}</p>
          <textarea id="iv-answer" lang="en" rows={5} maxLength={MAX_ANSWER} value={answer} onChange={(e) => setAnswer(e.target.value)} aria-describedby="iv-answer-hint"
            className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink" />
          {speech.supported && (
            <div className="mt-2">
              <button type="button" onClick={speech.state === "listening" ? speech.stop : speech.start} aria-pressed={speech.state === "listening"}
                className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${speech.state === "listening" ? "border-brand bg-brand-soft text-brand-text" : "border-line text-ink hover:border-brand-text"}`}>
                {speech.state === "listening" ? <MicOff size={16} aria-hidden="true" /> : <Mic size={16} aria-hidden="true" />}
                {speech.state === "listening" ? t("iv.stopSpeaking") : t("iv.speak")}
              </button>
              {speech.state === "listening" && <p role="status" className="mt-1 text-xs text-brand-text">{t("iv.listening")}</p>}
              {speech.state === "blocked" && <p role="alert" className="mt-1 text-xs text-danger-text">{t("iv.micBlocked")}</p>}
              {speech.state === "error" && <p role="alert" className="mt-1 text-xs text-danger-text">{t("iv.micError")}</p>}
            </div>
          )}
          {state.error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{state.error}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" disabled={state.busy || !answer.trim()} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              {state.busy && <Loader2 size={16} aria-hidden="true" className="animate-spin" />}
              {state.busy ? t("iv.checking") : t("iv.check")}
            </button>
            <button type="button" onClick={() => onDone({ key: question.key, text: questionEn, score: null })} className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text">
              {t("iv.skip")}
            </button>
          </div>
        </form>
      ) : (
        <>
          <Feedback fb={fb} />
          {question.points?.length > 0 && (
            <div className="mt-4">
              <h3 className="font-sans text-sm font-semibold text-ink">{t("iv.covers")}</h3>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-ink-muted">
                {question.points.map((p) => <li key={p.en}>{lang === "bn" && p.bn ? p.bn : p.en}</li>)}
              </ul>
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <button type="button" autoFocus onClick={() => onDone({ key: question.key, text: questionEn, score: fb.score ?? null })}
              className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">
              {last ? t("iv.finish") : t("iv.next")}
            </button>
            <button type="button" onClick={() => setFb(null)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text">
              <RotateCcw size={15} aria-hidden="true" /> {t("iv.tryAgain")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

// The end of a practice: the average, each question's score, saved once.
function Result({ country, results, total, onAgain, onOther }) {
  const { t, n, country: countryName } = useLanguage();
  const average = averageScore(results.map((r) => r.score));
  const answered = results.filter((r) => r.score != null).length;
  const [saved, setSaved] = useState("");
  const savedOnce = useRef(false);

  useEffect(() => {
    if (savedOnce.current || average == null) return;
    savedOnce.current = true;
    api("/interview/practices", { method: "POST", body: { country, questions: total, answered, score: average } })
      .then(() => setSaved("ok"))
      .catch(() => setSaved("failed"));
  }, [average, answered, country, total]);

  return (
    <section aria-labelledby="iv-result" className="rounded-2xl border border-line bg-surface p-5">
      <h2 id="iv-result" className="text-xl font-semibold text-ink">{t("iv.resultTitle", { country: countryName(country) })}</h2>
      {average != null ? (
        <>
          <p className="mt-2 text-3xl font-semibold text-brand-text">{t("iv.resultScore", { score: n(average) })}</p>
          <p className="mt-1 text-sm text-ink-muted">{t("iv.resultAnswered", { a: n(answered), n: n(total) })}</p>
        </>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">{t("iv.resultNone")}</p>
      )}
      {saved === "ok" && <p role="status" className="mt-2 text-sm text-brand-text">{t("iv.saved")}</p>}
      {saved === "failed" && <p role="alert" className="mt-2 text-sm text-danger-text">{t("iv.saveFailed")}</p>}

      <ol className="mt-4 divide-y divide-line border-y border-line">
        {results.map((r, i) => (
          <li key={r.key} className="flex items-start justify-between gap-3 py-2.5 text-sm">
            <span lang="en" className="text-ink"><span className="text-ink-muted">{n(i + 1)}.</span> {r.text}</span>
            <span className="shrink-0 font-semibold text-ink">{r.score != null ? t("iv.scoreShort", { score: n(r.score) }) : <span className="font-normal text-ink-muted">{t("iv.skipped")}</span>}</span>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex flex-wrap gap-2">
        <button type="button" onClick={onAgain} className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">{t("iv.again")}</button>
        <button type="button" onClick={onOther} className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text">{t("iv.otherCountry")}</button>
      </div>
      <Link to="/consultations" className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-medium text-brand-text hover:underline">
        <Video size={16} aria-hidden="true" /> {t("iv.consult")}
      </Link>
    </section>
  );
}

export default function InterviewPracticePage() {
  const { t, n, country: countryName, lang } = useLanguage();
  const [params] = useSearchParams();
  const [countries, setCountries] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [loadKey, setLoadKey] = useState(0);
  const [country, setCountry] = useState(params.get("country") || "");
  const [practice, setPractice] = useState(null); // { country, questions, index, results, done }
  const [starting, setStarting] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyKey, setHistoryKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    api("/interview/questions")
      .then((d) => { if (!ignore) { setCountries(d.countries || []); setLoadError(""); } })
      .catch((err) => { if (!ignore) setLoadError(err.message); });
    return () => { ignore = true; };
  }, [loadKey]);

  useEffect(() => {
    let ignore = false;
    api("/interview/practices")
      .then((d) => { if (!ignore) setHistory(d.practices || []); })
      .catch(() => {});
    return () => { ignore = true; };
  }, [historyKey]);

  async function start(which = country) {
    setStarting(true);
    setLoadError("");
    try {
      const d = await api(`/interview/questions?country=${encodeURIComponent(which)}`);
      const questions = pickQuestions(d.questions || [], which).map((q) => ({ ...q, countryKey: which }));
      if (!questions.length) throw new Error(t("iv.noQuestions"));
      setPractice({ country: which, questions, index: 0, results: [], done: false });
      window.scrollTo?.({ top: 0 });
    } catch (err) {
      setLoadError(err.message);
    }
    setStarting(false);
  }

  function next(result) {
    setPractice((p) => {
      const results = [...p.results, result];
      const done = p.index + 1 >= p.questions.length;
      return { ...p, results, index: done ? p.index : p.index + 1, done };
    });
  }
  // Ending early keeps the answer just checked, if its feedback is on screen.
  const endEarly = (result) => setPractice((p) => ({ ...p, results: result ? [...p.results, result] : p.results, done: true }));
  const backToStart = () => { setPractice(null); setHistoryKey((k) => k + 1); };
  const dateLabel = (d) => new Date(d).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("iv.eyebrow")}</p>
      <h1 className="mt-2 text-3xl font-semibold text-ink md:text-4xl">{t("iv.title")}</h1>
      {!practice && <p className="mt-3 text-ink-muted">{t("iv.intro")}</p>}

      {loadError && (
        <div role="alert" className="mt-5 flex items-center justify-between gap-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
          <span>{loadError}</span>
          <button onClick={() => setLoadKey((k) => k + 1)} className="font-semibold underline">{t("common.tryAgain")}</button>
        </div>
      )}

      <div className="mt-6">
        {practice?.done ? (
          <Result key={`${practice.country}-${practice.questions[0]?.key}`} country={practice.country} results={practice.results} total={practice.questions.length}
            onAgain={() => { setHistoryKey((k) => k + 1); start(practice.country); }} onOther={backToStart} />
        ) : practice ? (
          <QuestionStep key={practice.index} question={practice.questions[practice.index]} index={practice.index} total={practice.questions.length}
            countryName={countryName(practice.country)} onDone={next} onEnd={endEarly} />
        ) : !countries && !loadError ? (
          <div className="h-48 animate-pulse rounded-2xl bg-line" aria-busy="true" />
        ) : countries ? (
          <section aria-labelledby="iv-choose" className="rounded-2xl border border-line bg-surface p-5">
            <h2 id="iv-choose" className="font-sans text-base font-semibold text-ink">{t("iv.chooseCountry")}</h2>
            <div role="radiogroup" aria-labelledby="iv-choose" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {countries.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={country === c} onClick={() => setCountry(c)}
                  className={`min-h-11 rounded-lg border px-3 text-left text-sm font-medium transition ${country === c ? "border-brand bg-brand-soft text-brand-text" : "border-line text-ink hover:border-brand-text"}`}>
                  {countryName(c)}
                </button>
              ))}
            </div>
            <ul className="mt-4 space-y-1 text-sm text-ink-muted">
              <li>• {t("iv.how1", { n: n(PRACTICE_LENGTH) })}</li>
              <li>• {t("iv.how2")}</li>
              <li>• {t("iv.how3")}</li>
            </ul>
            <p className="mt-3 rounded-lg bg-page px-3 py-2 text-xs text-ink-muted">{t("iv.notice")}</p>
            <button type="button" disabled={!country || starting} onClick={() => start()}
              className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60">
              {starting && <Loader2 size={16} aria-hidden="true" className="animate-spin" />}
              {country ? t("iv.startFor", { country: countryName(country) }) : t("iv.start")}
            </button>
          </section>
        ) : null}
      </div>

      {!practice && history.length > 0 && (
        <section aria-labelledby="iv-history" className="mt-8">
          <h2 id="iv-history" className="font-sans text-base font-semibold text-ink">{t("iv.history")}</h2>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
            {history.slice(0, 10).map((p) => (
              <li key={p._id || p.createdAt} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="text-ink">{countryName(p.country)} <span className="text-ink-muted">· {dateLabel(p.createdAt)}</span></span>
                <span className="font-semibold text-ink">{t("iv.scoreShort", { score: n(p.score) })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
