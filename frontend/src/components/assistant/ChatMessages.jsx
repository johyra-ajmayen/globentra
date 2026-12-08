import { Link } from "react-router";
import { ArrowRight, RotateCcw } from "lucide-react";
import AssistantAvatar from "./AssistantAvatar";
import { WELCOME_SUGGESTIONS } from "../../lib/assistantChat";
import { useLanguage } from "../../context/LanguageContext";
import en from "../../i18n/en";

// The conversation's pieces, shared by the /assistant page and the floating widget.

const timeOf = (iso, lang) => (iso ? new Date(iso).toLocaleTimeString(lang === "bn" ? "bn-BD" : "en-GB", { hour: "2-digit", minute: "2-digit" }) : "");

export function UserBubble({ message }) {
  const { lang } = useLanguage();
  return (
    <div className="ml-auto flex max-w-[85%] flex-col items-end">
      <div className="whitespace-pre-line break-words rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-sm leading-6 text-white">{message.content}</div>
      {message.at && <time dateTime={message.at} className="mt-1 text-[10px] text-ink-muted">{timeOf(message.at, lang)}</time>}
    </div>
  );
}

export function AssistantMessage({ message, isLast, onSuggestion, disabled, onLinkClick, demo }) {
  const { t, lang } = useLanguage();
  // The welcome message is written in the chosen language, with its four starting prompts.
  // In Demo mode a translated starting prompt sends its English wording, which the rule-based
  // guide matches most reliably; the button shows, and the answer comes in, the chosen language.
  const suggestions = message.welcome
    ? WELCOME_SUGGESTIONS.map((key) => ({ label: t(key), ask: demo ? en[key] : t(key) }))
    : (message.suggestions || []).map((s) => ({ label: s, ask: s }));
  return (
    <div className="flex max-w-[92%] gap-2.5">
      <AssistantAvatar className="mt-0.5 h-7 w-7" />
      <div className="min-w-0">
        <div className="whitespace-pre-line break-words rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-2.5 text-sm leading-6 text-ink">
          {message.welcome ? t("chat.welcome") : message.content}
        </div>

        {message.links?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {message.links.map((link) => (
              <Link key={`${link.to}-${link.label}`} to={link.to} onClick={onLinkClick}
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
          <p className="mt-1.5 text-[11px] text-ink-muted">{t("chat.source", { sources: message.sources.map((s) => s.label).join(", ") })}</p>
        )}
        {message.at && !message.welcome && <time dateTime={message.at} className="mt-1 block text-[10px] text-ink-muted">{timeOf(message.at, lang)}</time>}

        {/* Follow-up ideas: only under the newest answer */}
        {isLast && suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {suggestions.map((s) => (
              <button key={s.label} type="button" disabled={disabled} onClick={() => onSuggestion(s.ask)}
                className="rounded-full border border-line bg-page px-3 py-1 text-xs text-ink transition hover:border-brand-text hover:text-brand-text disabled:opacity-50">
                {s.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// Three bouncing dots while the assistant writes.
export function TypingIndicator() {
  const { t } = useLanguage();
  return (
    <div className="flex items-center gap-2.5" role="status">
      <AssistantAvatar className="h-7 w-7" />
      <span className="flex items-center gap-1 rounded-2xl rounded-bl-md border border-line bg-surface px-4 py-3">
        <span className="sr-only">{t("chat.thinking")}</span>
        {[0, 150, 300].map((delay) => (
          <span key={delay} aria-hidden="true" className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand-text/70 motion-reduce:animate-none" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </span>
    </div>
  );
}

// The error after a failed question, with "Try again".
export function ChatError({ error, onRetry, canRetry }) {
  const { t } = useLanguage();
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger-text">
      <span>{error}</span>
      {canRetry && (
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-semibold underline">
          <RotateCcw size={13} aria-hidden="true" /> {t("chat.retry")}
        </button>
      )}
    </div>
  );
}
