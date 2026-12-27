import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CheckCircle2, CircleAlert, Download, History, Loader2, MapPin, MessageSquareText, Mic, MicOff, Plane, RotateCcw, ShieldCheck, Trophy, Video, Volume2 } from "lucide-react";
import { api } from "../lib/api";
import { fetchProtectedFile, saveBlob } from "../lib/downloadFile";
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

// Reads the question aloud with the browser's own voice (English), where the browser has one.
const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
function speakQuestion(text) {
  if (!canSpeak()) return;
  window.speechSynthesis.cancel(); // stop anything still being read
  const say = new window.SpeechSynthesisUtterance(text);
  say.lang = "en-GB";
  say.rate = 0.95;
  const english = window.speechSynthesis.getVoices().find((v) => /^en(-|_)(GB|US)/i.test(v.lang));
  if (english) say.voice = english;
  window.speechSynthesis.speak(say);
}

// What a finished question keeps for the result and the downloadable report (in memory only).
const resultOf = (question, text, answer, fb) => ({
  key: question.key, text, score: fb?.score ?? null, answer: fb ? answer : "",
  good: fb?.good || [], improve: fb?.improve || [], reply: fb?.reply || "",
});

// A score from 1 to 5 as five dots (decorative: the score is always written next to it).
function ScoreDots({ score, size = "h-2.5 w-2.5" }) {
  const filled = Math.round(Number(score) || 0);
  return (
    <span aria-hidden="true" className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`${size} rounded-full ${i <= filled ? "bg-brand" : "bg-line"}`} />
      ))}
    </span>
  );
}

