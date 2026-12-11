import { useEffect, useRef, useState } from "react";
import { Bot, CheckCircle2, KeyRound, RotateCcw, Send, XCircle } from "lucide-react";
import { api } from "../../lib/api";
import Badge from "../../components/Badge";
import { AssistantMessage, ChatError, TypingIndicator, UserBubble } from "../../components/assistant/ChatMessages";
import { MAX_LENGTH } from "../../lib/assistantChat";

// Admin -> AI assistant: which AI answers the students (Demo, Gemini, Claude or ChatGPT), which API
// keys the server has (yes/no only: the keys stay in Render's settings and never reach the browser),
// and a test chat that shows an answer exactly as a student would see it.

const NAMES = { mock: "Built-in guide", gemini: "Gemini", claude: "Claude", openai: "ChatGPT" };
const ABOUT = {
  mock: "Free. Rule-based: answers only from GLOBENTRA's own listings and FAQs.",
  gemini: "Google's AI. Free tier with daily limits; Google may use free-tier questions to improve its products.",
  claude: "Anthropic's AI. Paid: each message costs money.",
  openai: "OpenAI's AI. Paid: each message costs money.",
};
const KEY_LABELS = [["openai", "OpenAI (ChatGPT)"], ["gemini", "Gemini"], ["claude", "Anthropic (Claude)"]];
const MAX_HISTORY = 11; // the server accepts 12 messages, newest last

