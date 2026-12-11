import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw, Send, Sparkles } from "lucide-react";
import Badge from "../components/Badge";
import { AssistantMessage, ChatError, TypingIndicator, UserBubble } from "../components/assistant/ChatMessages";
import DocumentFeedback from "../components/assistant/DocumentFeedback";
import { AI_NAMES, MAX_LENGTH, useAssistantChat } from "../lib/assistantChat";
import { useLanguage } from "../context/LanguageContext";

// The full-page assistant. The conversation (and its engine) is shared with the floating chat
// widget, so a chat started in one continues in the other (same browser tab only).
export default function AssistantPage() {
  const { t, n } = useLanguage();
  const { messages, sending, error, failed, status, send, retry, newConversation } = useAssistantChat();
  const [input, setInput] = useState("");
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // Keep the newest message in view.
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  async function submit(text) {
    if (!text.trim() || sending) return;
    setInput("");
    const ok = await send(text);
    if (!ok) setInput(text.trim()); // put the question back so it can be edited or sent again
    inputRef.current?.focus();
  }

  function startOver() {
    newConversation();
    setInput("");
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-6 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("user.aiGuide")}</p>
            {/* A live AI is labelled with its name; demo mode is explained in the note below */}
            {status.live && <Badge tone="brand">{t("chat.liveBadge", { ai: AI_NAMES[status.provider] || "AI" })}</Badge>}
          </div>
          <h1 className="mt-1 text-3xl font-semibold text-ink">{t("chat.heading")}</h1>
        </div>
        <button type="button" onClick={startOver}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-brand-soft">
          <RotateCcw size={14} aria-hidden="true" /> {t("chat.new")}
        </button>
      </div>

      {/* Only a live AI gets a note: it says which company receives the questions (privacy).
          The demo guide shows no note (on request). */}
      {status.live && (
        <p role="note" className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-xs leading-5 text-ink-muted">
          <Sparkles size={15} className="mt-0.5 shrink-0 text-lavender" aria-hidden="true" />
          <span>
            {status.provider === "gemini" ? t("chat.geminiNote") : status.provider === "claude" ? t("chat.aiNote") : status.provider === "openai" ? t("chat.openaiNote") : t("chat.note")}
          </span>
        </p>
      )}

      {status.busy && (
        <p role="status" className="mt-3 rounded-xl border border-warm bg-warm/30 px-4 py-2.5 text-xs leading-5 text-ink">{t("chat.busy")}</p>
      )}

      {/* The conversation. role="log" + aria-live: screen readers announce new answers. */}
      <div role="log" aria-live="polite" aria-label={t("chat.log")} className="mt-5 min-h-[50vh] space-y-4 rounded-2xl bg-page p-4 sm:p-5">
        {messages.map((message, idx) =>
          message.role === "user" ? (
            <UserBubble key={idx} message={message} />
          ) : (
            <AssistantMessage key={idx} message={message} isLast={idx === messages.length - 1 && !sending}
              onSuggestion={submit} disabled={sending || !status.available} demo={status.demo} />
          )
        )}
        {sending && <TypingIndicator />}
        <div ref={endRef} />
      </div>

      {error && <div className="mt-3"><ChatError error={error} canRetry={Boolean(failed)} onRetry={() => { setInput(""); retry(); }} /></div>}
      {!status.available && (
        <p role="status" className="mt-3 rounded-lg bg-page px-3 py-2 text-sm text-ink-muted">{t("chat.unavailable")}</p>
      )}

      {/* Composer */}
      <form onSubmit={(e) => { e.preventDefault(); submit(input); }} className="mt-4">
        <label htmlFor="assistant-input" className="sr-only">{t("chat.question")}</label>
        <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface p-2 focus-within:border-brand-text focus-within:ring-2 focus-within:ring-lavender/40">
          <textarea
            id="assistant-input"
            ref={inputRef}
            rows={2}
            value={input}
            maxLength={MAX_LENGTH}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends; Shift+Enter makes a new line.
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(input); }
            }}
            placeholder={t("chat.placeholder")}
            disabled={!status.available}
            className="max-h-40 flex-1 resize-y bg-transparent px-2 py-1.5 text-sm text-ink outline-none placeholder:text-ink-muted"
          />
          <button type="submit" disabled={sending || !input.trim() || !status.available} aria-label={t("chat.send")}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-white transition hover:bg-brand-hover disabled:opacity-50">
            {sending ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
          </button>
        </div>
        <p className="mt-1 flex justify-between text-[11px] text-ink-muted">
          <span>{t("chat.keys")}</span>
          <span className="tabular-nums">{n(input.length)} / {n(MAX_LENGTH)}</span>
        </p>
      </form>

      {/* Free first check of an SOP or CV, before the paid human review (Phase 2, task 10) */}
      <DocumentFeedback status={status} />
    </div>
  );
}
