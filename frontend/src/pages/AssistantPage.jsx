import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Loader2, MessageCircle, RotateCcw, Send, Sparkles } from "lucide-react";
import { api } from "../lib/api";
import Badge from "../components/Badge";
import { useLanguage } from "../context/LanguageContext";

// The conversation lives only in this browser tab (sessionStorage), never on the server.
const STORAGE_KEY = "globentra_assistant_chat";
const MAX_HISTORY = 11; // the server accepts 12 messages: 11 earlier ones + the new question
const MAX_LENGTH = 2000;

// "welcome: true" lets the page show it in the chosen language (the text here is the English one).
const WELCOME = {
  role: "assistant",
  welcome: true,
  content:
    "Hi! I'm the GLOBENTRA guide. Ask me to find scholarships and programmes we list, which documents applications usually need, or how to structure your SOP or CV.",
  suggestions: [
    "Find fully funded master's scholarships",
    "What documents do I need for a master's application?",
    "How do I start my statement of purpose?",
    "Opportunities for IELTS 6.5",
  ],
  links: [],
  sources: [],
};

// sessionStorage can be blocked (private mode, strict settings), so every access is wrapped.
function loadConversation() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    return Array.isArray(saved) && saved.length ? saved : [WELCOME];
  } catch {
    return [WELCOME];
  }
}
function saveConversation(messages) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
  } catch {
    /* not saved: the chat still works for this visit */
  }
}

function UserBubble({ children }) {
  return (
    <div className="ml-auto max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm leading-6 text-white">
      {children}
    </div>
  );
}

function GuideMessage({ message, isLast, onSuggestion, disabled }) {
  const { t } = useLanguage();
  return (
    <div className="flex max-w-[92%] gap-2.5">
      <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-white" aria-hidden="true">
        <MessageCircle size={14} />
      </span>
      <div className="min-w-0">
        <div className="whitespace-pre-line rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-2.5 text-sm leading-6 text-ink">
          {message.welcome || message.content === WELCOME.content ? t("chat.welcome") : message.content}
        </div>

        {message.links?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {message.links.map((link) => (
              <Link key={`${link.to}-${link.label}`} to={link.to}
                className="inline-flex items-center gap-1 rounded-full border border-brand-text/40 bg-brand-soft px-3 py-1 text-xs font-medium text-brand-text hover:border-brand-text">
                {link.label} <ArrowRight size={12} aria-hidden="true" />
              </Link>
            ))}
          </div>
        )}

        {message.fallback && (
          <p className="mt-1.5 text-[11px] text-ink-muted">{t(message.fallbackReason === "quota" ? "chat.fallbackQuota" : "chat.fallbackNote")}</p>
        )}

        {message.sources?.length > 0 && (
          <p className="mt-1.5 text-[11px] text-ink-muted">
            {t("chat.source", { sources: message.sources.map((s) => s.label).join(", ") })}
          </p>
        )}

        {/* Follow-up ideas: only under the newest answer */}
        {isLast && message.suggestions?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {message.suggestions.map((s) => (
              <button key={s} type="button" disabled={disabled} onClick={() => onSuggestion(s)}
                className="rounded-full border border-line bg-page px-3 py-1 text-xs text-ink hover:border-brand-text hover:text-brand-text disabled:opacity-50">
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AssistantPage() {
  const [messages, setMessages] = useState(loadConversation);
  const { t, n } = useLanguage();
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState({ demo: true, available: true });
  const endRef = useRef(null);
  const inputRef = useRef(null);

  // Is the guide in demo mode / available? (Shown honestly at the top.)
  useEffect(() => {
    api("/assistant/status").then(setStatus).catch(() => {});
  }, []);

  // Remember the conversation for this tab, and keep the newest message in view.
  useEffect(() => {
    saveConversation(messages);
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function send(text) {
    const question = text.trim();
    if (!question || sending) return;
    setError("");
    const next = [...messages, { role: "user", content: question }];
    setMessages(next);
    setInput("");
    setSending(true);
    try {
      // Only role + text go to the server (no links/suggestions), and only the latest messages.
      const history = next
        .filter((m) => !m.welcome && m.content !== WELCOME.content)
        .map(({ role, content }) => ({ role, content: content.slice(0, MAX_LENGTH) }))
        .slice(-(MAX_HISTORY + 1));
      const data = await api("/assistant/chat", { method: "POST", body: { messages: history } });
      // The live AI reached its free limit: show the "busy" banner until the page is reloaded.
      if (data.fallbackReason === "quota") setStatus((s) => ({ ...s, busy: true }));
      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply, links: data.links || [], sources: data.sources || [], suggestions: data.suggestions || [], fallback: Boolean(data.fallback), fallbackReason: data.fallbackReason || "" },
      ]);
    } catch (err) {
      setError(err.message);
      // Put the question back so it can be sent again.
      setMessages((current) => current.slice(0, -1));
      setInput(question);
    }
    setSending(false);
    inputRef.current?.focus();
  }

  function newConversation() {
    setMessages([WELCOME]);
    setError("");
    setInput("");
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-6 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold uppercase tracking-widest text-brand-text">{t("user.aiGuide")}</p>
            {/* Demo or Live, and which AI (honest labelling) */}
            {status.demo && <Badge tone="warm">{t("ai.demo")}</Badge>}
            {status.live && <Badge tone="brand">{t("chat.liveBadge", { ai: status.provider === "gemini" ? "Gemini" : "Claude" })}</Badge>}
          </div>
          <h1 className="mt-1 text-3xl font-semibold text-ink">{t("chat.heading")}</h1>
        </div>
        <button type="button" onClick={newConversation}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-sm text-ink hover:bg-brand-soft">
          <RotateCcw size={14} aria-hidden="true" /> {t("chat.new")}
        </button>
      </div>

      <p role="note" className="mt-4 flex items-start gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-xs leading-5 text-ink-muted">
        <Sparkles size={15} className="mt-0.5 shrink-0 text-lavender" aria-hidden="true" />
        <span>
          {status.demo ? t("chat.demoNote") : ""}
          {status.provider === "gemini" ? t("chat.geminiNote") : status.provider === "claude" ? t("chat.aiNote") : t("chat.note")}
        </span>
      </p>

      {status.busy && (
        <p role="status" className="mt-3 rounded-xl border border-warm bg-warm/30 px-4 py-2.5 text-xs leading-5 text-ink">{t("chat.busy")}</p>
      )}

      {/* The conversation. role="log" + aria-live: screen readers announce new answers. */}
      <div role="log" aria-live="polite" aria-label={t("chat.log")} className="mt-5 min-h-[50vh] space-y-4 rounded-2xl bg-page p-4 sm:p-5">
        {messages.map((message, idx) =>
          message.role === "user" ? (
            <UserBubble key={idx}>{message.content}</UserBubble>
          ) : (
            <GuideMessage key={idx} message={message} isLast={idx === messages.length - 1} onSuggestion={send} disabled={sending || !status.available} />
          )
        )}
        {sending && (
          <div className="flex items-center gap-2 text-sm text-ink-muted">
            <Loader2 size={15} className="animate-spin" aria-hidden="true" /> {t("chat.thinking")}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && <p role="alert" className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">{error}</p>}
      {!status.available && (
        <p role="status" className="mt-3 rounded-lg bg-page px-3 py-2 text-sm text-ink-muted">{t("chat.unavailable")}</p>
      )}

      {/* Composer */}
      <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="mt-4">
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
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input); }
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
          <span className="tabular-nums">{n(input.length)} / {n(2000)}</span>
        </p>
      </form>
    </div>
  );
}