function KeyStatus({ keys }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-2">
      {KEY_LABELS.map(([id, label]) => (
        <li key={id} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${keys[id] ? "border-brand-text/40 bg-brand-soft text-brand-text" : "border-line bg-page text-ink-muted"}`}>
          {keys[id] ? <CheckCircle2 size={14} aria-hidden="true" /> : <XCircle size={14} aria-hidden="true" />}
          {label}: {keys[id] ? "key found" : "no key"}
        </li>
      ))}
    </ul>
  );
}

function ChooseAi({ settings, onSaved }) {
  const current = settings.chosen || "default";
  const [choice, setChoice] = useState(current);
  const [state, setState] = useState({ busy: false, error: "", done: "" });

  async function save(event) {
    event.preventDefault();
    if (choice === current) {
      return setState({ busy: false, error: `${choice === "default" ? "Following the server setting" : NAMES[choice]} is already chosen. Click the AI you want above (for example Gemini), then press Save.`, done: "" });
    }
    setState({ busy: true, error: "", done: "" });
    try {
      const data = await api("/admin/ai", { method: "PUT", body: { provider: choice } });
      onSaved(data);
      setState({ busy: false, error: "", done: `Saved. Students now get: ${NAMES[data.provider]}. (It can take up to 30 seconds everywhere.)` });
    } catch (err) {
      setState({ busy: false, error: err.message, done: "" });
    }
  }

  const option = (id, title, detail, ready = true) => (
    <label key={id} className={`flex min-h-10 gap-3 rounded-lg border p-3 ${choice === id ? "border-brand-text bg-brand-soft" : "border-line bg-page"} ${ready ? "cursor-pointer" : "opacity-60"}`}>
      <input type="radio" name="ai-provider" value={id} checked={choice === id} disabled={!ready || state.busy}
        onChange={() => setChoice(id)} className="mt-1 h-4 w-4 accent-brand" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">
          {title}
          {id === current && <span className="ml-2 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold text-white">Saved choice</span>}
        </span>
        <span className="block text-xs leading-5 text-ink-muted">{detail}</span>
      </span>
    </label>
  );

  return (
    <form onSubmit={save} className="rounded-xl border border-line bg-surface p-5">
      <fieldset>
        <legend className="text-lg font-semibold text-ink">Choose the AI</legend>
        <p className="mt-1 text-sm text-ink-muted">Click a box to select it, then press Save. An AI without a key on the server can't be chosen.</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {settings.choices.map((c) => option(
            c.id,
            <>
              {c.label}
              {c.model && <span className="ml-1.5 font-normal text-ink-muted">({c.model})</span>}
              {!c.ready && <span className="ml-1.5 font-normal text-ink-muted">· no key</span>}
            </>,
            ABOUT[c.id],
            c.ready,
          ))}
          {option("default", "Follow the server setting", `Use AI_PROVIDER from Render (now: ${NAMES[settings.serverDefault] || settings.serverDefault}).`)}
        </div>
      </fieldset>
      <p className="mt-3 text-xs text-ink-muted">When ChatGPT or Claude can't answer and a Gemini key is set, Gemini (free) answers instead. If no AI can answer, the built-in guide does.</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {/* Never greyed out: a faded button with no reason confused people. Pressing it with no
            new choice explains what to do instead. */}
        <button type="submit" disabled={state.busy}
          className="inline-flex min-h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
          {state.busy ? "Saving…" : "Save"}
        </button>
        {state.done && <p role="status" className="text-sm text-brand-text">{state.done}</p>}
        {state.error && <p role="alert" className="text-sm text-danger-text">{state.error}</p>}
      </div>
    </form>
  );
}

function TestChat({ settings }) {
  const [provider, setProvider] = useState("current");
  const [language, setLanguage] = useState("en");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "nearest" }); }, [messages, sending]);

  async function send(question) {
    const content = String(question || "").trim().slice(0, MAX_LENGTH);
    if (!content || sending) return;
    const next = [...messages, { role: "user", content, at: new Date().toISOString() }];
    setMessages(next);
    setText("");
    setError("");
    setSending(true);
    try {
      const history = next.map(({ role, content: c }) => ({ role, content: c })).slice(-MAX_HISTORY);
      const data = await api("/admin/ai/test", { method: "POST", body: { messages: history, provider, language } });
      setMessages([...next, {
        role: "assistant", content: data.reply, links: data.links || [], sources: data.sources || [],
        suggestions: data.suggestions || [], fallback: Boolean(data.fallback), fallbackReason: data.fallbackReason || "",
        mode: data.mode, backupFor: data.backupFor || "", at: new Date().toISOString(),
      }]);
    } catch (err) {
      setMessages(messages);
      setText(content);
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  const answeredBy = (m) => {
    if (m.backupFor) return `Answered by ${NAMES[m.mode]}, because ${NAMES[m.backupFor]} could not answer.`;
    if (m.fallback) return `Answered by the built-in guide, because the AI could not answer${m.fallbackReason === "quota" ? " (limit or credit reached)" : ""}.`;
    return `Answered by ${NAMES[m.mode] || m.mode}.`;
  };
  const paid = provider === "openai" || provider === "claude" || (provider === "current" && ["openai", "claude"].includes(settings.provider));

  return (
    <section aria-labelledby="ai-test-title" className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ai-test-title" className="text-lg font-semibold text-ink">Test chat</h2>
          <p className="mt-1 text-sm text-ink-muted">Answers appear exactly as students see them. Nothing is saved.</p>
        </div>
        <button type="button" onClick={() => { setMessages([]); setError(""); }} disabled={!messages.length || sending}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm text-ink hover:border-brand-text disabled:opacity-50">
          <RotateCcw size={15} aria-hidden="true" /> New chat
        </button>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-ink">
          Try with
          <select value={provider} onChange={(e) => setProvider(e.target.value)} disabled={sending}
            className="mt-1 block min-h-10 w-full rounded-lg border border-line bg-page px-3 text-sm text-ink">
            <option value="current">What students get now ({NAMES[settings.provider]})</option>
            {settings.choices.map((c) => (
              <option key={c.id} value={c.id} disabled={!c.ready}>{c.label}{c.ready ? "" : " (no key)"}</option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-ink">
          Student's language
          <select value={language} onChange={(e) => setLanguage(e.target.value)} disabled={sending}
            className="mt-1 block min-h-10 w-full rounded-lg border border-line bg-page px-3 text-sm text-ink">
            <option value="en">English</option>
            <option value="bn">Bangla</option>
          </select>
        </label>
      </div>
      {paid && <p className="mt-2 text-xs font-medium text-ink-muted">Test messages to {provider === "current" ? NAMES[settings.provider] : NAMES[provider]} cost money, like a student's.</p>}

      <div className="mt-4 max-h-[28rem] min-h-40 space-y-4 overflow-y-auto rounded-lg border border-line bg-page p-4" aria-live="polite">
        {messages.length === 0 && !sending && (
          <p className="py-8 text-center text-sm text-ink-muted">Ask a question a student might ask, e.g. "Fully funded master's scholarships in Germany?"</p>
        )}
        {messages.map((m, i) => (m.role === "user"
          ? <UserBubble key={i} message={m} />
          : (
            <div key={i}>
              <AssistantMessage message={m} isLast={i === messages.length - 1} onSuggestion={send} disabled={sending} demo={m.mode === "mock"} />
              <p className="ml-10 mt-1 text-[11px] font-medium text-ink-muted">{answeredBy(m)}</p>
            </div>
          )))}
        {sending && <TypingIndicator />}
        <div ref={endRef} />
      </div>
      {error && <div className="mt-3"><ChatError error={error} onRetry={() => send(text)} canRetry={Boolean(text)} /></div>}

      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="mt-3 flex gap-2">
        <label htmlFor="ai-test-input" className="sr-only">Test question</label>
        <input id="ai-test-input" value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_LENGTH} disabled={sending}
          placeholder="Type a test question…" className="min-h-10 min-w-0 flex-1 rounded-lg border border-line bg-page px-3 text-sm text-ink" />
        <button type="submit" disabled={sending || !text.trim()}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50">
          <Send size={15} aria-hidden="true" /> Send
        </button>
      </form>
    </section>
  );
}

export default function AdminAiAssistant() {
  const [settings, setSettings] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    api("/admin/ai")
      .then((d) => { if (!ignore) setSettings(d); })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, []);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold text-ink"><Bot size={24} aria-hidden="true" /> AI assistant</h1>
        <p className="mt-1 text-sm text-ink-muted">Choose which AI answers students in the chat, the document feedback and the interview practice, and try it first.</p>
      </header>

      {error && <p role="alert" className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger-text">{error}</p>}
      {!settings && !error && <p role="status" className="text-sm text-ink-muted">Loading…</p>}

      {settings && (
        <>
          <section aria-labelledby="ai-now-title" className="rounded-xl border border-line bg-surface p-5">
            <h2 id="ai-now-title" className="text-lg font-semibold text-ink">In use now</h2>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge tone={settings.provider === "mock" ? "muted" : "brand"}>{NAMES[settings.provider] || settings.provider}</Badge>
              {settings.status.model && <span className="text-sm text-ink-muted">Model: {settings.status.model}</span>}
              {settings.backup && <span className="text-sm text-ink-muted">· Backup: {NAMES[settings.backup]} (free)</span>}
              {settings.status.busy && <Badge tone="warm">Paused: limit or credit reached</Badge>}
            </div>
            {settings.choiceIgnored && (
              <p role="alert" className="mt-3 text-sm text-danger-text">
                {NAMES[settings.chosen]} was chosen, but its key is no longer on the server, so the server setting is used.
              </p>
            )}
            <h3 className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-ink"><KeyRound size={15} aria-hidden="true" /> Keys on the server</h3>
            <KeyStatus keys={settings.keys} />
            <p className="mt-2 text-xs text-ink-muted">Keys are kept in Render's environment settings and are never shown here.</p>
          </section>

          <ChooseAi settings={settings} onSaved={setSettings} />
          <TestChat settings={settings} />
        </>
      )}
    </div>
  );
}