function Banner({ showIntro }) {
  const { t, n } = useLanguage();
  const perks = [[MessageSquareText, t("iv.perkQuestions", { n: n(PRACTICE_LENGTH) })], [Mic, t("iv.perkSpeak")], [ShieldCheck, t("iv.perkPrivate")]];
  return (
    <section className="relative overflow-hidden rounded-3xl bg-linear-to-r from-brand to-[#5B3E96] p-6 text-white shadow-lg shadow-brand/20 sm:p-8">
      <div aria-hidden="true" className="absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/10" />
      <div aria-hidden="true" className="absolute -bottom-20 right-24 h-40 w-40 rounded-full bg-white/5" />
      <div className="relative">
        <p className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-widest text-white/80">
          <Plane size={15} aria-hidden="true" /> {t("iv.eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{t("iv.title")}</h1>
        {showIntro && (
          <>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/85">{t("iv.intro")}</p>
            <ul className="mt-5 flex flex-wrap gap-2">
              {perks.map(([Icon, text]) => (
                <li key={text} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white">
                  <Icon size={14} aria-hidden="true" /> {text}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}

function Feedback({ fb }) {
  const { t, n } = useLanguage();
  return (
    <div className="mt-4 rounded-xl border border-line bg-page p-4" role="status" aria-live="polite">
      {fb.score != null && (
        <p className="flex flex-wrap items-center gap-3 text-lg font-semibold text-ink">
          {t("iv.score", { score: n(fb.score) })} <ScoreDots score={fb.score} size="h-3 w-3" />
        </p>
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
    <section aria-labelledby="iv-question" className="animate-fade-in rounded-2xl border border-line border-l-4 border-l-brand bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink-muted">{t("iv.progress", { i: n(index + 1), n: n(total) })}</p>
        <button type="button" onClick={() => { if (canSpeak()) window.speechSynthesis.cancel(); onEnd(fb ? resultOf(question, questionEn, answer, fb) : null); }} className="min-h-10 rounded-lg px-2 text-sm font-medium text-ink-muted underline-offset-2 hover:underline">{t("iv.end")}</button>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full rounded-full bg-brand" style={{ width: `${((index + (fb ? 1 : 0)) / total) * 100}%` }} />
      </div>
      <h2 id="iv-question" lang="en" className="mt-4 text-xl font-semibold text-ink">{questionEn}</h2>
      {canSpeak() && (
        <button type="button" onClick={() => speakQuestion(questionEn)}
          className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm font-medium text-ink hover:border-brand-text">
          <Volume2 size={16} aria-hidden="true" /> {t("iv.hear")}
        </button>
      )}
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
            <button type="button" onClick={() => onDone(resultOf(question, questionEn, "", null))} className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text">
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
            <button type="button" autoFocus onClick={() => { if (canSpeak()) window.speechSynthesis.cancel(); onDone(resultOf(question, questionEn, answer, fb)); }}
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
  const { t, n, country: countryName, lang } = useLanguage();
  const [report, setReport] = useState({ busy: false, error: "" });

  // The report as a Word file, made by the server from this page's results (nothing is stored).
  async function downloadReport() {
    setReport({ busy: true, error: "" });
    try {
      const blob = await fetchProtectedFile("/interview/report", {
        method: "POST",
        body: {
          country, language: lang,
          results: results.map((r) => ({ question: r.text, answer: r.answer || "", score: r.score, good: r.good || [], improve: r.improve || [], reply: r.reply || "" })),
        },
      });
      saveBlob(blob, `GLOBENTRA-interview-report-${country.replace(/[^A-Za-z0-9]+/g, "-")}.docx`);
      setReport({ busy: false, error: "" });
    } catch (err) {
      setReport({ busy: false, error: err.message });
    }
  }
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
    <section aria-labelledby="iv-result" className="animate-fade-in rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
      <h2 id="iv-result" className="flex items-center gap-2 text-xl font-semibold text-ink">
        <Trophy size={20} aria-hidden="true" className="text-brand-text" /> {t("iv.resultTitle", { country: countryName(country) })}
      </h2>
      {average != null ? (
        <div className="mt-4 flex flex-wrap items-center gap-4 rounded-2xl bg-brand-soft p-4">
          <span aria-hidden="true" className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full bg-brand text-white shadow-md shadow-brand/20">
            <span className="text-2xl font-bold leading-none">{n(average)}</span>
            <span className="mt-0.5 text-xs font-semibold text-white/85">/ {n(5)}</span>
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-semibold text-ink">{t("iv.resultScore", { score: n(average) })}</p>
            <ScoreDots score={average} size="h-3 w-3" />
            <p className="mt-1 text-sm text-ink-muted">{t("iv.resultAnswered", { a: n(answered), n: n(total) })}</p>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-ink-muted">{t("iv.resultNone")}</p>
      )}
      {saved === "ok" && <p role="status" className="mt-2 text-sm text-brand-text">{t("iv.saved")}</p>}
      {saved === "failed" && <p role="alert" className="mt-2 text-sm text-danger-text">{t("iv.saveFailed")}</p>}

      <ol className="mt-4 divide-y divide-line border-y border-line">
        {results.map((r, i) => (
          <li key={r.key} className="flex items-start justify-between gap-3 py-2.5 text-sm">
            <span lang="en" className="text-ink"><span className="text-ink-muted">{n(i + 1)}.</span> {r.text}</span>
            <span className="flex shrink-0 items-center gap-2 font-semibold text-ink">
              {r.score != null ? <><ScoreDots score={r.score} size="h-2 w-2" /> {t("iv.scoreShort", { score: n(r.score) })}</> : <span className="font-normal text-ink-muted">{t("iv.skipped")}</span>}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex flex-wrap gap-2">
        {results.length > 0 && (
          <button type="button" onClick={downloadReport} disabled={report.busy}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-brand-text px-4 text-sm font-semibold text-brand-text hover:bg-brand-soft disabled:opacity-60">
            {report.busy ? <Loader2 size={16} aria-hidden="true" className="animate-spin" /> : <Download size={16} aria-hidden="true" />}
            {report.busy ? t("iv.reportBusy") : t("iv.report")}
          </button>
        )}
        <button type="button" onClick={onAgain} className="min-h-11 rounded-lg bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-hover">{t("iv.again")}</button>
        <button type="button" onClick={onOther} className="min-h-11 rounded-lg border border-line px-4 text-sm font-medium text-ink hover:border-brand-text">{t("iv.otherCountry")}</button>
      </div>
      {report.error && <p role="alert" className="mt-2 text-sm text-danger-text">{report.error}</p>}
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
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Banner showIntro={!practice} />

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
          <section aria-labelledby="iv-choose" className="animate-fade-in rounded-2xl border border-line bg-surface p-5 shadow-sm sm:p-6">
            <h2 id="iv-choose" className="font-sans text-lg font-semibold text-ink">{t("iv.chooseCountry")}</h2>
            <div role="radiogroup" aria-labelledby="iv-choose" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {countries.map((c) => (
                <button key={c} type="button" role="radio" aria-checked={country === c} onClick={() => setCountry(c)}
                  className={`flex min-h-12 items-center gap-2.5 rounded-xl border px-3 text-left text-sm font-medium transition ${country === c ? "border-brand bg-brand-soft text-brand-text ring-2 ring-brand/30" : "border-line text-ink hover:border-brand-text"}`}>
                  <MapPin size={16} aria-hidden="true" className="shrink-0 text-brand-text" />
                  {countryName(c)}
                </button>
              ))}
            </div>
            <ol className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[t("iv.how1", { n: n(PRACTICE_LENGTH) }), t("iv.how2"), t("iv.how3")].map((text, i) => (
                <li key={i} className="flex items-start gap-2.5 rounded-xl bg-page p-3 text-sm text-ink">
                  <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{n(i + 1)}</span>
                  {text}
                </li>
              ))}
            </ol>
            <p className="mt-3 rounded-lg border border-line px-3 py-2 text-xs text-ink-muted">{t("iv.notice")}</p>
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
          <h2 id="iv-history" className="flex items-center gap-2 font-sans text-lg font-semibold text-ink">
            <History size={18} aria-hidden="true" className="text-brand-text" /> {t("iv.history")}
          </h2>
          <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-surface shadow-sm">
            {history.slice(0, 10).map((p) => (
              <li key={p._id || p.createdAt} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <MapPin size={15} aria-hidden="true" className="shrink-0 text-brand-text" />
                  {countryName(p.country)} <span className="text-ink-muted">· {dateLabel(p.createdAt)}</span>
                </span>
                <span className="flex items-center gap-2 font-semibold text-ink"><ScoreDots score={p.score} size="h-2 w-2" /> {t("iv.scoreShort", { score: n(p.score) })}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
