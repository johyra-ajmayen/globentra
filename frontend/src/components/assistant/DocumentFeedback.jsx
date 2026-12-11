import { useId, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, FileCheck2, Loader2 } from "lucide-react";
import { AI_MAKERS } from "../../lib/assistantChat";
import { api } from "../../lib/api";
import { uploadWithProgress } from "../../lib/xhrUpload";
import { useLanguage } from "../../context/LanguageContext";

// "Get feedback on your SOP or CV" (Phase 2, task 10): a free first check, before the paid human
// review in the Document Studio. The student uploads a Word/text file or pastes the text; the
// server reads it in memory and does not keep it.

const MAX_BYTES = 2 * 1024 * 1024;
const MIN_CHARS = 100;
const MAX_CHARS = 20000;
const EXTENSIONS = ["docx", "txt"];

export default function DocumentFeedback({ status }) {
  const { t, lang, n } = useLanguage();
  const [kind, setKind] = useState("sop");
  const [file, setFile] = useState(null);
  const [text, setText] = useState("");
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const fileRef = useRef(null);
  const id = useId();

  function chooseFile(event) {
    const chosen = event.target.files?.[0] || null;
    setError("");
    if (!chosen) return setFile(null);
    const extension = chosen.name.split(".").pop()?.toLowerCase() || "";
    if (!EXTENSIONS.includes(extension)) {
      event.target.value = "";
      setFile(null);
      return setError(t("feedback.wrongType"));
    }
    if (chosen.size > MAX_BYTES) {
      event.target.value = "";
      setFile(null);
      return setError(t("feedback.tooLarge"));
    }
    setFile(chosen);
  }

  function clearFile() {
    setFile(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function submit(event) {
    event.preventDefault();
    if (checking) return;
    setError("");
    const pasted = text.trim();
    if (!file && pasted.length < MIN_CHARS) return setError(t(pasted ? "feedback.tooShort" : "feedback.nothing"));
    setChecking(true);
    setResult(null);
    try {
      const data = file
        ? await uploadWithProgress("/assistant/feedback", "file", file, () => {}, { kind, language: lang })
        : await api("/assistant/feedback", { method: "POST", body: { kind, text: pasted, language: lang } });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setChecking(false);
    }
  }

  const live = status?.live && !status?.demo;
  const ai = AI_MAKERS[status?.provider] || AI_MAKERS.claude;

  return (
    <section id="feedback" aria-labelledby={`${id}-title`} className="mt-10 scroll-mt-24 rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <FileCheck2 size={22} className="mt-0.5 shrink-0 text-brand-text" aria-hidden="true" />
        <div>
          <h2 id={`${id}-title`} className="text-xl font-semibold text-ink">{t("feedback.title")}</h2>
          <p className="mt-1 text-sm leading-6 text-ink-muted">{t("feedback.intro")}</p>
          <p className="mt-1 text-xs leading-5 text-ink-muted">{live ? t("feedback.privacyLive", { ai }) : t("feedback.privacyDemo")}</p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <fieldset>
          <legend className="text-sm font-medium text-ink">{t("feedback.kind")}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {["sop", "cv"].map((value) => (
              <label key={value} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm ${kind === value ? "border-brand-text bg-brand-soft text-ink" : "border-line text-ink-muted"}`}>
                <input type="radio" name={`${id}-kind`} value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
                {t(`feedback.kind.${value}`)}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor={`${id}-file`} className="text-sm font-medium text-ink">{t("feedback.file")}</label>
          <input id={`${id}-file`} ref={fileRef} type="file" accept=".docx,.txt" onChange={chooseFile}
            className="mt-1 block w-full text-sm text-ink-muted file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1.5 file:text-sm file:text-ink" />
          {file && (
            <p className="mt-1 text-xs text-ink-muted">
              {file.name} · <button type="button" onClick={clearFile} className="underline hover:text-ink">{t("feedback.removeFile")}</button>
            </p>
          )}
        </div>

        <div>
          <label htmlFor={`${id}-text`} className="text-sm font-medium text-ink">{t("feedback.paste")}</label>
          <textarea id={`${id}-text`} rows={6} value={text} maxLength={MAX_CHARS} disabled={Boolean(file)}
            onChange={(e) => setText(e.target.value)}
            className="mt-1 w-full resize-y rounded-xl border border-line bg-page px-3 py-2 text-sm text-ink outline-none focus:border-brand-text focus:ring-2 focus:ring-lavender/40 disabled:opacity-60" />
          <p className="mt-1 text-right text-[11px] tabular-nums text-ink-muted">{n(text.length)} / {n(MAX_CHARS)}</p>
        </div>

        {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}

        <button type="submit" disabled={checking}
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-60">
          {checking && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {checking ? t("feedback.checking") : t("feedback.submit")}
        </button>
      </form>

      <div aria-live="polite">
        {result && (
          <div className="mt-6 rounded-xl border border-line bg-page p-4">
            <h3 className="text-sm font-semibold text-ink">{t("feedback.resultTitle")}</h3>
            {result.fallback && <p className="mt-1 text-xs text-ink-muted">{t("feedback.fallback")}</p>}
            <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-ink">{result.reply}</p>
            {result.links?.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {result.links.map((link) => (
                  <Link key={link.to} to={link.to}
                    className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-brand-text hover:bg-brand-soft">
                    {link.label} <ArrowRight size={12} aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
